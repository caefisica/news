import { bindings, defineConfig } from "cf/config";

import cloudflare from "./cloudflare.json" with { type: "json" };
import database from "./db/database.json" with { type: "json" };

export default defineConfig({
  accountId: cloudflare.accountId,
  worker: {
    name: "news",
    compatibilityDate: "2026-10-12",
    // Nitro's cloudflare_module preset uses unenv and requires the v1 compatibility layer.
    compatibilityFlags: ["nodejs_compat", "no_nodejs_compat_v2"],
    entrypoint: "./.output/server/index.mjs",
    observability: {
      enabled: true,
      redactQueryString: true,
      issues: { enabled: true },
    },
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1(database),
      IMAGES: bindings.r2({ name: cloudflare.imageBucket }),
    },
  },
});
