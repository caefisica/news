// The only place with the site's address. Canonical links, previews, robots.txt
// and the sitemap follow it, and so does the redirect in server/middleware.
export const SITE_URL = "https://news.caefisica.workers.dev";

export const SITE_NAME = "RSS para Físicos";

export function absoluteUrl(path: string): string {
  return new URL(path, SITE_URL).href;
}
