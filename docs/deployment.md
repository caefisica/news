# Deployment

[`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) runs on every
push to `master` and deploys only what the push changed. Only one deployment
runs at a time. A new one waits for the running one and does not cancel it.
[`ci.yml`](../.github/workflows/ci.yml) runs the same checks alone on every pull
request.

```mermaid
flowchart LR
    X[changes<br/>which files changed] --> B
    A[check<br/>lint, typecheck, tests, build] --> B[migrate<br/>remote D1]
    B --> C[deploy news]
    B --> D[deploy news-ingest]
```

| Job       | What it does                                                         |
| --------- | -------------------------------------------------------------------- |
| `changes` | Compares the push with the last successful run and selects the jobs. |
| `check`   | Calls [`ci.yml`](../.github/workflows/ci.yml) on every push.         |
| `migrate` | Runs `bun run db:migrate` and applies the pending migrations to D1.  |
| `deploy`  | Runs the `deploy:<worker>` task of each selected worker.             |

`migrate` and `deploy` wait for `check`. `deploy` also waits for `migrate`, but
runs when `migrate` is skipped. A failure in any earlier job stops them. The
failure of one worker does not cancel the others (`fail-fast: false`).

## What each push runs

The filter in the `changes` job lists the files each worker is built from. A
worker is deployed when any of them changed:

- `news` (root): `app`, `public`, `server`, `shared`, `packages/feeds`,
  `scripts/social-images.ts`, `tsconfig.json`, `nuxt.config.ts`,
  `cloudflare.config.ts` and `wrangler.config.ts`.
- `news-ingest`: `workers/ingest` and `packages/feeds`.

`bun.lock`, `cloudflare.json`, `db/database.json`, [`mise.toml`](../mise.toml)
and [`package.json`](../package.json) rebuild both. `migrate` runs when
`db/migrations`, `db/database.json` or `scripts/migrate.ts` change. A push that
changes none of these (documentation, tests) runs `check` and nothing else.

The push is compared with the head commit of the last successful run of the
workflow on `master`, not with the commit before the push. A run that fails or
that a newer push replaces in the queue is not successful, so the next run
deploys its changes too. When no successful run exists, everything deploys.

To deploy both workers and apply the migrations without a change, run the
workflow by hand from the Actions tab (`workflow_dispatch`). The `migrate` and
`deploy` jobs run only on `master`, so a manual run on another branch does
nothing but `check`.

`bun run deploy:news` builds Nuxt and runs `cf deploy --prebuilt`.
`deploy:ingest` runs `cf deploy` in `workers/ingest`.

The `check` job runs [`ci.yml`](../.github/workflows/ci.yml). The `migrate` and
`deploy` jobs install the tools pinned in [`mise.toml`](../mise.toml) with
`jdx/mise-action` and run `bun install --frozen-lockfile` before their script.
The `changes` job needs only `gh` and `jq`.

## Cloudflare setup

A fork uses one Cloudflare account for the Workers, D1 database, queue and R2
bucket. Complete these steps before the first deployment.

1. Open the Cloudflare dashboard and go to **Workers & Pages**. In **Account
   Details**, copy the **Account ID**.
2. Put that value in the `accountId` field of
   [`cloudflare.json`](../cloudflare.json). The two `cloudflare.config.ts` files
   import this file, so do not add an account ID to the workflow or to a shell
   environment.
3. In the dashboard, open **D1 SQL Database**, select **Create database**, and
   name it `news-reader`.
4. Copy the new database's ID into the `id` field of
   [`db/database.json`](../db/database.json).
5. Open **Queues**, select **Create queue**, and name it `news-ingest`.
6. Open **R2 object storage**, select **Create bucket**, and name it
   `news-images`. A different name goes in the `imageBucket` field of
   `cloudflare.json`.

7. Put the site's address in [`shared/site.ts`](../shared/site.ts).

## Change of domain

1. Add the domain to the Cloudflare account, and wait until its zone is active.
2. Add the domain to the `news` worker in
   [`cloudflare.config.ts`](../cloudflare.config.ts) and deploy. Check that the
   site answers there.
3. Change `SITE_URL` in [`shared/site.ts`](../shared/site.ts) and deploy.
   Canonical links, previews, `robots.txt` and the sitemap follow it.
   [`canonical-host.ts`](../server/middleware/canonical-host.ts) then sends each
   page of the `workers.dev` address to the same page of the domain. Keep that
   address on for at least a year, so search engines carry the ranking over.
4. Add the domain to Google Search Console and submit `/sitemap.xml`.

The browser keeps saved articles by address, so readers do not find their
`/guardados` on the new domain.

## API token

Create the CI token in **My Profile > API Tokens > Create Token > Custom token**
and scope it to the target account. Grant these account permissions:

- **Workers Scripts Edit** (the Workers **Editor** role) for existing Workers. A
  first deployment that creates the Workers needs product-level Workers
  **Admin** access; reduce it to **Editor** after the first deployment.
- **D1 Edit** for `bun run db:migrate` and database creation.
- **Queues Edit** for queue creation and consumer configuration.

Store the token as the GitHub repository secret `CLOUDFLARE_API_TOKEN` in
**Settings > Secrets and variables > Actions**. This repository does not use a
`CLOUDFLARE_ACCOUNT_ID` secret or workflow variable. The `cf` CLI reads
`accountId` from the root config for migrations and from the shared Cloudflare
configuration in both Worker configs.

## Secrets

The `migrate` and `deploy` jobs read the repository secret:

- `CLOUDFLARE_API_TOKEN`

The workflow sets `CF_SEND_TELEMETRY: "false"` for the `cf` CLI.

`news-ingest` requires the Worker secret `OPENALEX_API_KEY`, a free key from
[OpenAlex](https://openalex.org/settings/api-key). Set it once; later
deployments keep it:

```sh
cf workers secrets update OPENALEX_API_KEY --worker news-ingest --text KEY
```

For `bun run ingest`, put the same name in an ignored `.env` file.

## Migrations

Migrations run before the workers. See the
[migration rules](database.md#migrations). To apply migrations outside the
workflow, run `bun run db:migrate` from the repository root with
`CLOUDFLARE_API_TOKEN` set in the environment. The root
[`cloudflare.config.ts`](../cloudflare.config.ts) supplies the account ID.

## Other automation

- [`check-sources.yml`](../.github/workflows/check-sources.yml) runs
  [`scripts/check-sources.ts`](../scripts/check-sources.ts) daily. It reads the
  public `/api/sources` and fails when a source has had no successful fetch in
  24 hours. GitHub emails the failure.
- [`check-programs.yml`](../.github/workflows/check-programs.yml) runs
  [`scripts/check-programs.ts`](../scripts/check-programs.ts) on Mondays. It
  fails while a [yearly programme](sources.md#yearly-programmes) needs the dates
  of its next call.
- [`analisis_codeql.yml`](../.github/workflows/analisis_codeql.yml) runs
  GitHub's code analysis on every pull request, on every push to `master`, on
  Fridays at 11:00 UTC and on demand.
- [`dependabot.yml`](../.github/dependabot.yml) checks the Bun dependencies and
  the GitHub Actions daily.
