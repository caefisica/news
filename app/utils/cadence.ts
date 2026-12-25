import {
  API_INTERVAL_MINUTES,
  CRON_INTERVAL_MINUTES,
  INSTAGRAM_INTERVAL_MINUTES,
} from "@news-reader/feeds/schedule";

function every(minutes: number): string {
  if (minutes < 60) return `cada ${minutes} minutos`;
  return minutes === 60 ? "cada hora" : `cada ${minutes / 60} horas`;
}

// How often the ingest worker checks each kind of source, as the pages say it.
export const CHECKS = {
  feeds: every(CRON_INTERVAL_MINUTES),
  instagram: every(INSTAGRAM_INTERVAL_MINUTES),
  apis: every(API_INTERVAL_MINUTES),
};

export const CADENCE = `Revisamos las fuentes web ${CHECKS.feeds}, las cuentas de Instagram ${CHECKS.instagram} y los artículos científicos y las convocatorias del extranjero ${CHECKS.apis}.`;
