import { deadlineIn, ENGLISH } from "../deadline";
import { cleanText, dateRange, epochSeconds, truncate } from "../text";
import type { Article } from "../types";
import { fetchJson, listFrom } from "./json";

interface Page {
  id: number;
  date_gmt: string;
  title: { rendered: string };
  link: string;
  content: { rendered: string };
}

// A page states its dates, summary and deadline first. The programme and the
// videos that follow can be ten times longer.
const HEAD_LENGTH = 10_000;

// "July 26 – August 6, 2027" and "May 03 – 14, 2027".
const EVENT_DATES =
  /(?<startMonth>[A-Z][a-z]+)\s+(?<startDay>\d{1,2})\s*[–-]\s*(?:(?<endMonth>[A-Z][a-z]+)\s+)?(?<endDay>\d{1,2}),\s*(?<year>\d{4})/u;

// "Home" is the title of the tab that holds the summary.
const SUMMARY = /\bHome\s+(?<summary>.*?)\s*(?:Organizers:|Announcement:|$)/u;

function eventDates(text: string): string | null {
  const { startMonth, startDay, endMonth, endDay, year } = EVENT_DATES.exec(text)?.groups ?? {};
  const start = Date.parse(`${startMonth} ${startDay}, ${year} UTC`);
  const end = Date.parse(`${endMonth ?? startMonth} ${endDay}, ${year} UTC`);

  return start <= end ? dateRange(new Date(start), new Date(end)) : null;
}

function toArticle(page: Page): Article {
  const text = cleanText(page.content.rendered.slice(0, HEAD_LENGTH));
  const when = [eventDates(text), "São Paulo"].filter(Boolean).join(", ");
  const about = SUMMARY.exec(text)?.groups?.summary ?? "";
  const postedAt = epochSeconds(`${page.date_gmt}Z`);

  return {
    guid: String(page.id),
    title: cleanText(page.title.rendered),
    link: page.link,
    description: truncate(`${when}. ${about}`.trim()),
    author: null,
    image: null,
    published_at: postedAt,
    deadline: deadlineIn(text, postedAt, ENGLISH),
  };
}

// The source URL is the WordPress pages query of ICTP-SAIFR, which gives each
// event a page. The search leaves out most other pages. An event is given while
// it still accepts applications.
export async function fetchSaifr(url: string): Promise<Article[]> {
  const query = new URL(url);
  query.searchParams.set("search", "deadline");
  query.searchParams.set("orderby", "date");
  query.searchParams.set("per_page", "25");
  query.searchParams.set("_fields", "id,date_gmt,title,link,content");

  const now = Date.now() / 1000;
  const pages = listFrom(await fetchJson<Page[]>(query), "ICTP-SAIFR");
  return pages.map(toArticle).filter(({ deadline }) => deadline && deadline > now);
}
