import { SourceError } from "../errors";
import type { RawItem } from "../types";

// A paper can reach OpenAlex weeks after its publication date.
const WINDOW_DAYS = 60;
const FIELDS = "id,doi,display_name,publication_date,authorships,abstract_inverted_index";
const AUTHORS_SHOWN = 3;

interface Work {
  id: string;
  doi: string | null;
  display_name: string | null;
  publication_date: string;
  authorships: { author: { display_name: string }; countries: string[] }[];
  abstract_inverted_index: Record<string, number[]> | null;
}

function abstractText(index: Work["abstract_inverted_index"]): string | undefined {
  const words: string[] = [];
  for (const [word, positions] of Object.entries(index ?? {})) {
    for (const position of positions) words[position] = word;
  }
  return words.filter(Boolean).join(" ") || undefined;
}

// Names the authors who work in Peru. A large collaboration is cut at 100
// authors, so they can all be missing; then the first authors stand in.
function authorNames(authorships: Work["authorships"]): string | undefined {
  const peruvians = authorships.filter((a) => a.countries.includes("PE"));
  const shown = (peruvians.length > 0 ? peruvians : authorships).slice(0, AUTHORS_SHOWN);
  const names = shown.map((a) => a.author.display_name).join(", ");

  if (!names) return undefined;
  return authorships.length > shown.length ? `${names} et al.` : names;
}

function toItem(work: Work): RawItem {
  return {
    guid: work.id,
    title: work.display_name ?? undefined,
    link: work.doi ?? work.id,
    // Noon UTC keeps the same day in Lima.
    pubDate: `${work.publication_date}T12:00:00Z`,
    author: authorNames(work.authorships),
    description: abstractText(work.abstract_inverted_index),
  };
}

function day(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

// The source URL is a works query with a `filter`. This adds the date window,
// which also leaves out works dated in the future.
export async function fetchOpenAlex(url: string, apiKey?: string): Promise<RawItem[]> {
  const query = new URL(url);
  const now = Date.now();
  query.searchParams.set(
    "filter",
    `${query.searchParams.get("filter")},from_publication_date:${day(now - WINDOW_DAYS * 86_400_000)},to_publication_date:${day(now)}`,
  );
  query.searchParams.set("sort", "publication_date:desc");
  query.searchParams.set("per-page", "100");
  query.searchParams.set("select", FIELDS);

  const res = await fetch(query, {
    // The key goes in a header, so it never appears in a logged URL.
    headers: {
      "User-Agent": "caefisica-news-reader/1.0",
      ...(apiKey && { Authorization: `Bearer ${apiKey}` }),
    },
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new SourceError(`La fuente respondió con el código ${res.status}.`);
  }

  const body = await res.json<{ results?: Work[] }>().catch(() => undefined);
  if (!Array.isArray(body?.results)) {
    throw new SourceError("OpenAlex respondió con un formato inesperado.");
  }
  return body.results.map(toItem);
}
