import type { RawItem, NormalizedArticle } from "../types";
import { identityParser } from "./identity";

// WordPress appends "The post <title> appeared first on <site>." to each summary.
export function wordpressParser(item: RawItem): NormalizedArticle {
  const description = item.description?.replace(/<p>The post <a [\s\S]*$/u, "");

  return identityParser({ ...item, description });
}
