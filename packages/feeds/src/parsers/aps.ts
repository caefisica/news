import type { RawItem, NormalizedArticle } from "../types";
import { identityParser } from "./identity";

// APS wraps each summary in "Author(s): ...<br/>" and "<br/>[Physics 19, s154] Published ...".
export function apsParser(item: RawItem): NormalizedArticle {
  const description = item.description
    ?.replace(/^Author\(s\):[^<]*<br\s*\/?>/u, "")
    .replace(/<br\s*\/?>\s*\[Physics [^\]]*\] Published[^<]*$/u, "");

  return identityParser({ ...item, description });
}
