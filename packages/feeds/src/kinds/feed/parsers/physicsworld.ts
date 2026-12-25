import type { Article } from "../../../types";
import type { FeedItem } from "../fetch";
import { wordpressParser } from "./wordpress";

const NOT_NEWS = /quiz|puzzle|podcast/iu;

export function physicsworldParser(item: FeedItem): Article {
  const article = wordpressParser(item);
  const sponsored = item.categories?.includes("Sponsored");

  // Ingest skips an article with an empty guid.
  return sponsored || NOT_NEWS.test(article.title) ? { ...article, guid: "" } : article;
}
