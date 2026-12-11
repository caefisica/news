import { cleanText, epochSeconds, summary } from "../../../text";
import type { Article } from "../../../types";
import type { FeedItem } from "../fetch";

export function identityParser(item: FeedItem): Article {
  return {
    guid: item.guid ?? item.link ?? "",
    title: cleanText(item.title ?? ""),
    link: item.link ?? "",
    description: summary(item.description ?? item.content),
    author: item.author ?? null,
    image: null,
    published_at: epochSeconds(item.pubDate ?? item.published ?? item.updated),
  };
}
