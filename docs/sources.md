# Sources

A source is one row of the `sources` table (see [database](database.md)). Two
columns decide how it is processed:

- `kind` says how the articles are fetched and read: `feed`, `instagram`,
  `openalex`, `inspire`, `indico`, `saifr`, `sbf` or `programs`.
- `parser` says how each item of a feed is read. Other kinds leave it `NULL`.

The kinds registry is in
[`kinds/index.ts`](../packages/feeds/src/kinds/index.ts). To register a new
source, go to [adding a source](adding-a-source.md).

## Feeds

`kind = 'feed'` is the default.
[`kinds/feed/fetch.ts`](../packages/feeds/src/kinds/feed/fetch.ts) downloads the
URL with the user agent `caefisica-news-reader/1.0` and a timeout of 10 seconds.
It fails in these cases:

- The source answers with a status code that is not 2xx.
- The response is not XML, or its root element is not `rss`, `feed` or
  `rdf:RDF`. This rejects the HTML challenge pages that answer 200.

The XML is read with `fast-xml-parser`, with entity expansion off. An Atom
`feed` yields its `<entry>` elements. Any other root yields its `<item>`
elements. The item's `guid` is its `<guid>`, else its `<id>`, else its link.
That value, with the source, is the article's unique key.

## Instagram accounts

`kind = 'instagram'` reads the latest posts of a public account. The code is in
[`packages/feeds/src/kinds/instagram/`](../packages/feeds/src/kinds/instagram).

The request is anonymous. It uses no login or cookies, makes one GraphQL request
per account per check, and asks for the 12 most recent posts. Its header and
form values identify nobody.

- **Account.** The source stores `https://www.instagram.com/<account>/`. The
  username comes from the URL and must match `[A-Za-z0-9._]{1,30}`.
- **Own posts.** Only posts whose owner is the account are kept. Collaboration
  posts that belong to other accounts are skipped. A check that finds only those
  succeeds and stores nothing; an empty grid is an error.
- **Link.** It is `/p/<code>/`, or `/reel/<code>/` for a reel.
- **Date.** The grid has no date. The date is computed from the post's
  shortcode, which encodes the creation time
  ([`shortcodeTime`](../packages/feeds/src/kinds/instagram/fetch.ts)). For a
  reel it can be up to one minute earlier than the time Instagram shows.
- **Image.** The post's cover image (`display_uri`). Its link expires, so the
  [ingest](architecture.md#the-ingest-flow) keeps a copy.

The query uses a persisted-query identifier (`docId`) in
[`graphql.ts`](../packages/feeds/src/kinds/instagram/graphql.ts). Instagram
retires these identifiers from time to time. When that happens, the source fails
with the message
`Instagram rechazó la consulta. Puede que el identificador de la consulta haya cambiado.`
and `docId` needs an update.

## Papers

`kind = 'openalex'` reads scientific works from
[OpenAlex](https://docs.openalex.org). The source URL is a `works` query with a
`filter`. [`kinds/openalex.ts`](../packages/feeds/src/kinds/openalex.ts) adds a
publication window of the last 60 days and asks for the 100 newest works. A
paper can reach OpenAlex weeks after its publication date, so the window is
long, and a refused request loses nothing.

The request carries the [API key](deployment.md#secrets) in a header. Without a
key, OpenAlex counts requests by IP, and a Worker shares its IP, so production
is refused.

- **Link.** The DOI, else the OpenAlex record.
- **Authors.** Up to three who work in Peru, then `et al.`. A large
  collaboration is cut at 100 authors, so its Peruvian authors can be missing.
  Then the first three are named.
- **Date.** The publication date, at noon UTC.

## Calls

Four kinds read calls that a physics student can apply to, each from a public
JSON API. Their articles carry a `deadline`: the end of its last day in Lima.
Each check stores a deadline that the source has moved.

| `kind`    | Reads                                                                                                    | Label   |
| --------- | -------------------------------------------------------------------------------------------------------- | ------- |
| `inspire` | PhD positions from [INSPIRE](https://inspirehep.net/jobs).                                               | `call`  |
| `indico`  | Schools and events from [ICTP](https://indico.ictp.it) and [UNI](https://indico.uni.edu.pe).             | `event` |
| `saifr`   | Schools and workshops from [ICTP-SAIFR](https://www.ictp-saifr.org), the institute of ICTP in São Paulo. | `event` |
| `sbf`     | Admissions and schools that the Brazilian society of physics posts.                                      | `call`  |

- **INSPIRE** ([`kinds/inspire.ts`](../packages/feeds/src/kinds/inspire.ts)).
  Closed positions, thesis prizes and CSC studentships, which are only for
  applicants from China, are left out. The title ends with the institution.
- **ICTP** ([`kinds/indico.ts`](../packages/feeds/src/kinds/indico.ts)). An
  event without a deadline, or with one that has passed, is left out. The
  summary starts with the dates and the place.
- **UNI** (the same kind). Its server has no deadlines, so every event of the
  next year is kept without one. The source URL picks the categories of physics,
  astronomy and mathematics.
- **ICTP-SAIFR** ([`kinds/saifr.ts`](../packages/feeds/src/kinds/saifr.ts)).
  Each event is a WordPress page. The dates and the deadline are read from the
  start of its text. A page without an open deadline is left out.
- **SBF** ([`kinds/sbf.ts`](../packages/feeds/src/kinds/sbf.ts)). Postdocs, jobs
  and the schools of ICTP-SAIFR, which has its own source, are left out. The
  deadline is read from the Portuguese text.

The Instagram accounts and the `gobpe`, `blogspot`, `hyperspace` and `quantiki`
feeds carry calls too, and the model labels them. Their deadline is read from
the whole text, not from the summary. Quantiki states it in a field.

[`deadline.ts`](../packages/feeds/src/deadline.ts) reads a deadline from text in
Portuguese, Spanish or English. It takes the last date that follows a phrase
such as `prazo`, `postular … hasta`, `cierre de convocatoria` or `apply by`. A
date more than a year after the post is ignored. The deadline is `NULL` when the
text states none, for example when it only links to the call.

## Yearly programmes

`kind = 'programs'` gives the yearly programmes abroad, such as the summer
programme of CERN, that announce their dates only on their own page. It
downloads nothing. The programmes are in
[`kinds/programs/list.ts`](../packages/feeds/src/kinds/programs/list.ts), each
with who can apply and the dates of its current call. A programme is given while
it accepts applications, with the label `call`. Its `deadline` is the last
second in the programme's time zone.

The same list makes the [pages in `/programas`](app.md) and their preview
images. They show each programme all year, so do not change its `id`.

- **Add one** only when a physics student in Peru can apply and get funding, and
  its page states the deadline. Take every date from that page, not from a list
  of scholarships.
- **Renew one** by changing its dates and any fact of the description that
  changed. The year of the deadline is part of the `guid`, so the new call is a
  new article.

`renewOn` is the day the next call is likely to be out. From that day the
[weekly check](deployment.md#other-automation) fails until the dates change.

## Parsers

A feed's parser reads each item. The registry is in
[`kinds/feed/parsers/index.ts`](../packages/feeds/src/kinds/feed/parsers/index.ts).
A `NULL` key uses `identity`. An unknown key fails the check, and the log names
it: `unknown parser "<key>"`.

| Parser         | Use it for                                                                                           |
| -------------- | ---------------------------------------------------------------------------------------------------- |
| `identity`     | Standard RSS and Atom feeds.                                                                         |
| `blogspot`     | Blogger feeds. It strips the "Posted by" and "No comments" footers and keeps only the author's name. |
| `gobpe`        | `gob.pe` feeds. It skips collection pages and links to the article.                                  |
| `aps`          | APS Physics. It strips the author line and the "Published" footer from the summary.                  |
| `wordpress`    | WordPress feeds. It strips the "appeared first on" footer from the summary.                          |
| `physicsworld` | Physics World. It skips sponsored posts, quizzes and podcasts.                                       |
| `hyperspace`   | Hyperspace. It keeps the PhD and master's positions, and the meetings with "school" in the title.    |
| `quantiki`     | Quantiki. It keeps the PhD and master's positions, the internships and the schools.                  |

Every kind returns a normalized article (`guid`, `title`, `link`, `description`,
`author`, `image`, `published_at`, and `deadline` when the source states one).

- `identity` strips HTML tags from the summary. A summary longer than 300
  characters is cut there and ends with `…`. The date comes from `pubDate`,
  `published` (or `dc:date`) or `updated`, in Unix seconds. When the item has
  none, the date is `NULL`. It sets no image.
- `gobpe` drops the items without a `pubDate`, because they are collection
  pages. It gives them an empty `guid`, so they are not stored. It uses the
  `guid` as the link when that is a URL, because the feed's `<link>` points to
  the collection.
- An Instagram post's title
  ([`kinds/instagram/title.ts`](../packages/feeds/src/kinds/instagram/title.ts))
  is the first non-empty line of the caption. A line of up to 120 characters is
  the title as is. A longer line is cut in one of two ways:
  - At the last sentence end within the first 120 characters, if at least 40
    characters come before it. A sentence end is `.`, `!`, `?` or `…` followed
    by whitespace. The title keeps that mark and gets no `…`. A full stop after
    one to three letters, such as `Dr.` or `Ing.`, does not count.
  - Otherwise at the last space, with trailing spaces, commas, semicolons,
    colons and dashes removed. The title then ends with `…`. A line with no
    space is cut at 120 characters.

  With no caption, the title is `Publicación de @<account>`. The summary is the
  full caption.

## Polling cadence

The ingest worker runs every 15 minutes (see [architecture](architecture.md)).
[`schedule.ts`](../packages/feeds/src/schedule.ts) decides which sources are due
on each run:

| `kind`      | Cadence          |
| ----------- | ---------------- |
| `feed`      | Every 15 minutes |
| `instagram` | Every hour       |
| the others  | Every 6 hours    |

Instagram rate-limits data-center IPs, and a Worker uses one. So its accounts
are checked less often. Papers and calls change slowly, and OpenAlex has a daily
budget for each key.

`dueSources` divides the scheduled time into 15-minute intervals. A source is
due when that interval number is divisible by the number of intervals in its
period: 1 for a feed, 4 for Instagram and 24 for the others. So accounts are
checked on the hour (UTC), and papers and calls at 00:00, 06:00, 12:00 and 18:00
UTC. `dueSources` keeps no state, so a source that cannot be downloaded or
parsed is checked again when it is next due: 15 minutes later for a feed, on the
next hour for Instagram. A failed write to the database is the exception. The
queue [retries](architecture.md#the-ingest-flow) the whole message at once. The
constants that set the periods are in `schedule.ts`, with the rules they must
follow.

## Filtering

The ingest worker labels each stored article in `articles.label`:

| Label    | Meaning                                                   |
| -------- | --------------------------------------------------------- |
| `paper`  | Comes from a paper search. The model is not asked.        |
| `call`   | A scholarship, grant or contest a reader can apply to.    |
| `event`  | A talk, course or conference a reader can attend.         |
| `policy` | A law, budget or agreement that affects research.         |
| `news`   | Science news.                                             |
| `skip`   | Institutional publicity or off topic. The API leaves out. |

[`classify.ts`](../packages/feeds/src/classify.ts) asks the Workers AI decision
model `clef-flash` for the probability of each label and holds the label
definitions. An article is `skip` when that probability is 0.5 or more. On 214
articles labelled by hand (November and December 2026), that threshold hid 106
of 118 publicity items and none of the 48 worth keeping; the rest were
borderline.

A hidden article stays in the database. An article with no label is shown, and
the next check of its source tries it again. Older articles get their labels 20
per source per check. `bun run ingest` does not classify.

On 100 articles labelled by hand (December 2026), 20 of the 23 labelled `call`
were open calls, and no open call was missed.

The app tags a `call` as "Convocatoria", an `event` as "Evento" and a `policy`
as "Normativa" in place of the source's category
([`use-feed-filters.ts`](../app/composables/use-feed-filters.ts)).

## Failures

A failed check deletes no articles and does not count as a successful check. The
check fails when the download, the parsing or the write to the database fails.
[`ingest.ts`](../packages/feeds/src/ingest.ts) logs `check failed` with the
reason, stores the reason in `sources.last_error` and leaves `last_fetched_at`
at the last successful check.

The reasons are Spanish messages for the reader, thrown as `SourceError`
([`errors.ts`](../packages/feeds/src/errors.ts)). Any other error stores
`No se pudo revisar la fuente por un error inesperado.`. The code throws a
`SourceError` in these cases:

- Feed: an HTTP response that is not 2xx
  ([`kinds/feed/fetch.ts`](../packages/feeds/src/kinds/feed/fetch.ts)), or a
  page that is not an RSS or Atom feed.
- Instagram, before the request
  ([`kinds/instagram/fetch.ts`](../packages/feeds/src/kinds/instagram/fetch.ts)):
  the source URL is not an account URL.
- Instagram, in the request
  ([`kinds/instagram/graphql.ts`](../packages/feeds/src/kinds/instagram/graphql.ts)):
  no connection, a redirect to the login page (302), a rate limit (429), another
  HTTP rejection, an empty response, a response that is not JSON, a request that
  asks for login, a rate-limit error in the body, a rejected query (see
  `docId`), an account that does not exist, or a response in an unexpected
  format.
- Instagram, in the posts: the account returns no posts of its own, a post has
  no code or no image, or a post code is not a valid shortcode.

The `/sources` page ([`app/pages/sources.vue`](../app/pages/sources.vue)) lists
the enabled sources with their category, their article count and the last
successful check (`Todavía no` if there has been none). When `last_error` has a
value, the page shows `No se pudo revisar:` and the reason under the name. The
footnote repeats the cadence, built in
[`app/utils/cadence.ts`](../app/utils/cadence.ts) from the constants in
`schedule.ts`. The next successful check clears `last_error`.
