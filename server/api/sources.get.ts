export default defineEventHandler(async (event) => {
  const { DB }: { DB: D1Database } = event.context.cloudflare.env;

  const { results } = await DB.prepare(`
      SELECT
        id, name, category, language,
        last_fetched_at, last_error,
        (SELECT COUNT(*) FROM articles WHERE source_id = sources.id AND label IS NOT 'skip')
          AS article_count
      FROM sources
      WHERE enabled = 1
      ORDER BY name ASC
    `).all();

  return { sources: results };
});
