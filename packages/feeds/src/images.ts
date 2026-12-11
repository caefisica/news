import { guidsWithRemoteImage, setImages } from "./store";
import type { Article, Source } from "./types";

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
// copy while the source offers a fresh link. A failed copy keeps the link and
// is tried again on the next check. Only database writes reject.
export async function keepImages(
  source: Source,
  articles: Article[],
  db: D1Database,
  bucket: R2Bucket,
): Promise<void> {
  const offered = articles.filter((a) => a.image);
  if (offered.length === 0) {
    return;
  }

  const remote = await guidsWithRemoteImage(db, source.id);
  const pending = offered.filter((a) => remote.has(a.guid));

  const copies = await Promise.allSettled(
    pending.map(async ({ guid, image }) => {
      const key = `${source.id}/${encodeURIComponent(guid)}`;
      await copy(image!, key, bucket);
      return { guid, path: `/images/${key}` };
    }),
  );

  const copied = copies.flatMap((c) => (c.status === "fulfilled" ? [c.value] : []));
  await setImages(db, source.id, copied);

  const failed = copies.find((c) => c.status === "rejected");
  if (failed) {
    console.error(
      `[${source.name}] ${pending.length - copied.length} images not copied: ${String(failed.reason)}`,
    );
  }
}
