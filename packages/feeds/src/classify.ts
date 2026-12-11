import type { Source } from "./types";

const MODEL = "@cf/cloudflare/clef-flash";

// Below this probability of `skip` an item stays visible: hiding a call costs
// more than showing publicity.
const SKIP_THRESHOLD = 0.5;

// Each classification is one subrequest of the invocation that fetched the source.
const PER_RUN = 20;

const CRITERIA = {
  call: "An open opportunity a physics student or researcher in Peru can apply to or attend: scholarship, grant, research funding, school, fellowship, seminar.",
  policy:
    "A law, regulation, budget, funding decision or agreement that affects how science or research is done.",
  news: "News about physics, mathematics, earth, space, nuclear or other natural science and technology: results, methods, instruments, discoveries, researchers' awards.",
  skip: "Institutional publicity: ceremonies, anniversaries, greetings, condolences, sports, student life, campus works, admission or school-leaver scholarship exam coverage, personal success stories, or topics unrelated to science and research.",
};

type Choice = keyof typeof CRITERIA;

// The part of the Workers AI binding the classifier uses.
export interface DecisionModel {
  run(model: string, input: unknown): Promise<unknown>;
}

interface Unlabelled {
  id: number;
  title: string;
  description: string | null;
}

// The probability of each choice, from a response the binding types as unknown.
function probabilitiesOf(response: unknown): Record<Choice, number> {
  let value = response;
  for (const key of ["answers", "label", "probabilities"]) {
    value = typeof value === "object" && value !== null ? Reflect.get(value, key) : undefined;
  }
  const read = (choice: Choice): number => {
    const probability: unknown =
      typeof value === "object" && value !== null ? Reflect.get(value, choice) : undefined;
    if (typeof probability !== "number") {
      throw new TypeError(`no probability for ${choice} in the model response`);
    }
    return probability;
  };
  return { skip: read("skip"), call: read("call"), policy: read("policy"), news: read("news") };
}

async function decide(ai: DecisionModel, source: Source, article: Unlabelled): Promise<Choice> {
  const response = await ai.run(MODEL, {
    model: "clef-flash",
    state: {
      source: source.name,
      title: article.title,
      summary: article.description?.slice(0, 600) ?? "",
    },
    questions: {
      label: {
        type: "choice",
        instructions:
          "Classify this item for a news reader used by physics students and researchers in Peru. The text may be in Spanish or English.",
        criteria: CRITERIA,
      },
    },
  });

  const { skip, call, policy, news } = probabilitiesOf(response);
  if (skip >= SKIP_THRESHOLD) {
    return "skip";
  }
  if (call >= policy && call >= news) {
    return "call";
  }
  return policy > news ? "policy" : "news";
}

// Labels the source's newest unlabelled articles. An article without a label
// stays visible, and a later check of the source tries it again.
export async function classifySource(
  source: Source,
  db: D1Database,
  ai: DecisionModel,
): Promise<void> {
  // A paper search returns only papers.
  if (source.kind === "openalex") {
    await db
      .prepare("UPDATE articles SET label = 'paper' WHERE source_id = ? AND label IS NULL")
      .bind(source.id)
      .run();
    return;
  }

  const { results } = await db
    .prepare(
      `SELECT id, title, description FROM articles WHERE source_id = ? AND label IS NULL
       ORDER BY published_at DESC, id DESC LIMIT ?`,
    )
    .bind(source.id, PER_RUN)
    .all<Unlabelled>();

  const update = db.prepare("UPDATE articles SET label = ? WHERE id = ?");
  const outcomes = await Promise.allSettled(
    results.map(async (article) => {
      await update.bind(await decide(ai, source, article), article.id).run();
    }),
  );

  const failures = outcomes.filter((outcome) => outcome.status === "rejected");
  if (failures.length > 0) {
    console.error(
      `[${source.name}] ${failures.length} of ${results.length} not classified: ${String(failures[0]?.reason)}`,
    );
  }
}
