import type { NormalizedArticle, Source } from "./types";

const TIMEOUT_MS = 10_000;
// The app serves a copy from its own origin, so nothing that can run script.
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

async function copy(url: string, key: string, bucket: R2Bucket): Promise<void> {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  const contentType = res.headers.get("content-type") ?? "";
  if (!res.ok || !TYPES.has(contentType)) {
    throw new Error(`status ${res.status}, type "${contentType}"`);
  }
  await bucket.put(key, await res.arrayBuffer(), { httpMetadata: { contentType } });
}

// Source image links expire, so each stored article that still has one gets a
// copy while the feed offers a fresh link. A failed copy keeps the link and is
// tried again on the next check. Only database writes reject.
export async function keepImages(
  source: Source,
  articles: NormalizedArticle[],
  db: D1Database,
  bucket: R2Bucket,
): Promise<void> {
  const offered = articles.filter((a) => a.image);
  if (offered.length === 0) {
    return;
  }

  const { results } = await db
    .prepare("SELECT guid FROM articles WHERE source_id = ? AND image LIKE 'http%'")
    .bind(source.id)
    .all<{ guid: string }>();
  const remote = new Set(results.map((row) => row.guid));
  const pending = offered.filter((a) => remote.has(a.guid));

  const copies = await Promise.allSettled(
    pending.map(async (a) => {
      const key = `${source.id}/${encodeURIComponent(a.guid)}`;
      await copy(a.image!, key, bucket);
      return db
        .prepare("UPDATE articles SET image = ? WHERE source_id = ? AND guid = ?")
        .bind(`/images/${key}`, source.id, a.guid);
    }),
  );

  const updates = copies.flatMap((c) => (c.status === "fulfilled" ? [c.value] : []));
  if (updates.length > 0) {
    await db.batch(updates);
  }

  const failed = copies.find((c) => c.status === "rejected");
  if (failed) {
    console.error(
      `[${source.name}] ${pending.length - updates.length} images not copied: ${String(failed.reason)}`,
    );
  }
}
