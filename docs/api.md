# API

The app exposes three read-only `GET` routes that read D1 and answer JSON,
implemented in [`server/api/`](../server/api). They read articles through the
[`visible_articles`](database.md#views) view, so they include only sources with
`enabled = 1` and leave out articles labelled `skip` (see
[filtering](sources.md#filtering)). The response types are in
[`shared/types/news.ts`](../shared/types/news.ts). A fourth route serves the
copied covers.

Dates are Unix seconds.

## `GET /api/articles`

Returns one page of articles, newest first (`published_at DESC`, then
`id DESC`). Articles with no date come last. A page holds 20 articles.

| Parameter   | Meaning                                                                                                                                       |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `page`      | Page number, from 1. A missing value, text, or a number below 1 counts as 1.                                                                  |
| `source_id` | Comma-separated source ids, such as `10,11`. A value that is not a number, or is `0`, is dropped. With no id left, the filter does not apply. |
| `q`         | Text that must appear in the title or the summary (`LIKE`).                                                                                   |

`q` matches literally: `%`, `_` and `\` stand for themselves, not for wildcards.

`view` picks which articles the page holds and their order. Without it, or with
any other value, the page holds every article.

- `view=front` is the home page. A source that is not in Spanish gives only its
  newest article of each day in Lima. Papers are not limited.
- `view=calls` holds what is open to applications: the articles labelled `call`
  or `event` whose `deadline` has not passed, and the ones labelled `call` that
  have no deadline and are at most 30 days old. The ones without a deadline come
  first, newest first. The others follow, the next to close first.

```sh
curl 'http://localhost:8787/api/articles?source_id=8&page=1'
```

```json
{
  "articles": [
    {
      "id": 142,
      "title": "Want to develop your skills?",
      "link": "https://home.cern/want-to-develop-your-skills/",
      "description": "At CERN, the Learning and Development service provides …",
      "author": "Anais Schaeffer",
      "image": null,
      "published_at": 1790859959,
      "label": "news",
      "deadline": null,
      "source_id": 8,
      "source_name": "CERN",
      "category": "ciencia",
      "language": "en"
    }
  ],
  "page": 1,
  "pageSize": 20
}
```

The response has no total. A page with fewer articles than `pageSize` is the
last one.

## `GET /api/closing-soon`

Returns up to five calls or events, the next to close first, as
`{ "articles": [...] }` with the articles of the route above. A source gives at
most two. A call that closes in less than three days is left out, because it
leaves no time to prepare an application.

## `GET /api/sources`

Returns the enabled sources, sorted by name.

```sh
curl 'http://localhost:8787/api/sources'
```

```json
{
  "sources": [
    {
      "id": 12,
      "name": "@asdfpucp",
      "category": "institucional",
      "language": "es",
      "last_fetched_at": 1791107701,
      "last_error": null,
      "article_count": 8
    }
  ]
}
```

`last_fetched_at` is the last successful check (`null` if there has been none).
`last_error` is the reason for the last failed check. See
[failures](sources.md#failures). `article_count` counts the articles the API
shows.

## `GET /images/<source_id>/<guid>`

Returns a cover from R2
([`server/routes/images`](../server/routes/images/%5B...key%5D.get.ts)). It is
the `image` value of an article whose cover was copied. A missing object
answers 404.
