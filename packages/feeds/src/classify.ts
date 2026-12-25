import { newestUnlabelled, setLabel } from "./store";
import type { Unlabelled } from "./store";
import type { Label, Source } from "./types";

const MODEL = "@cf/cloudflare/clef-flash";

// Below this probability of `skip` an item stays visible: hiding a call costs
// more than showing publicity.
const SKIP_THRESHOLD = 0.5;

// Each classification is one subrequest of the invocation that fetched the source.
const PER_RUN = 20;

const CRITERIA = {
  call: "An open call a university student or researcher can apply to now, with requirements or a deadline: a graduate or exchange scholarship, grant, research funding, fellowship or research contest.",
  event:
    "A talk, seminar, webinar, course, workshop, school or conference that a student or researcher can attend.",
  policy:
    "A law, regulation, budget, funding decision or agreement that affects how science or research is done.",
  news: "News about physics, mathematics, earth, space, nuclear or other natural science and technology: results, methods, instruments, discoveries, researchers' awards.",
  skip: "Institutional publicity: ceremonies, anniversaries, greetings, condolences, sports, student life, campus works, coverage of past events, agreements between agencies to expand opportunities, school-leaver scholarships such as Beca 18 and their exams, lists and dates, announcements of who won or was selected for a scholarship, meetings between institutions, personal success stories, or topics unrelated to science and research.",
};

type Choice = keyof typeof CRITERIA & Label;

// The part of the Workers AI binding the classifier uses.
export interface DecisionModel {
  run(model: string, input: unknown): Promise<unknown>;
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
  return {
    skip: read("skip"),
    call: read("call"),
    event: read("event"),
    policy: read("policy"),
    news: read("news"),
  };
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

  const { skip, ...kept } = probabilitiesOf(response);
  if (skip >= SKIP_THRESHOLD) {
    return "skip";
  }
  // Ties go to the earlier choice, so a call is never lost to an equal score.
  const order = ["call", "event", "policy", "news"] as const;
  return order.reduce((best, choice) => (kept[choice] > kept[best] ? choice : best));
}

// Labels the source's newest unlabelled articles. An article without a label
// stays visible, and a later check of the source tries it again.
export async function classifyNew(
  source: Source,
  db: D1Database,
  ai: DecisionModel,
): Promise<void> {
  const articles = await newestUnlabelled(db, source.id, PER_RUN);

  const outcomes = await Promise.allSettled(
    articles.map(async (article) => setLabel(db, article.id, await decide(ai, source, article))),
  );

  const failures = outcomes.filter((outcome) => outcome.status === "rejected");
  if (failures.length > 0) {
    console.error(
      `[${source.name}] ${failures.length} of ${articles.length} not classified: ${String(failures[0]?.reason)}`,
    );
  }
}
