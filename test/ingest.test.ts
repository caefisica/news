import { createServer } from "node:http";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { DatabaseSync } from "node:sqlite";

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { Source } from "../packages/feeds/src/index";
import ingest from "../workers/ingest/src/index";
import { d1, migrate, r2 } from "./db";

const feed = (title: string) => `<?xml version="1.0"?>
<rss version="2.0"><channel><title>Feed</title>
  <item><title>${title}</title><link>https://example.org/${title}</link>
    <pubDate>Thu, 01 Oct 2026 13:05:59 +0000</pubDate></item>
</channel></rss>`;

const routes: Record<string, string> = {
  "/a": feed("a"),
  "/b": feed("b"),
};
let server: Server;
let base: string;

beforeAll(async () => {
  server = createServer((req, res) => {
    const body = routes[req.url ?? ""];
    res.writeHead(body ? 200 : 404, { "content-type": "application/rss+xml" });
    res.end(body ?? "");
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function addSource(db: DatabaseSync, name: string, path: string) {
  db.prepare("INSERT INTO sources (name, url, parser) VALUES (?, ?, 'identity')").run(
    name,
    `${base}${path}`,
  );
  return db
    .prepare("SELECT id, name, url, kind, parser, category FROM sources WHERE name = ?")
    .get(name) as unknown as Source;
}

async function deliver(db: DatabaseSync, sources: Source[]) {
  const calls: string[] = [];
  const messages = sources.map((source) => ({
    body: source,
    ack: () => calls.push(`ack ${source.name}`),
    retry: () => calls.push(`retry ${source.name}`),
  }));
  await ingest.queue({ messages } as unknown as MessageBatch<Source>, {
    DB: d1(db),
    IMAGES: r2().bucket,
    AI: {
      run: () =>
        Promise.resolve({
          answers: { label: { probabilities: { skip: 0, call: 0, policy: 0, news: 1 } } },
        }),
    },
  });
  return calls;
}

const stored = (db: DatabaseSync, name: string) =>
  db
    .prepare("SELECT title FROM articles WHERE source_id = (SELECT id FROM sources WHERE name = ?)")
    .all(name);

describe("queue handler", () => {
  it("stores the articles of each source and acks its message", async () => {
    const db = migrate();
    const sources = [addSource(db, "A", "/a"), addSource(db, "B", "/b")];

    expect(await deliver(db, sources)).toEqual(["ack A", "ack B"]);

    expect(stored(db, "A")).toEqual([{ title: "a" }]);
    expect(stored(db, "B")).toEqual([{ title: "b" }]);
    expect(db.prepare("SELECT DISTINCT label FROM articles").all()).toEqual([{ label: "news" }]);
  });

  it("records a source that fails to fetch and still stores the others", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = migrate();
    const sources = [addSource(db, "Roto", "/missing"), addSource(db, "B", "/b")];

    expect(await deliver(db, sources)).toEqual(["ack Roto", "ack B"]);

    expect(stored(db, "B")).toEqual([{ title: "b" }]);
    expect(db.prepare("SELECT last_error FROM sources WHERE name = 'Roto'").get()).toEqual({
      last_error: "La fuente respondió con el código 404.",
    });
  });

  it("retries only the source that cannot be saved", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = migrate();
    const sources = [addSource(db, "A", "/a"), addSource(db, "B", "/b")];
    db.exec(
      `CREATE TRIGGER full BEFORE INSERT ON articles WHEN NEW.source_id = ${sources[0]!.id}
       BEGIN SELECT RAISE(ABORT, 'full'); END`,
    );

    expect(await deliver(db, sources)).toEqual(["retry A", "ack B"]);

    expect(stored(db, "B")).toEqual([{ title: "b" }]);
    expect(db.prepare("SELECT last_error FROM sources WHERE name = 'A'").get()).toEqual({
      last_error: "No se pudo revisar la fuente por un error inesperado.",
    });
  });
});

describe("scheduled handler", () => {
  it("queues one message for each due source", async () => {
    const db = migrate();
    db.exec("DELETE FROM sources");
    const sources = [addSource(db, "A", "/a"), addSource(db, "B", "/b")];
    const sent: unknown[] = [];
    const env = {
      DB: d1(db),
      FEED_QUEUE: {
        sendBatch: (messages: unknown[]) => Promise.resolve(void sent.push(...messages)),
      } as unknown as Queue<Source>,
    };

    await ingest.scheduled({ scheduledTime: 0 } as ScheduledController, env);

    expect(sent).toEqual(sources.map((source) => ({ body: source })));
  });
});
