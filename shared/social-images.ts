import type { Program } from "@news-reader/feeds/programs";

// scripts/social-images.ts draws each of these before the build.
export const SOCIAL_IMAGE_SIZE = { width: 1200, height: 630 };

export const HOME_IMAGE = "/og/inicio.png";
export const CALLS_IMAGE = "/og/convocatorias.png";
export const PROGRAMS_IMAGE = "/og/programas.png";

// Social networks keep an image by its address, so new dates need a new one.
export function programImage({ id, deadline }: Program): string {
  return `/og/${id}-${deadline.slice(0, 10)}.png`;
}
