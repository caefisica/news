import { cleanText, endOfDayInLima, epochSeconds, truncate } from "../text";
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
  deadlineDate?: IndicoDate | null;
  modificationDate: IndicoDate;
}

const dayAndMonth = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function dates({ startDate, endDate }: Event): string {
  return dayAndMonth.formatRange(new Date(startDate.date), new Date(endDate.date));
}

// The centre's own events only say "ICTP", and online ones "Online - ".
function place({ location }: Event): string {
  const name = location.replace(/\s*-\s*$/u, "").trim();
  return name === "ICTP" ? "ICTP, Trieste" : name;
}

function toArticle(event: Event): Article {
  const { modificationDate, deadlineDate } = event;
  const when = [dates(event), place(event)].filter(Boolean).join(", ");

  return {
    guid: event.id,
    // Each title ends with an internal number: "Spring School | (smr 4345)".
    title: cleanText(event.title).replace(/\s*\|\s*\(smr \d+\)$/u, ""),
    link: new URL(event.url, "https://indico.ictp.it").href,
    description: truncate(`${when}. ${cleanText(event.description)}`.trim()),
    author: null,
    image: null,
    published_at: epochSeconds(`${modificationDate.date}T${modificationDate.time}Z`),
    deadline: deadlineDate ? endOfDayInLima(deadlineDate.date) : null,
  };
}

// The source URL is an Indico category export. An event is given while it still
// accepts applications.
export async function fetchIndico(url: string): Promise<Article[]> {
  const query = new URL(url);
  query.searchParams.set("from", "today");
  query.searchParams.set("to", "365d");
  query.searchParams.set("limit", "100");

  const now = Date.now() / 1000;
  const body = await fetchJson<{ results?: Event[] }>(query);
  return listFrom(body?.results, "Indico")
    .map(toArticle)
    .filter(({ deadline }) => deadline && deadline > now);
}
