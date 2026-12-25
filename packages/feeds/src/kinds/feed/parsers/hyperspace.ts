import { deadlineIn, ENGLISH } from "../../../deadline";
import { cleanText } from "../../../text";
import type { Article } from "../../../types";
import type { FeedItem } from "../fetch";
import { identityParser } from "./identity";

const FOR_DOCTORS = /postdoc|faculty|fellow/iu;
const SCHOOL = /school/iu;

// A position is judged by its tags. A meeting is rarely tagged as a school, so
// it is judged by its title.
function isForStudents({ title = "", categories = [] }: FeedItem): boolean {
  return categories.includes("Jobs")
    ? !categories.some((tag) => FOR_DOCTORS.test(tag))
    : SCHOOL.test(title);
}

export function hyperspaceParser(item: FeedItem): Article {
  // The feed's own summary ends with a "Read More" link and the title again.
  const base = identityParser({ ...item, description: item.content ?? item.description });

  // Ingest skips an article with an empty guid.
  if (!isForStudents(item)) return { ...base, guid: "" };

  const text = cleanText(item.content ?? "");
  return { ...base, author: null, deadline: deadlineIn(text, base.published_at, ENGLISH) };
}
