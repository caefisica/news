import type { RawItem, NormalizedArticle } from "../types";
import { identityParser } from "./identity";

// APS wraps each summary in "Author(s): ...<br/>" and "<br/>[Physics 19, s154] Published ...".
export function apsParser(item: RawItem): NormalizedArticle {
  const body = item.description?.replace(/^Author\(s\):[^<]*<br\/>/u, "");
  // A string search, because a pattern for the footer backtracks on hostile input.
  const footer = body?.lastIndexOf("<br/>[Physics ") ?? -1;

  return identityParser({ ...item, description: footer === -1 ? body : body?.slice(0, footer) });
}
