export type SourceKind =
  | "feed"
  | "instagram"
  | "openalex"
  | "inspire"
  | "indico"
  | "saifr"
  | "sbf"
  | "programs";

export interface Source {
  id: number;
  name: string;
  url: string;
  kind: SourceKind;
  // How a feed's items are read. Only feeds have one.
  parser: string | null;
  category: string | null;
}

// An article as a kind gives it, before it is stored.
export interface Article {
  guid: string;
  title: string;
  link: string;
  description: string | null;
  author: string | null;
  image: string | null;
  published_at: number | null;
  // The last second to apply. Only kinds that know deadlines set it.
  deadline?: number | null;
}

export type Label = "paper" | "call" | "event" | "policy" | "news" | "skip";

// The secrets a source can need, named as the ingest worker's bindings.
export interface Secrets {
  OPENALEX_API_KEY?: string;
}
