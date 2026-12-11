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
   schedules the worker with `*/15 * * * *`.
2. **Dispatch.** The `scheduled` handler in
   [`workers/ingest/src/index.ts`](../workers/ingest/src/index.ts) reads the
   sources with `enabled = 1` and keeps those that
   [`dueSources`](../packages/feeds/src/schedule.ts) marks as due for that run
   (see [polling cadence](sources.md#polling-cadence)). It sends one message per
   source to the `news-ingest` queue.
3. **Consume.** The `queue` handler receives one message per invocation
   (`maxBatchSize: 1`). It acknowledges the message (`ack`) when the source
   resolves and asks the queue to deliver it again (`retry`) when it rejects.
4. **Source.** [`processSource`](../packages/feeds/src/process.ts) does the work
   for one source:

   ```text
   fetchItems ⇢ parseItem ⇢ INSERT OR IGNORE ⇢ keepImages ⇢ UPDATE sources
   ```

   - `fetchItems` downloads by the source's `kind`: an XML feed, an Instagram
     account or an OpenAlex query.
   - `parseItem` turns each item into a normalized article, using the parser
     named in the `parser` column.
   - `INSERT OR IGNORE` stores the articles that have a `guid`, a `title` and a
     `link`. The unique key `(source_id, guid)` prevents duplicates, so a later
     check does not rewrite a stored article.
   - [`keepImages`](../packages/feeds/src/images.ts) copies to R2 the cover of
     each offered article whose `image` is still the source's link, and sets
     `image` to the path of the copy. Source links expire. A failed download
     keeps the link, which is tried again while the source still offers the
     article. The check does not fail.
   - When everything works, `last_fetched_at` takes the current time and
     `last_error` becomes `NULL`.
   - A failed check is recorded instead. See [failures](sources.md#failures).

5. **Classify.** [`classifySource`](../packages/feeds/src/classify.ts) labels up
   to 20 of the source's newest unlabelled articles. See
   [filtering](sources.md#filtering).

A source that cannot be downloaded or parsed resolves, so its message is
acknowledged and the source waits for its next scheduled check. A failure to
write to the database rejects, so that source alone is delivered again, up to
the queue's `maxRetries` (3). The articles already stored are ignored.
`processSource` logs one line per source and the dispatch logs how many sources
it sent. Both workers have Cloudflare observability enabled.
