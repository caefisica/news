import type { Article } from "#shared/types/news";

// A call that closes sooner leaves no time to prepare an application.
const DAYS_TO_APPLY = 3;
const PER_SOURCE = 2;
const SHOWN = 5;

// The next calls to close, from several sources.
export default defineEventHandler(async (event): Promise<{ articles: Article[] }> => {
  const { DB }: { DB: D1Database } = event.context.cloudflare.env;

  const { results } = await DB.prepare(`
      SELECT id, title, link, description, author, image, published_at, label, deadline,
        source_id, source_name, category, language
      FROM (
        SELECT *, row_number() OVER (PARTITION BY source_id ORDER BY deadline, id) AS position
        FROM visible_articles
        WHERE deadline >= unixepoch() + ? AND label IN ('call', 'event')
      )
      WHERE position <= ?
      ORDER BY deadline, id
      LIMIT ?
    `)
    .bind(DAYS_TO_APPLY * 86_400, PER_SOURCE, SHOWN)
    .all<Article>();

  return { articles: results };
});
