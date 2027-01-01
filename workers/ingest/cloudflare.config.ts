import { CRON_SCHEDULE } from "@news-reader/feeds/schedule";
import { bindings, defineConfig, triggers } from "cf/config";

import cloudflare from "../../cloudflare.json" with { type: "json" };
import database from "../../db/database.json" with { type: "json" };

const queue = "news-ingest";

export default defineConfig({
  accountId: cloudflare.accountId,
  worker: {
    name: "news-ingest",
    compatibilityDate: "2026-10-12",
    entrypoint: "src/index.ts",
    observability: {
      enabled: true,
      redactQueryString: true,
      issues: { enabled: true },
    },
    triggers: [
      triggers.scheduled({
        schedule: CRON_SCHEDULE,
      }),
      triggers.queue({
        maxBatchSize: 1,
        maxRetries: 3,
        name: queue,
      }),
    ],
    env: {
      AI: bindings.ai(),
      DB: bindings.d1(database),
      IMAGES: bindings.r2({ name: cloudflare.imageBucket }),
      OPENALEX_API_KEY: bindings.secret(),
      FEED_QUEUE: bindings.queue({
        name: queue,
      }),
    },
  },
});
