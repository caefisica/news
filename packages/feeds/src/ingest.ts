import { classifyNew } from "./classify";
import type { DecisionModel } from "./classify";
import { SourceError } from "./errors";
import { keepImages } from "./images";
import { kinds } from "./kinds/index";
import type { Kind } from "./kinds/index";
import * as store from "./store";
import type { Article, Secrets, Source } from "./types";

// The bindings of the ingest worker, which the local script also builds.
export interface IngestEnv extends Secrets {
  DB: D1Database;
  IMAGES: R2Bucket;
  // Without a model new articles stay unlabelled, which keeps them visible.
  AI?: DecisionModel;
}

function kindOf(source: Source): Kind {
  const kind = kinds[source.kind] as Kind | undefined;
  if (!kind) {
    throw new Error(`unknown kind "${source.kind}"`);
  }
  return kind;
}

const complete = (a: Article) => Boolean(a.guid && a.title && a.link);

async function recordFailure(source: Source, db: D1Database, err: unknown): Promise<void> {
  const log = `[${source.name}] check failed: ${err instanceof Error ? err.message : String(err)}`;

  // A source that does not answer is no error of this code. check-sources
  // fails when one has stayed away for a day.
  if (err instanceof SourceError) {
    console.warn(log);
    await store.recordError(db, source.id, err.message);
    return;
  }

  console.error(log);
  await store.recordError(db, source.id, "No se pudo revisar la fuente por un error inesperado.");
}

// Checks one source: fetch, store, copy covers, label. The source is read
// again here, so a source disabled after it was queued is not checked.
// A source that fails to answer resolves after recording `sources.last_error`.
// A database failure rejects after recording it, so the queue retries.
export async function ingestSource(id: number, env: IngestEnv): Promise<void> {
  const source = await store.findEnabledSource(env.DB, id);
  if (!source) {
    console.log(`source ${id} is disabled or deleted, not checked`);
    return;
  }

  let kind: Kind;
  let fetched: Article[];
  try {
    kind = kindOf(source);
    fetched = await kind.fetch(source, env);
  } catch (err) {
    await recordFailure(source, env.DB, err);
    return;
  }

  const articles = fetched.filter(complete);
  try {
    const inserted = await store.insertArticles(env.DB, source.id, articles);
    await store.updateDeadlines(env.DB, source.id, articles);
    await store.recordSuccess(env.DB, source.id);
    await keepImages(source, articles, env.DB, env.IMAGES);
    console.log(
      `[${source.name}] inserted ${inserted}, ignored ${articles.length - inserted} already stored, ` +
        `skipped ${fetched.length - articles.length} without guid, title or link`,
    );
  } catch (err) {
    await recordFailure(source, env.DB, err);
    throw err;
  }

  if (kind.label) {
    await store.labelUnlabelled(env.DB, source.id, kind.label);
  } else if (env.AI) {
    await classifyNew(source, env.DB, env.AI);
  }
}
