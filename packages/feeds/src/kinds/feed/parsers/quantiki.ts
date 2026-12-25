import { deadlineIn, ENGLISH } from "../../../deadline";
import { cleanText, summary } from "../../../text";
import type { Article } from "../../../types";
import type { FeedItem } from "../fetch";
import { identityParser } from "./identity";

const FOR_STUDENTS =
  /\bph\.?ds?\b|\bmsc\b|\bmaster(?:'?s)?\s+(?:student|thesis|position)|\binternships?\b/iu;
const SCHOOL = /school/iu;

// An item starts with its fields, such as the deadline and the job type.
const BODY = '<div class="field field-name-body';
const JOB_TYPE = /Job type:\s*(?<type>\S+)/u;

function isForStudents(title: string, link: string, fields: string): boolean {
  // The title of a job can name a school that is an employer.
  if (link.includes("/conference/")) return SCHOOL.test(title);

  const type = JOB_TYPE.exec(fields)?.groups?.type ?? "";
  return FOR_STUDENTS.test(`${title} ${type}`);
}

export function quantikiParser(item: FeedItem): Article {
  const base = identityParser(item);
  const html = item.description ?? "";
  const bodyStart = html.includes(BODY) ? html.indexOf(BODY) : html.length;
  const fields = cleanText(html.slice(0, bodyStart));

  // Ingest skips an article with an empty guid.
  if (!isForStudents(base.title, base.link, fields)) return { ...base, guid: "" };

  return {
    ...base,
    description: summary(html.slice(bodyStart)),
    // The feed gives the user name of who posted it.
    author: null,
    deadline: deadlineIn(fields, base.published_at, ENGLISH),
  };
}
