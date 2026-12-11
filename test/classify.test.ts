import { describe, expect, it, vi } from "vitest";

import { classifySource } from "../packages/feeds/src/index";
import type { DecisionModel, Source } from "../packages/feeds/src/index";
import { d1, migrate } from "./db";

// Answers with the probabilities named by the article's title, as Workers AI does.
const answers: Record<string, object> = {
  ceremonia: { skip: 0.5, call: 0.2, policy: 0.1, news: 0.2 },
  beca: { skip: 0.49, call: 0.4, policy: 0.05, news: 0.06 },
  ley: { skip: 0.1, call: 0.1, policy: 0.7, news: 0.1 },
  hallazgo: { skip: 0.1, call: 0.1, policy: 0.1, news: 0.7 },
};

const model: DecisionModel = {
  run: (_name, input) => {
    const { title } = (input as { state: { title: string } }).state;
    const probabilities = answers[title];
    return probabilities
      ? Promise.resolve({ answers: { label: { probabilities } } })
      : Promise.reject(new Error("model unavailable"));
  },
};

function setup(kind: Source["kind"]) {
  const db = migrate();
  const source = db
    .prepare(
      "INSERT INTO sources (name, url, kind) VALUES ('Prueba', 'https://example.org/f', ?) RETURNING *",
    )
    .get(kind) as unknown as Source;
  const insert = db.prepare(
    "INSERT INTO articles (source_id, guid, title, link) VALUES (?, ?, ?, 'https://example.org')",
  );
  for (const title of [...Object.keys(answers), "caído"]) {
    insert.run(source.id, title, title);
  }
  const labels = () =>
    Object.fromEntries(
      db
        .prepare("SELECT title, label FROM articles WHERE source_id = ?")
        .all(source.id)
        .map((row) => [row.title, row.label]),
    );
  return { db, source, labels };
}

describe("classifySource", () => {
  it("hides from a skip probability of one half, and leaves a failed item unlabelled", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, source, labels } = setup("feed");

    await classifySource(source, d1(db), model);

    expect(labels()).toEqual({
      ceremonia: "skip",
      beca: "call",
      ley: "policy",
      hallazgo: "news",
      caído: null,
    });
    expect(error).toHaveBeenCalledWith(expect.stringContaining("1 of 5 not classified"));
    error.mockRestore();
  });

  it("labels a paper search without asking the model", async () => {
    const { db, source, labels } = setup("openalex");
    const run = vi.fn();

    await classifySource(source, d1(db), { run });

    expect(new Set(Object.values(labels()))).toEqual(new Set(["paper"]));
    expect(run).not.toHaveBeenCalled();
  });
});
