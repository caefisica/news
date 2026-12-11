import type { Article } from "../../../types";
import type { FeedItem } from "../fetch";
import { identityParser } from "./identity";

// WordPress appends "The post <title> appeared first on <site>." to each summary.
export function wordpressParser(item: FeedItem): Article {
  const description = item.description?.replace(/<p>The post <a [\s\S]*$/u, "");

  return identityParser({ ...item, description });
}
