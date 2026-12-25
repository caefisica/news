import { endOfDayInLima } from "./text";

// How a language writes a date, and what comes before the last day to apply.
// `reach` is how many characters after the phrase its dates can be.
interface Wording {
  // Each has the groups `day` and `month`, a number or a name, and maybe `year`.
  dates: RegExp[];
  months: Record<string, number>;
  phrases: { pattern: RegExp; reach: number }[];
}

// "31/01/2027" and "31/01". The lookahead leaves out a term such as "1/2027".
const NUMERIC_DATE = /\b(?<day>\d{1,2})\/(?<month>\d{1,2})(?:\/(?<year>\d{4}))?(?![\d/])/gu;

// "31 de enero de 2027", "30 de octubre 2026" and "1º de março".
const DATE_WITH_DE =
  /\b(?<day>\d{1,2})[º°]?\s+de\s+(?<month>[a-zç]+)(?:\s+(?:del?\s+)?(?<year>\d{4}))?/giu;

export const PORTUGUESE: Wording = {
  dates: [NUMERIC_DATE, DATE_WITH_DE],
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
  dates: [NUMERIC_DATE, DATE_WITH_DE],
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
        /(?:postular|postulaci|inscr[ií]|solicitud|convocatoria|plazo).{0,120}?(?:hasta|cierra|cerrar|finaliza|vence|culmina)/giu,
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

// A numeric date is left out: "4/1/2027" is another day in the United States.
export const ENGLISH: Wording = {
  dates: [
    // "15th January 2027" and "1 April".
    /\b(?<day>\d{1,2})(?:st|nd|rd|th)?\s+(?<month>[a-z]+)(?:,?\s+(?<year>\d{4}))?/giu,
    // "January 20, 2027" and "February 1st". Not the "20" of "January 2027".
    /\b(?<month>[a-z]+)\s+(?<day>\d{1,2})(?!\d)(?:st|nd|rd|th)?(?:,?\s+(?<year>\d{4}))?/giu,
  ],
  months: {
    january: 1,
    february: 2,
    march: 3,
    april: 4,
    may: 5,
    june: 6,
    july: 7,
    august: 8,
    september: 9,
    october: 10,
    november: 11,
    december: 12,
  },
  phrases: [
    { pattern: /deadline|closing date/giu, reach: 60 },
    // "apply by", "applications received by the".
    {
      pattern:
        /(?:apply|application|registration|send|sent|submit|upload).{0,200}?\b(?:by|before|until|no later than|close on)\s/giu,
      reach: 26,
    },
  ],
};

// A phrase says nothing about the dates after this. The English "start" is the
// one of a contract, as in "Deadline: May 1, 2026 Expected starting date: August
// 1, 2026" and "apply if you graduate before the start on 1 November".
const SENTENCE_END = /[.;!?]\s|\bstart/iu;

const PERIOD_END = /^\s+(?:y|al?|até|hasta)\s+(?:el\s+)?\d/iu;

const LIMA_OFFSET = 5 * 3600;
const YEAR = 366 * 86_400;

function dayInLima(epoch: number): string {
  return new Date((epoch - LIMA_OFFSET) * 1000).toISOString().slice(0, 10);
}

function isoDay(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// A date without a year is the first one on or after the day of the post. The
// start of a period is left out: its year can be only at the end, as in "entre
// 1 de febrero y 30 de junio de 2026".
function datesIn(text: string, postedOn: string, { dates, months }: Wording): string[] {
  const matches = dates.flatMap((date) => [...text.matchAll(date)]);

  return matches.flatMap(({ index, 0: date, groups = {} }) => {
    if (PERIOD_END.test(text.slice(index + date.length))) return [];

    const day = Number(groups.day);
    const month = months[groups.month?.toLowerCase() ?? ""] ?? Number(groups.month);
    if (!(month >= 1 && month <= 12 && day >= 1 && day <= 31)) return [];

    if (groups.year) return [isoDay(Number(groups.year), month, day)];

    const postYear = Number(postedOn.slice(0, 4));
    const sameYear = isoDay(postYear, month, day);
    return [sameYear >= postedOn ? sameYear : isoDay(postYear + 1, month, day)];
  });
}

// The last day to apply that a post states, or null. The last date wins, because
// a post gives periods ("de 1/12 a 31/01/2027"), a priority date before the
// final one, or the dates of several calls. A date more than a year after the
// post is a typing error or the end of a contract.
export function deadlineIn(text: string, postedAt: number | null, wording: Wording): number | null {
  if (postedAt === null) return null;
  const postedOn = dayInLima(postedAt);
  const yearLater = dayInLima(postedAt + YEAR);

  const dates = text.split(SENTENCE_END).flatMap((sentence) =>
    wording.phrases.flatMap(({ pattern, reach }) =>
      [...sentence.matchAll(pattern)].flatMap(({ index, 0: phrase }) => {
        const start = index + phrase.length;
        return datesIn(sentence.slice(start, start + reach), postedOn, wording);
      }),
    ),
  );

  const last = dates
    .filter((day) => day <= yearLater)
    .toSorted()
    .at(-1);
  return last ? endOfDayInLima(last) : null;
}
