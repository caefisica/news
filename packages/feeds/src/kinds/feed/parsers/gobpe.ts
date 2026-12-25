import type { Article } from "../../../types";
import type { FeedItem } from "../fetch";
import { spanishDeadline } from "./deadline";
import { identityParser } from "./identity";

export function gobpeParser(item: FeedItem): Article {
  const base = identityParser(item);

  // Collection pages lack <pubDate>, so ingest skips their empty guid.
  if (!item.pubDate) {
    return { ...base, guid: "" };
  }

  // The feed's <link> points to the collection page, so use a URL-valued guid.
  const directLink =
    typeof item.guid === "string" && item.guid.startsWith("http") ? item.guid : base.link;

  return { ...base, link: directLink, deadline: spanishDeadline(item, base.published_at) };
}
