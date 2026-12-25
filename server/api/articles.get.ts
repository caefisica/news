import type { Article, ArticlePage } from "#shared/types/news";

const PAGE_SIZE = 20;

// A call without a deadline is taken as open for this long.
const UNDATED_CALL_DAYS = 30;

const LIMA_OFFSET = 5 * 3600;
const DAY = 86_400;

// The calls still open. The undated ones go first, because their deadline is only
// in the call itself and can be near. The label is checked for the dated ones
// too, because a news item can state a deadline.
const CALLS = {
  condition: `((deadline >= unixepoch() AND label IN ('call', 'event'))
    OR (label = 'call' AND deadline IS NULL
      AND published_at >= unixepoch() - ${UNDATED_CALL_DAYS * DAY}))`,
  order: "deadline IS NOT NULL, deadline, published_at DESC, id DESC",
};

// A foreign outlet shows only its newest article of each day in Lima, so the
// ones that publish many a day leave room for the rest. Papers are exempt:
// theirs is the source of papers written in Peru.
const FRONT = {
  condition: `(language = 'es' OR label IS 'paper' OR NOT EXISTS (
    SELECT 1 FROM visible_articles newer
    WHERE newer.source_id = visible_articles.source_id
      AND newer.label IS NOT 'paper'
      AND newer.published_at >= visible_articles.published_at
      AND newer.published_at <
        ((visible_articles.published_at - ${LIMA_OFFSET}) / ${DAY} + 1) * ${DAY} + ${LIMA_OFFSET}
      AND (newer.published_at, newer.id) > (visible_articles.published_at, visible_articles.id)
  ))`,
  order: "published_at DESC, id DESC",
};

const VIEWS: Record<string, { condition: string; order: string }> = { calls: CALLS, front: FRONT };

export default defineEventHandler(async (event): Promise<ArticlePage> => {
  const { DB }: { DB: D1Database } = event.context.cloudflare.env;

  const query = getQuery(event);
  const page = Math.max(1, Number(query.page) || 1);

  const sourceIds = query.source_id
    ? String(query.source_id).split(",").map(Number).filter(Boolean)
    : [];
  const search = query.q ? String(query.q).trim() : "";

  const view = VIEWS[String(query.view)];
  const conditions: string[] = view ? [view.condition] : [];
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
      SELECT id, title, link, description, author, image, published_at, label, deadline,
        source_id, source_name, category, language
      FROM visible_articles
      ${where}
      ORDER BY ${view?.order ?? "published_at DESC, id DESC"}
      LIMIT ? OFFSET ?
    `)
    .bind(...bindings, PAGE_SIZE, (page - 1) * PAGE_SIZE)
    .all<Article>();

  return { articles: results, page, pageSize: PAGE_SIZE };
});
