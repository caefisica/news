import { fetchFeed } from "./fetch";
import { fetchInstagram } from "./instagram/fetch";
import { fetchOpenAlex } from "./openalex/fetch";
import type { ApiKeys, RawItem, Source, SourceKind } from "./types";

const fetchers: Record<SourceKind, (url: string, keys: ApiKeys) => Promise<RawItem[]>> = {
  feed: (url) => fetchFeed(url),
  instagram: (url) => fetchInstagram(url),
  openalex: (url, keys) => fetchOpenAlex(url, keys.openAlex),
};

export function fetchItems(source: Source, keys: ApiKeys): Promise<RawItem[]> {
  return fetchers[source.kind](source.url, keys);
}
