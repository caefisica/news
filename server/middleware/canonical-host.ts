import { SITE_URL } from "#shared/site";

// Cloudflare always serves the Worker here too. Once SITE_URL is a domain of its
// own, this address sends its readers and its search ranking there.
const WORKERS_HOST = "news.caefisica.workers.dev";

export default defineEventHandler(async (event) => {
  const url = getRequestURL(event);

  if (url.host === WORKERS_HOST && url.host !== new URL(SITE_URL).host) {
    await sendRedirect(event, SITE_URL + url.pathname + url.search, 301);
  }
});
