import { programStage } from "@news-reader/feeds/programs";
import type { Program } from "@news-reader/feeds/programs";

// scripts/social-images.ts runs before Nuxt defines the "~" alias.
import { dayText, monthText } from "./dates";

// Noon in UTC is the same day in Lima.
const noon = (day: string) => new Date(`${day}T12:00:00Z`);

export function closingText({ deadline }: Program): string {
  return `Cierra el ${dayText(new Date(deadline))}`;
}

// When to apply, in one or two sentences.
export function programDates(program: Program, now: Date): string {
  const stage = programStage(program, now.getTime() / 1000);

  if (stage === "upcoming") {
    return `Abre el ${dayText(noon(program.opensOn))}. ${closingText(program)}.`;
  }
  if (stage === "open") return `${closingText(program)}.`;

  const closed = dayText(new Date(program.deadline));
  return `Cerró el ${closed}. Las próximas fechas suelen salir en ${monthText(noon(program.renewOn))}.`;
}
