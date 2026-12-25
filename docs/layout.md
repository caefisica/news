# Repository layout

The repository is a Bun workspace (`workspaces` in
[`package.json`](../package.json)) with one shared package and two workers.

```text
app/                    Nuxt 4 interface
server/api/             API routes
server/routes/          the copied covers, robots.txt and the sitemap
server/middleware/      the redirect from the workers.dev address
shared/                 the site's address, preview images and API types
cloudflare.json         shared Cloudflare account configuration
db/                     migrations and the D1 database name and id
packages/feeds/         shared ingest logic (@news-reader/feeds)
workers/ingest/         cron and queue worker that ingests the sources
scripts/                migration, ingest, preview images and scheduled checks
test/                   Vitest tests
docs/                   this documentation
.github/                workflows, actions, issue template and CONTRIBUTING
```

## `app/`

| Folder         | Contents                                                                                |
| -------------- | --------------------------------------------------------------------------------------- |
| `pages/`       | The routes. [Web app](app.md) lists them.                                               |
| `components/`  | Interface components, such as the sidebar, the article list and detail, and the search. |
| `composables/` | View filters, sources, saved articles, page metadata and a media-query helper.          |
| `utils/`       | Dates, source colors, the check cadence, the feed's metadata and the shortcut guard.    |
| `layouts/`     | The layout with the sidebar.                                                            |
| `assets/css/`  | Global styles and design tokens.                                                        |

[Web app](app.md) describes how these pieces behave.

## `packages/feeds/src/`

| Path                | Responsibility                                                    |
| ------------------- | ----------------------------------------------------------------- |
| `ingest.ts`         | `ingestSource`: checks one source and records the result.         |
| `kinds/index.ts`    | The registry: how each `kind` fetches, and its fixed label.       |
| `kinds/feed/`       | Downloads RSS and Atom feeds, and the feed parsers in `parsers/`. |
| `kinds/instagram/`  | Downloads the posts of an account and builds their titles.        |
| `kinds/openalex.ts` | Reads a works query from OpenAlex.                                |
| `kinds/inspire.ts`  | Reads PhD positions from INSPIRE.                                 |
| `kinds/indico.ts`   | Reads the events of ICTP and UNI.                                 |
| `kinds/saifr.ts`    | Reads the events of ICTP-SAIFR that accept applications.          |
| `kinds/sbf.ts`      | Reads the calls of the SBF.                                       |
| `kinds/programs/`   | Gives the yearly programmes that accept applications.             |
| `kinds/json.ts`     | Downloads JSON for the kinds that read an API.                    |
| `deadline.ts`       | Finds the last day to apply in Portuguese, Spanish or English.    |
| `store.ts`          | Every SQL statement of the ingest.                                |
| `images.ts`         | `keepImages`: copies covers to R2.                                |
| `classify.ts`       | `classifyNew`: labels new articles with Workers AI.               |
| `schedule.ts`       | `dueSources`, the cron and the cadence by `kind`.                 |
| `text.ts`           | Cleans, cuts and dates the text of an item.                       |
| `errors.ts`         | `SourceError`, a failure with a reason for the reader.            |
| `types.ts`          | `Source`, `Article` and `Label`.                                  |
| `index.ts`          | The package's public exports.                                     |

The app reads two modules of the package on their own, without the rest of the
ingest: `@news-reader/feeds/schedule`, to show the cadence
([`app/utils/cadence.ts`](../app/utils/cadence.ts)), and
`@news-reader/feeds/programs`, for the pages in `/programas`.
[Architecture](architecture.md) explains how the other pieces fit together.

## Configuration

Each worker has its own `cloudflare.config.ts`: the root one for `news`, and one
in [`workers/ingest`](../workers/ingest), which configures the cron and the
queue. These files configure the project:

| File                                              | Purpose                                               |
| ------------------------------------------------- | ----------------------------------------------------- |
| [`cloudflare.config.ts`](../cloudflare.config.ts) | The `news` worker: `ASSETS`, `DB` and `IMAGES`.       |
| [`wrangler.config.ts`](../wrangler.config.ts)     | How to build Nuxt for `cf-wrangler dev`.              |
| [`nuxt.config.ts`](../nuxt.config.ts)             | Modules, the `cloudflare_module` preset and metadata. |
| [`.oxlintrc.json`](../.oxlintrc.json)             | Lint rules.                                           |
| [`.oxfmtrc.json`](../.oxfmtrc.json)               | Code, Markdown, JSON and YAML formatting.             |
| [`vitest.config.ts`](../vitest.config.ts)         | Which files are tests.                                |
| [`mise.toml`](../mise.toml)                       | The Bun and Node versions.                            |
| [`tsconfig.json`](../tsconfig.json)               | Extends the config that Nuxt generates.               |
| [`test/tsconfig.json`](../test/tsconfig.json)     | Type-checks the tests and `scripts`.                  |
