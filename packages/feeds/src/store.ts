// Every query the ingest side runs. The web app reads through the views the
// migrations define.
import type { Article, Label, Source } from "./types";

const SOURCE_COLUMNS = "id, name, url, kind, parser, category";

export async function listEnabledSources(db: D1Database): Promise<Source[]> {
  const { results } = await db
    .prepare(`SELECT ${SOURCE_COLUMNS} FROM sources WHERE enabled = 1`)
    .all<Source>();
  return results;
}

export function findEnabledSource(db: D1Database, id: number): Promise<Source | null> {
  return db
    .prepare(`SELECT ${SOURCE_COLUMNS} FROM sources WHERE id = ? AND enabled = 1`)
    .bind(id)
    .first<Source>();
}

// Returns how many articles were new. A stored article is not updated here.
export async function insertArticles(
  db: D1Database,
  sourceId: number,
  articles: Article[],
): Promise<number> {
  if (articles.length === 0) {
    return 0;
  }
  const insert = db.prepare(
    `INSERT OR IGNORE INTO articles (source_id, guid, title, link, description, author, image, published_at, deadline)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const results = await db.batch(
    articles.map((a) =>
      insert.bind(
        sourceId,
        a.guid,
        a.title,
        a.link,
        a.description,
        a.author,
        a.image,
        a.published_at,
        a.deadline ?? null,
      ),
    ),
  );
  return results.reduce((total, result) => total + result.meta.changes, 0);
}

// Sources extend their deadlines, so a stored one follows its source.
export async function updateDeadlines(
  db: D1Database,
  sourceId: number,
  articles: Article[],
): Promise<void> {
  const dated = articles.filter((a) => a.deadline);
  if (dated.length === 0) {
    return;
  }
  const update = db.prepare(
    "UPDATE articles SET deadline = ?1 WHERE source_id = ?2 AND guid = ?3 AND deadline IS NOT ?1",
  );
  await db.batch(dated.map((a) => update.bind(a.deadline, sourceId, a.guid)));
}

export async function recordSuccess(db: D1Database, sourceId: number): Promise<void> {
  await db
    .prepare("UPDATE sources SET last_fetched_at = unixepoch(), last_error = NULL WHERE id = ?")
    .bind(sourceId)
    .run();
}

// Leaves `last_fetched_at` as it was, so the sources page shows the last success.
export async function recordError(db: D1Database, sourceId: number, reason: string): Promise<void> {
  await db.prepare("UPDATE sources SET last_error = ? WHERE id = ?").bind(reason, sourceId).run();
}

// The guids whose stored image is still the source's link, not a copy.
export async function guidsWithRemoteImage(db: D1Database, sourceId: number): Promise<Set<string>> {
  const { results } = await db
    .prepare("SELECT guid FROM articles WHERE source_id = ? AND image LIKE 'http%'")
    .bind(sourceId)
    .all<{ guid: string }>();
  return new Set(results.map((row) => row.guid));
}

export async function setImages(
  db: D1Database,
  sourceId: number,
  images: { guid: string; path: string }[],
): Promise<void> {
  if (images.length === 0) {
    return;
  }
  const update = db.prepare("UPDATE articles SET image = ? WHERE source_id = ? AND guid = ?");
  await db.batch(images.map(({ guid, path }) => update.bind(path, sourceId, guid)));
}

export interface Unlabelled {
  id: number;
  title: string;
  description: string | null;
}

export async function newestUnlabelled(
  db: D1Database,
  sourceId: number,
  limit: number,
): Promise<Unlabelled[]> {
  const { results } = await db
    .prepare(
      `SELECT id, title, description FROM articles WHERE source_id = ? AND label IS NULL
       ORDER BY published_at DESC, id DESC LIMIT ?`,
    )
    .bind(sourceId, limit)
    .all<Unlabelled>();
  return results;
}

export async function setLabel(db: D1Database, articleId: number, label: Label): Promise<void> {
  await db.prepare("UPDATE articles SET label = ? WHERE id = ?").bind(label, articleId).run();
}

export async function labelUnlabelled(
  db: D1Database,
  sourceId: number,
  label: Label,
): Promise<void> {
  await db
    .prepare("UPDATE articles SET label = ? WHERE source_id = ? AND label IS NULL")
    .bind(label, sourceId)
    .run();
}
