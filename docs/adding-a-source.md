# Adding a source

A new source is one row in a new migration. You do not need to touch code when
the parser already exists. Before you start, read the
[migration rules](database.md#migrations).

## 1. Pick the kind and the parser

| Source                    | `kind`      | `parser`               |
| ------------------------- | ----------- | ---------------------- |
| Standard RSS or Atom feed | `feed`      | `identity` (or `NULL`) |
| Blogger blog              | `feed`      | `blogspot`             |
| `gob.pe` RSS search       | `feed`      | `gobpe`                |
| WordPress feed            | `feed`      | `wordpress`            |
| APS Physics               | `feed`      | `aps`                  |
| Hyperspace feed           | `feed`      | `hyperspace`           |
| Quantiki feed             | `feed`      | `quantiki`             |
| Public Instagram account  | `instagram` | `NULL`                 |
| OpenAlex works query      | `openalex`  | `NULL`                 |
| INSPIRE jobs query        | `inspire`   | `NULL`                 |
| Indico category export    | `indico`    | `NULL`                 |
| ICTP-SAIFR pages query    | `saifr`     | `NULL`                 |
| SBF WordPress posts query | `sbf`       | `NULL`                 |

A yearly programme that announces its dates only on its own page is not a new
source. Add it to the [list of programmes](sources.md#yearly-programmes).

[Sources](sources.md#parsers) describes each parser. If the feed needs another
one, write it in
[`kinds/feed/parsers/`](../packages/feeds/src/kinds/feed/parsers) and register
it in
[`kinds/feed/parsers/index.ts`](../packages/feeds/src/kinds/feed/parsers/index.ts).
A new kind of source is an entry in
[`kinds/index.ts`](../packages/feeds/src/kinds/index.ts), a value of
`SourceKind` in [`types.ts`](../packages/feeds/src/types.ts) and its cadence in
[`schedule.ts`](../packages/feeds/src/schedule.ts).

## 2. Write the migration

Create the next numbered file in [`db/migrations`](../db/migrations), for
example `0014_add_<topic>_sources.sql`.

A feed:

```sql
INSERT OR IGNORE INTO sources (name, url, parser, category, language) VALUES
  ('Name', 'https://example.org/feed.xml', 'identity', 'ciencia', 'en');
```

An Instagram account, with the profile URL:

```sql
INSERT OR IGNORE INTO sources (name, url, kind, parser, category, language) VALUES
  ('@account', 'https://www.instagram.com/account/', 'instagram', NULL, 'institucional', 'es');
```

[Database](database.md#sources) describes the columns. For an Instagram source,
`name` is `@account`.

## 3. Try it locally

```sh
bun run db:migrate:local
bun run ingest
bun run test
```

`ingest` prints one line per source,
`[name] inserted N, ignored M already stored, skipped K without guid, title or link`.
When a source fails, `ingest` prints `check failed` instead and stores the
reason in `sources.last_error`. You can see it on `/sources` when you open
`bun run dev`. See [failures](sources.md#failures).

When the change merges into `master`, [deployment](deployment.md) applies the
migration to the remote database.

## Disable or remove a source

Use a new migration to disable or remove a source.

```sql
UPDATE sources SET enabled = 0 WHERE url = 'https://example.org/feed.xml';
```

A disabled source is no longer checked, and the API hides it and its articles.
`DELETE FROM sources WHERE url = ...` also deletes the source's articles, which
cascade with it.
