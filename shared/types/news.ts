// The read API's contract. The server handlers return these shapes and the app reads them.

export interface Article {
  id: number;
  title: string;
  link: string;
  description: string | null;
  author: string | null;
  published_at: number | null;
  source_id: number;
  source_name: string;
  category: string | null;
  // Optional because saved articles in localStorage predate these columns.
  language?: string;
  image?: string | null;
  // paper, call, event, policy or news; null until the ingest worker classifies it.
  label?: string | null;
  // The last second to apply, or null when the source gives none.
  deadline?: number | null;
}

export interface ArticlePage {
  articles: Article[];
  page: number;
  pageSize: number;
}

export interface Source {
  id: number;
  name: string;
  category: string | null;
  language: string;
  last_fetched_at: number | null;
  last_error: string | null;
  article_count: number;
}
