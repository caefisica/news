import { endOfDayInLima } from "./text";

// How a language names the months, and what comes before the last day to apply.
// `reach` is how many characters after the phrase its dates can be.
interface Wording {
  months: Record<string, number>;
  phrases: { pattern: RegExp; reach: number }[];
}

export const PORTUGUESE: Wording = {
  months: {
    janeiro: 1,
    fevereiro: 2,
    março: 3,
    abril: 4,
    maio: 5,
    junho: 6,
    julho: 7,
    agosto: 8,
    setembro: 9,
    outubro: 10,
    novembro: 11,
    dezembro: 12,
  },
  phrases: [{ pattern: /inscriç|prazo|candidatura|deadline/giu, reach: 140 }],
};

export const SPANISH: Wording = {
  months: {
    enero: 1,
    febrero: 2,
    marzo: 3,
    abril: 4,
    mayo: 5,
    junio: 6,
    julio: 7,
    agosto: 8,
    setiembre: 9,
    septiembre: 9,
    octubre: 10,
    noviembre: 11,
    diciembre: 12,
  },
  phrases: [
    // "pueden postular hasta el", "las postulaciones cierran el". A bare "hasta
    // el" is often the last day to accept a grant, not to apply for it.
    {
      pattern:
        /(?:postular|postulaci|inscri|solicitud|convocatoria|plazo).{0,120}?(?:hasta|cierra|cerrar|finaliza|vence|culmina)/giu,
      reach: 45,
    },
    // A heading, which a list with the date of each university can follow.
    {
      pattern:
        /fecha límite|cierre (?:de|del|de la) (?:convocatoria|concurso|postulaci|inscripci)/giu,
      reach: 600,
    },
  ],
};

const SENTENCE_END = /[.;!?]\s/u;

// "31/01/2027", "31/01", "31 de enero de 2027", "30 de octubre 2026" and "1º de
// março". The lookahead leaves out a term such as "1/2027".
const DATE =
  /\b(\d{1,2})(?:\/(\d{1,2})(?:\/(\d{4}))?(?![\d/])|[º°]?\s+de\s+([a-zç]+)(?:\s+(?:del?\s+)?(\d{4}))?)/giu;

const PERIOD_END = /^\s+(?:y|al?|até|hasta)\s+(?:el\s+)?\d/iu;

const LIMA_OFFSET = 5 * 3600;

function dayInLima(epoch: number): string {
  return new Date((epoch - LIMA_OFFSET) * 1000).toISOString().slice(0, 10);
}

function isoDay(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// A date without a year is the first one on or after the day of the post. The
// start of a period is left out: its year can be only at the end, as in "entre
// 1 de febrero y 30 de junio de 2026".
function datesIn(text: string, postedOn: string, months: Wording["months"]): string[] {
  return [...text.matchAll(DATE)].flatMap((match) => {
    const [date, day, number, numberYear, name, nameYear] = match;
    if (PERIOD_END.test(text.slice(match.index + date.length))) return [];

    const month = number ? Number(number) : (months[name?.toLowerCase() ?? ""] ?? 0);
    if (month < 1 || month > 12 || Number(day) < 1 || Number(day) > 31) return [];

    const year = numberYear ?? nameYear;
    if (year) return [isoDay(Number(year), month, Number(day))];

    const postYear = Number(postedOn.slice(0, 4));
    const sameYear = isoDay(postYear, month, Number(day));
    return [sameYear >= postedOn ? sameYear : isoDay(postYear + 1, month, Number(day))];
  });
}

// The last day to apply that a post states, or null. The last date wins, because
// a post gives periods ("de 1/12 a 31/01/2027"), a priority date before the
// final one, or the dates of several calls.
export function deadlineIn(
  text: string,
  postedAt: number | null,
  { months, phrases }: Wording,
): number | null {
  if (postedAt === null) return null;
  const postedOn = dayInLima(postedAt);

  const dates = text.split(SENTENCE_END).flatMap((sentence) =>
    phrases.flatMap(({ pattern, reach }) =>
      [...sentence.matchAll(pattern)].flatMap(({ index, 0: phrase }) => {
        const start = index + phrase.length;
        return datesIn(sentence.slice(start, start + reach), postedOn, months);
      }),
    ),
  );

  const last = dates.toSorted().at(-1);
  return last ? endOfDayInLima(last) : null;
}
