import { tmpdir } from "node:os";
import { join } from "node:path";

import { ingestSource, listEnabledSources } from "@news-reader/feeds";
import { getPlatformProxy } from "wrangler";

import config from "../cloudflare.config";
import cloudflare from "../server/cloudflare.json" with { type: "json" };
import database from "../server/db/database.json" with { type: "json" };

// getPlatformProxy reads Wrangler config files, so provide the bindings through a temporary config.
const configPath = join(tmpdir(), "news-ingest.wrangler.json");
await Bun.write(
  configPath,
  JSON.stringify({
    compatibility_date: config.worker.compatibilityDate,
    d1_databases: [{ binding: "DB", database_name: database.name, database_id: database.id }],
    r2_buckets: [{ binding: "IMAGES", bucket_name: cloudflare.imageBucket }],
  }),
);

// Use the local state shared by `bun run dev` and `bun run db:migrate:local`.
const { env, dispose } = await getPlatformProxy<{ DB: D1Database; IMAGES: R2Bucket }>({
  configPath,
  persist: { path: ".cloudflare/state/v3" },
  remoteBindings: false,
});

const sources = await listEnabledSources(env.DB);

if (sources.length === 0) {
  console.log("No enabled sources found. Run `bun run db:migrate:local` first.");
} else {
  console.log(`Processing ${sources.length} source(s)…`);
  // Without the AI binding new articles stay unlabelled.
  const ingestEnv = { ...env, OPENALEX_API_KEY: process.env.OPENALEX_API_KEY };
  await Promise.allSettled(sources.map(({ id }) => ingestSource(id, ingestEnv)));
}

await dispose();
