import type { Article } from "../../../types";
import type { FeedItem } from "../fetch";
import { spanishDeadline } from "./deadline";
import { identityParser } from "./identity";

export function blogspotParser(item: FeedItem): Article {
  const base = identityParser(item);

  const cleaned =
    base.description
      ?.replace(/Posted by .+?at \d{1,2}:\d{2} [AP]M\.?/iu, "")
      ?.replace(/No comments?:/iu, "")
      ?.trim() ?? null;

  // Blogger writes the author as "noreply@blogger.com (Name)".
  const author = base.author?.replace(/^noreply@blogger\.com \((.+)\)$/u, "$1") ?? null;

  return {
    ...base,
    author,
    description: cleaned || base.description,
    deadline: spanishDeadline(item, base.published_at),
  };
}
