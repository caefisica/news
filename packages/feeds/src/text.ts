// Turns the HTML-bearing text sources give into the plain text stored for readers.

export function decodeNumericReference(reference: string): string {
  const body = reference.slice(2, -1).toLowerCase();
  const hexadecimal = body.startsWith("x");
  const digits = hexadecimal ? body.slice(1) : body;
  const validDigits = (hexadecimal ? /^[0-9a-f]+$/u : /^[0-9]+$/u).test(digits);
  if (!validDigits) return reference;

  const codePoint = hexadecimal ? Number.parseInt(digits, 16) : Math.trunc(Number(digits));

  if (
    !Number.isFinite(codePoint) ||
    codePoint < 0 ||
    codePoint > 0x10ffff ||
    (codePoint >= 0xd800 && codePoint <= 0xdfff)
  ) {
    return reference;
  }

  return String.fromCodePoint(codePoint);
}

function decodeEntities(text: string): string {
  return text
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&nbsp;", " ")
    .replaceAll(/&#(?:\d+|x[0-9a-f]+);/giu, decodeNumericReference)
    .replaceAll("&amp;", "&");
}

function isTagStart(character: string | undefined): boolean {
  if (character === "/" || character === "!" || character === "?") {
    return true;
  }

  const code = character?.codePointAt(0) ?? 0;
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

// A block's text is separate from the text before it, even without a space.
const BLOCK_TAG = /^\/?(?:p|div|br|li|ul|ol|h[1-6]|tr|td|table|section)\b/iu;

function stripHtml(html: string): string {
  const text: string[] = [];

  for (let index = 0; index < html.length; index += 1) {
    if (html[index] === "<" && isTagStart(html[index + 1])) {
      const end = html.indexOf(">", index + 2);
      if (end !== -1) {
        if (BLOCK_TAG.test(html.slice(index + 1, end))) text.push(" ");
        index = end;
        continue;
      }
    }

    text.push(html.charAt(index));
  }

  return text.join("").replaceAll(/\s+/gu, " ").trim();
}

export function cleanText(text: string): string {
  return decodeEntities(stripHtml(text)).trim();
}

export function truncate(text: string, max = 300): string {
  return text.length <= max ? text : text.slice(0, max).trimEnd() + "…";
}

// A summary is clean text cut for the article list, or null when empty.
export function summary(text: string | undefined): string | null {
  return truncate(cleanText(text ?? "")) || null;
}

// Epoch seconds, or null for a date that cannot be read.
export function epochSeconds(date: string | undefined): number | null {
  const ms = Date.parse(date ?? "");
  return Number.isNaN(ms) ? null : Math.floor(ms / 1000);
}

const daysInSpanish = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

// "5–9 de abril de 2027", of two days at midnight UTC.
export function dateRange(start: Date, end: Date): string {
  return daysInSpanish.formatRange(start, end);
}

// The last second of a "2027-01-31" day for a reader in Lima.
export function endOfDayInLima(day: string): number | null {
  return epochSeconds(`${day}T23:59:59-05:00`);
}
