import type { DatabaseSync } from "node:sqlite";

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { d1, migrate } from "./db";

type Handler = (event: unknown) => Promise<{ articles: { title: string }[] }>;

const DAY = 86_400;
const now = Math.floor(Date.now() / 1000);

let articles: Handler;
let closingSoon: Handler;
let db: DatabaseSync;

// Nitro provides these as globals to every route file.
beforeAll(async () => {
  vi.stubGlobal("defineEventHandler", (fn: Handler) => fn);
  vi.stubGlobal("getQuery", (event: { path: string }) =>
    Object.fromEntries(new URL(event.path, "http://localhost").searchParams),
  );
  articles = (await import("../server/api/articles.get")).default as unknown as Handler;
  closingSoon = (await import("../server/api/closing-soon.get")).default as unknown as Handler;
});

afterAll(() => {
  vi.unstubAllGlobals();
});

beforeEach(() => {
  db = migrate();
});

interface Row {
  label?: string | null;
  published_at?: number;
  deadline?: number | null;
}

function add(source: string, title: string, row: Row = {}) {
  const { label = null, published_at: publishedAt = now, deadline = null } = row;
  db.prepare(
    `INSERT INTO articles (source_id, guid, title, link, label, published_at, deadline)
     VALUES ((SELECT id FROM sources WHERE name = ?), ?, ?, 'https://example.org', ?, ?, ?)`,
  ).run(source, title, title, label, publishedAt, deadline);
}

async function titles(handler: Handler, path = "/") {
  const result = await handler({ path, context: { cloudflare: { env: { DB: d1(db) } } } });
  return result.articles.map(({ title }) => title);
}

describe("GET /api/articles?view=calls", () => {
  it("lists open calls by deadline, after the recent ones that give none", async () => {
    add("INSPIRE", "february", { label: "call", deadline: now + 40 * DAY });
    add("ICTP", "january", { label: "event", deadline: now + 10 * DAY });
    add("INSPIRE", "expired", { label: "call", deadline: now - DAY });
    add("PRONABEC", "undated", { label: "call", published_at: now - 5 * DAY });
    add("PRONABEC", "undated and old", { label: "call", published_at: now - 31 * DAY });
    add("PRONABEC", "news", { label: "news" });
    add("PRONABEC", "news with a date", { label: "news", deadline: now + 20 * DAY });

    expect(await titles(articles, "/?view=calls")).toEqual(["undated", "january", "february"]);
  });

  it("searches only among the open calls", async () => {
    add("INSPIRE", "cosmology open", { label: "call", deadline: now + DAY });
    add("INSPIRE", "cosmology closed", { label: "call", deadline: now - DAY });
    add("INSPIRE", "optics open", { label: "call", deadline: now + DAY });

    expect(await titles(articles, "/?view=calls&q=cosmology")).toEqual(["cosmology open"]);
  });
});

describe("GET /api/articles?view=front", () => {
  // Both ends of 10 December in Lima, which is five hours behind UTC.
  const morning = Date.parse("2026-12-10T00:10:00-05:00") / 1000;
  const night = Date.parse("2026-12-10T23:50:00-05:00") / 1000;
  const nextDay = Date.parse("2026-12-11T00:10:00-05:00") / 1000;

  it("keeps the newest article of each foreign outlet and day in Lima", async () => {
    add("Physics World", "morning", { label: "news", published_at: morning });
    add("Physics World", "night", { label: "news", published_at: night });
    add("Physics World", "next day", { label: "news", published_at: nextDay });
    add("APS Physics", "other outlet", { label: "news", published_at: morning });

    expect(await titles(articles, "/?view=front")).toEqual(["next day", "night", "other outlet"]);
  });

  it("keeps one of two articles published in the same second", async () => {
    add("Physics World", "first", { published_at: night });
    add("Physics World", "second", { published_at: night });

    expect(await titles(articles, "/?view=front")).toEqual(["second"]);
  });

  it("does not let a hidden article take the place of a visible one", async () => {
    add("Physics World", "visible", { label: "news", published_at: morning });
    add("Physics World", "hidden", { label: "skip", published_at: night });

    expect(await titles(articles, "/?view=front")).toEqual(["visible"]);
  });

  it("shows every Spanish article and every paper", async () => {
    add("PRONABEC", "a", { published_at: morning });
    add("PRONABEC", "b", { published_at: morning + 1 });
    add("Física desde Perú", "c", { label: "paper", published_at: morning + 2 });
    add("Física desde Perú", "d", { label: "paper", published_at: morning + 3 });

    expect(await titles(articles, "/?view=front")).toEqual(["d", "c", "b", "a"]);
  });
});

it("lists every article without a view", async () => {
  add("Physics World", "a", { label: "news" });
  add("Physics World", "b", { label: "news" });

  expect(await titles(articles)).toEqual(["b", "a"]);
});

describe("GET /api/closing-soon", () => {
  it("gives the next deadlines, two for each source, and leaves time to apply", async () => {
    add("INSPIRE", "tomorrow", { label: "call", deadline: now + DAY });
    add("INSPIRE", "first", { label: "call", deadline: now + 4 * DAY });
    add("INSPIRE", "second", { label: "call", deadline: now + 5 * DAY });
    add("INSPIRE", "third", { label: "call", deadline: now + 6 * DAY });
    add("ICTP", "school", { label: "event", deadline: now + 20 * DAY });
    add("PRONABEC", "undated", { label: "call" });
    add("PRONABEC", "news", { label: "news", deadline: now + 4 * DAY });

    expect(await titles(closingSoon)).toEqual(["first", "second", "school"]);
  });
});
