import type { Source } from "#shared/types/news";

export default defineEventHandler(async (event): Promise<{ sources: Source[] }> => {
  const { DB }: { DB: D1Database } = event.context.cloudflare.env;

  const { results } = await DB.prepare(`
      SELECT
        id, name, category, language,
        last_fetched_at, last_error,
        (SELECT COUNT(*) FROM visible_articles v WHERE v.source_id = sources.id)
          AS article_count
      FROM sources
      WHERE enabled = 1
      ORDER BY name ASC
    `).all<Source>();

  return { sources: results };
});
