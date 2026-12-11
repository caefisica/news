import type { Article, Source } from "../../types";
import { fetchFeed } from "./fetch";
import { parserFor } from "./parsers/index";

export async function feedArticles(source: Source): Promise<Article[]> {
  const parse = parserFor(source.parser);
  return (await fetchFeed(source.url)).map(parse);
}
