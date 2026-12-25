# Web app

The interface is a Nuxt app in [`app/`](../app). Its text is in Spanish. It
reads the [API](api.md) and has no write route.

| Route            | Shows                                                                      |
| ---------------- | -------------------------------------------------------------------------- |
| `/`              | The articles, with category, source and text filters.                      |
| `/convocatorias` | What is open to applications, by closing date.                             |
| `/programas`     | The [yearly programmes](sources.md#yearly-programmes), open or not.        |
| `/programas/:id` | One programme: its dates, who can apply and its official page.             |
| `/guardados`     | The articles saved in this browser.                                        |
| `/sources`       | Each source's last check and failure. See [failures](sources.md#failures). |
| `/about`         | What the site is, how it works and how to suggest a source.                |

Any other address shows [`error.vue`](../app/error.vue) with a 404.

## Articles and filters

[`article-feed.vue`](../app/components/article-feed.vue) requests 20 articles at
a time. It requests the next page when the end of the list scrolls into view.

Filters live in the URL, so a filtered view can be shared
([`use-feed-filters.ts`](../app/composables/use-feed-filters.ts)):

| Parameter   | Meaning                                                  |
| ----------- | -------------------------------------------------------- |
| `categoria` | Comma-separated categories.                              |
| `fuente`    | Comma-separated source ids.                              |
| `q`         | Search text. It updates 300 ms after the last keystroke. |

The API has no category filter. The app turns the selected categories and
sources into the sources that match both, and sends their ids as `source_id`. A
selection that matches no source sends no request.

With no filter, `/` is the front page. It asks for
[`view=front`](api.md#get-apiarticles), so foreign outlets do not fill it, and
starts with the calls that close soon. A filter or a search covers every
article.

`/convocatorias` asks for `view=calls` and takes the same filters. It groups the
calls by when they close, and a row shows the closing date in place of the
publication date.

On the other pages, articles are grouped under day headings (`Hoy`, `Ayer`,
`Esta semana`, then one heading per month). Days and times use the
`America/Lima` time zone, and the week starts on Monday
([`dates.ts`](../app/utils/dates.ts)). An article with no valid date goes under
`Sin fecha`.

## Search engines and link previews

Each page gives its title, description and address to
[`usePageMeta`](../app/composables/use-page-meta.ts). It writes the canonical
link and the tags that social networks read for a preview. The site's address is
only in [`shared/site.ts`](../shared/site.ts).

Search engines get the pages with text of their own and one view for each
category ([`feed-page.ts`](../app/utils/feed-page.ts)). These views ask to stay
out (`noindex`):

- A source's view, because it only repeats what that source publishes.
- Searches and combined filters, because they have no end.
- `/guardados`, because it is empty without a reader's browser.

[`/sitemap.xml`](../server/routes/sitemap.xml.get.ts) lists the fixed pages and
each programme.

[`scripts/social-images.ts`](../scripts/social-images.ts) draws the preview
images into `public/og` before each build. Git ignores that folder; for a local
preview, run `bun run social-images`. A programme's image has its closing date
in the file name, because social networks keep an image by its address.

## Keyboard shortcuts

[`shortcuts-dialog.vue`](../app/components/shortcuts-dialog.vue) lists them for
the reader; `?` opens it.

| Key      | Action                                     |
| -------- | ------------------------------------------ |
| `j`, `↓` | Select the next article.                   |
| `k`, `↑` | Select the previous article.               |
| `Enter`  | Open the original of the selected article. |
| `s`      | Save or unsave the selected article.       |
| `/`      | Focus the search field.                    |
| `Esc`    | Clear the selection, then the search text. |

A shortcut does nothing while the reader types in a field, holds `Ctrl`, `Meta`
or `Alt`, or has a dialog or the menu drawer open
([`keys.ts`](../app/utils/keys.ts)).

## What the browser stores

The app writes three `localStorage` keys. Nothing is sent to the server.

| Key                 | Holds                                                        |
| ------------------- | ------------------------------------------------------------ |
| `nr:saved-articles` | The saved articles, whole, so `/guardados` needs no request. |
| `nr:detail-width`   | The width of the article panel, between 320 and 720 pixels.  |
| `nuxt-color-mode`   | The theme choice, kept by `@nuxtjs/color-mode`.              |

Saved articles stay in one browser and do not follow the reader to another
device. On load, the app drops entries that a row cannot render
([`use-saved-articles.ts`](../app/composables/use-saved-articles.ts)).
