import { endOfDayInLima } from "../../text";

const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

// What announces the date, and how far after it the date can be.
const ANNOUNCEMENT = /inscriç|prazo|candidatura|deadline/giu;
const REACH = 140;

// "31/01/2027", "31/01", "31 de janeiro de 2027" and "1º de março". The
// lookahead leaves out a term such as "1/2027".
const DATE =
  /\b(\d{1,2})(?:\/(\d{1,2})(?:\/(\d{4}))?(?![\d/])|[º°]?\s+de\s+([a-zç]+)(?:\s+de\s+(\d{4}))?)/giu;

function isoDay(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// A date without a year is the first one on or after the day of the post.
function datesIn(sentence: string, postedOn: string): string[] {
  return [...sentence.matchAll(DATE)].flatMap(([, day, number, numberYear, name, nameYear]) => {
    const month = number ? Number(number) : MONTHS.indexOf(name?.toLowerCase() ?? "") + 1;
    if (month < 1 || month > 12 || Number(day) < 1 || Number(day) > 31) return [];

    const year = numberYear ?? nameYear;
    if (year) return [isoDay(Number(year), month, Number(day))];

    const postYear = Number(postedOn.slice(0, 4));
    const sameYear = isoDay(postYear, month, Number(day));
    return [sameYear >= postedOn ? sameYear : isoDay(postYear + 1, month, Number(day))];
  });
}

// The deadline a Portuguese post states, or null. The last date wins, because
// a post gives periods ("de 1/12 a 31/01/2027") and a priority date before the
// final one.
export function deadlineIn(text: string, postedOn: string): number | null {
  const dates = [...text.matchAll(ANNOUNCEMENT)].flatMap(({ index }) => {
    const [sentence = ""] = text.slice(index, index + REACH).split(/[.;!?]\s/u);
    return datesIn(sentence, postedOn);
  });

  const last = dates.toSorted().at(-1);
  return last ? endOfDayInLima(last) : null;
}
