# Architecture

The project has two Cloudflare Workers, one D1 database, one queue and one R2
bucket. One worker ingests articles. The other is the web app, which only reads.

```mermaid
flowchart LR
    A[cron]
    I[news-ingest]
    Q[queue<br/>news-ingest]
    D[(D1)]
    R[(R2)]
    W[news<br/>Nuxt]

    A --> I
    I -->|copy covers| R
    R --> W
    I -->|due sources| Q
    Q -->|one source| I
    I -->|classify| M[Workers AI]
    I -->|fetch, parse, insert| D
    D --> W
```

| Worker        | Folder                                | What it does                                          |
| ------------- | ------------------------------------- | ----------------------------------------------------- |
| `news-ingest` | [`workers/ingest`](../workers/ingest) | Queues the sources that are due and stores each one.  |
| `news`        | root                                  | Serves the interface and the read-only [API](api.md). |

The ingest logic is in the package [`packages/feeds`](../packages/feeds)
(`@news-reader/feeds`). The worker only orchestrates it.
[`scripts/ingest.ts`](../scripts/ingest.ts) uses the same package to ingest
locally, without a queue. [Repository layout](layout.md) lists the other
folders.

## The ingest flow

1. **Cron.**
   [`workers/ingest/cloudflare.config.ts`](../workers/ingest/cloudflare.config.ts)
   schedules the worker with `CRON_SCHEDULE` from
   [`schedule.ts`](../packages/feeds/src/schedule.ts), every 15 minutes.
2. **Dispatch.** The `scheduled` handler in
   [`workers/ingest/src/index.ts`](../workers/ingest/src/index.ts) reads the
   sources with `enabled = 1` and keeps those that
   [`dueSources`](../packages/feeds/src/schedule.ts) marks as due for that run
   (see [polling cadence](sources.md#polling-cadence)). It sends one message per
   source to the `news-ingest` queue. A message holds only the source's `id`.
3. **Consume.** The `queue` handler receives one message per invocation
   (`maxBatchSize: 1`). It acknowledges the message (`ack`) when the source
   resolves and asks the queue to deliver it again (`retry`) when it rejects.
4. **Source.** [`ingestSource`](../packages/feeds/src/ingest.ts) does the work
   for one source:

   ```text
   findEnabledSource ⇢ kind.fetch ⇢ insertArticles ⇢ recordSuccess ⇢ keepImages ⇢ label
   ```

   - `findEnabledSource` reads the row again. A source disabled or deleted after
     it was queued is not checked.
   - `kind.fetch` downloads and reads the source with the entry for its `kind`
     in the [kinds registry](../packages/feeds/src/kinds/index.ts): an XML feed,
     an Instagram account or a JSON API. Each returns normalized articles.
   - `insertArticles` stores the articles that have a `guid`, a `title` and a
     `link` with `INSERT OR IGNORE`. The unique key `(source_id, guid)` prevents
     duplicates, so a later check does not rewrite a stored article. Only a
     deadline that the source moved is updated (`updateDeadlines`).
   - [`keepImages`](../packages/feeds/src/images.ts) copies to R2 the cover of
     each offered article whose `image` is still the source's link, and sets
     `image` to the path of the copy. Source links expire. A failed download
     keeps the link, which is tried again while the source still offers the
     article. The check does not fail.
   - When everything works, `last_fetched_at` takes the current time and
     `last_error` becomes `NULL`.
   - A failed check is recorded instead. See [failures](sources.md#failures).

5. **Label.** A kind with a fixed label, such as `paper` for OpenAlex, labels
   its new articles without the model. Otherwise
   [`classifyNew`](../packages/feeds/src/classify.ts) labels up to 20 of the
   source's newest unlabelled articles. See [filtering](sources.md#filtering).

A source that cannot be downloaded or parsed resolves, so its message is
acknowledged and the source waits for its next scheduled check. A failure to
write to the database rejects, so that source alone is delivered again, up to
the queue's `maxRetries` (3). The articles already stored are ignored.
`ingestSource` logs one line per source and the dispatch logs how many sources
it sent. Both workers have Cloudflare observability enabled.

## The ingest layers

| Layer    | File                                                                                               | Owns                                            |
| -------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Entry    | [`workers/ingest/src/index.ts`](../workers/ingest/src/index.ts)                                    | Cron dispatch and queue delivery.               |
| Use case | [`ingest.ts`](../packages/feeds/src/ingest.ts)                                                     | One source's check, its failures and its label. |
| Kinds    | [`kinds/`](../packages/feeds/src/kinds)                                                            | How each kind fetches and reads its articles.   |
| Store    | [`store.ts`](../packages/feeds/src/store.ts)                                                       | Every SQL statement of the ingest.              |
| Services | [`images.ts`](../packages/feeds/src/images.ts), [`classify.ts`](../packages/feeds/src/classify.ts) | Copying covers to R2, labelling with the model. |

[`scripts/ingest.ts`](../scripts/ingest.ts) calls `ingestSource` too, so the
worker and the local run check a source the same way.

## The read side

The web app reads articles only through the D1 view `visible_articles`, which
holds the articles of enabled sources that are not labelled `skip`. The view is
the one place that rule lives (see [database](database.md#views)). The
[API](api.md) handlers return the types in
[`shared/types/news.ts`](../shared/types/news.ts), and the app imports the same
types as `#shared/types/news`.
