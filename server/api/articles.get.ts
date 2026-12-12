import type { Article, ArticlePage } from "#shared/types/news";

const PAGE_SIZE = 20;

export default defineEventHandler(async (event): Promise<ArticlePage> => {
  const { DB }: { DB: D1Database } = event.context.cloudflare.env;

  const query = getQuery(event);
  const page = Math.max(1, Number(query.page) || 1);

  const sourceIds = query.source_id
    ? String(query.source_id).split(",").map(Number).filter(Boolean)
    : [];
  const search = query.q ? String(query.q).trim() : "";

  const conditions: string[] = [];
  const bindings: (string | number)[] = [];

  if (sourceIds.length > 0) {
    conditions.push(`source_id IN (${sourceIds.map(() => "?").join(",")})`);
    bindings.push(...sourceIds);
  }

  if (search) {
    const pattern = `%${search.replaceAll(/[\\%_]/gu, "\\$&")}%`;
    conditions.push(`(title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\')`);
    bindings.push(pattern, pattern);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const { results } = await DB.prepare(`
      SELECT id, title, link, description, author, image, published_at, label,
        source_id, source_name, category, language
      FROM visible_articles
      ${where}
      ORDER BY published_at DESC, id DESC
      LIMIT ? OFFSET ?
    `)
    .bind(...bindings, PAGE_SIZE, (page - 1) * PAGE_SIZE)
    .all<Article>();

  return { articles: results, page, pageSize: PAGE_SIZE };
});
