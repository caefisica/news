import { deadlineIn, SPANISH } from "../../../deadline";
import { cleanText } from "../../../text";
import type { FeedItem } from "../fetch";

// Reads the whole text of a Spanish item, because the summary is cut before the
// deadline.
export function spanishDeadline(item: FeedItem, postedAt: number | null): number | null {
  return deadlineIn(cleanText(item.description ?? item.content ?? ""), postedAt, SPANISH);
}
