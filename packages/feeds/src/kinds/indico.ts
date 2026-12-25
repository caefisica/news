import { cleanText, dateRange, endOfDayInLima, epochSeconds, truncate } from "../text";
import type { Article } from "../types";
import { fetchJson, listFrom } from "./json";

interface IndicoDate {
  date: string;
  time: string;
}

interface Event {
  id: string;
  title: string;
  url: string;
  location: string;
  description: string;
  startDate: IndicoDate;
  endDate: IndicoDate;
  creationDate: IndicoDate;
  // Only ICTP's server gives these two. An event without a deadline has null.
  deadlineDate?: IndicoDate | null;
  modificationDate?: IndicoDate;
}

// The centre's own events only say "ICTP", and online ones "Online - ".
function place({ location }: Event): string {
  const name = location.replace(/\s*-\s*$/u, "").trim();
  return name === "ICTP" ? "ICTP, Trieste" : name;
}

function toArticle(event: Event, server: string): Article {
  const { startDate, endDate, deadlineDate } = event;
  const dates = dateRange(new Date(startDate.date), new Date(endDate.date));
  const when = [dates, place(event)].filter(Boolean).join(", ");
  const changedAt = event.modificationDate ?? event.creationDate;

  return {
    guid: event.id,
    // Each title ends with an internal number: "Spring School | (smr 4345)".
    title: cleanText(event.title).replace(/\s*\|\s*\(smr \d+\)$/u, ""),
    link: new URL(event.url, server).href,
    description: truncate(`${when}. ${cleanText(event.description)}`.trim()),
    author: null,
    image: null,
    published_at: epochSeconds(`${changedAt.date}T${changedAt.time}Z`),
    deadline: deadlineDate ? endOfDayInLima(deadlineDate.date) : null,
  };
}

// The source URL is an Indico category export. Where the server has deadlines, an
// event is given while it still accepts applications.
export async function fetchIndico(url: string): Promise<Article[]> {
  const query = new URL(url);
  query.searchParams.set("from", "today");
  query.searchParams.set("to", "365d");
  query.searchParams.set("limit", "100");

  const body = await fetchJson<{ results?: Event[] }>(query);
  const now = Date.now() / 1000;

  return listFrom(body?.results, "Indico").flatMap((event) => {
    const article = toArticle(event, query.origin);
    const isOpen = event.deadlineDate === undefined || (article.deadline ?? 0) > now;
    return isOpen ? [article] : [];
  });
}
