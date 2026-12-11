import { fetchFeed } from "./fetch";
import { fetchInstagram } from "./instagram/fetch";
import { fetchOpenAlex } from "./openalex/fetch";
import type { RawItem, Source, SourceKind } from "./types";

const fetchers: Record<SourceKind, (url: string) => Promise<RawItem[]>> = {
  feed: fetchFeed,
  instagram: fetchInstagram,
  openalex: fetchOpenAlex,
};

export function fetchItems(source: Source): Promise<RawItem[]> {
  return fetchers[source.kind](source.url);
}
