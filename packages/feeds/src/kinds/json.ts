import { SourceError } from "../errors";

// Asks a source's API for JSON. A body that is not JSON gives undefined, which
// `listFrom` reports.
export async function fetchJson<Body>(
  url: URL,
  headers: Record<string, string> = {},
): Promise<Body | undefined> {
  const res = await fetch(url, {
    headers: { "User-Agent": "caefisica-news-reader/1.0", ...headers },
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new SourceError(`La fuente respondió con el código ${res.status}.`);
  }

  return res.json<Body>().catch(() => undefined);
}

export function listFrom<Item>(list: Item[] | undefined, api: string): Item[] {
  if (!Array.isArray(list)) {
    throw new SourceError(`${api} respondió con un formato inesperado.`);
  }
  return list;
}
