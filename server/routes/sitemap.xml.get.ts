import { programPath, programs } from "@news-reader/feeds/programs";

import { absoluteUrl } from "#shared/site";

const PATHS = [
  "/",
  "/convocatorias",
  "/programas",
  ...programs.map(programPath),
  "/sources",
  "/about",
];

export default defineEventHandler((event) => {
  const urls = PATHS.map((path) => `  <url><loc>${absoluteUrl(path)}</loc></url>`);

  setResponseHeader(event, "content-type", "application/xml; charset=utf-8");
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
});
