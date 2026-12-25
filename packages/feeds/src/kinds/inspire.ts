import { cleanText, endOfDayInLima, epochSeconds, summary } from "../text";
import type { Article } from "../types";
import { fetchJson, listFrom } from "./json";

const FIELDS = "position,deadline_date,status,institutions,description";

// Thesis prizes are not positions, and CSC studentships are only for applicants
// from China.
const NOT_FOR_READERS = /\bprize\b|\bCSC\b/iu;

interface Job {
  id: string;
  created: string;
  metadata: {
    position: string;
    status: string;
    deadline_date?: string;
    description?: string;
    institutions?: { value: string }[];
  };
}

// INSPIRE names a university's central record "Uppsala U. (main)".
function institutionNames(job: Job): string | null {
  const names = (job.metadata.institutions ?? []).map(({ value }) =>
    value.replace(/\s*\(main\)$/u, ""),
  );
  return names.join("; ") || null;
}

function toArticle(job: Job): Article {
  const { position, description, deadline_date: deadlineDate } = job.metadata;
  const institutions = institutionNames(job);
  const title = cleanText(position);
  const [firstInstitution] = institutions?.split("; ") ?? [];

  return {
    guid: job.id,
    // Most positions are called "PhD position in ...", so the place tells them apart.
    title:
      firstInstitution && !title.includes(firstInstitution)
        ? `${title} · ${firstInstitution}`
        : title,
    link: `https://inspirehep.net/jobs/${job.id}`,
    description: summary(description),
    author: institutions,
    image: null,
    published_at: epochSeconds(job.created),
    deadline: deadlineDate ? endOfDayInLima(deadlineDate) : null,
  };
}

// The source URL is a jobs query with a `rank`.
export async function fetchInspire(url: string): Promise<Article[]> {
  const query = new URL(url);
  query.searchParams.set("sort", "mostrecent");
  query.searchParams.set("size", "100");
  query.searchParams.set("fields", FIELDS);

  const body = await fetchJson<{ hits?: { hits?: Job[] } }>(query);
  return listFrom(body?.hits?.hits, "INSPIRE")
    .filter(
      ({ metadata }) => metadata.status === "open" && !NOT_FOR_READERS.test(metadata.position),
    )
    .map(toArticle);
}
