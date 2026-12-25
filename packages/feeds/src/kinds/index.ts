import type { Article, Label, Secrets, Source, SourceKind } from "../types";
import { feedArticles } from "./feed/index";
import { fetchIndico } from "./indico";
import { fetchInspire } from "./inspire";
import { fetchInstagram } from "./instagram/fetch";
import { fetchOpenAlex } from "./openalex";
import { openPrograms } from "./programs/index";
import { programs } from "./programs/list";
import { fetchSaifr } from "./saifr";
import { fetchSbf } from "./sbf";

// What ingest needs from a kind of source. How often each kind is checked is in
// schedule.ts, which the web app also reads.
export interface Kind {
  // Rejects with a SourceError when the source fails in a way a reader should see.
  fetch(source: Source, secrets: Secrets): Promise<Article[]>;
  // A kind that gives only one sort of article labels it without the model.
  label?: Label;
}

export const kinds: Record<SourceKind, Kind> = {
  feed: { fetch: feedArticles },
  instagram: { fetch: (source) => fetchInstagram(source.url) },
  openalex: {
    fetch: (source, secrets) => fetchOpenAlex(source.url, secrets.OPENALEX_API_KEY),
    label: "paper",
  },
  inspire: { fetch: (source) => fetchInspire(source.url), label: "call" },
  indico: { fetch: (source) => fetchIndico(source.url), label: "event" },
  saifr: { fetch: (source) => fetchSaifr(source.url), label: "event" },
  sbf: { fetch: (source) => fetchSbf(source.url), label: "call" },
  programs: { fetch: async () => openPrograms(programs, Date.now() / 1000), label: "call" },
};
