import { describe, expect, it, vi } from "vitest";

import { classifyNew } from "../packages/feeds/src/classify";
import type { DecisionModel } from "../packages/feeds/src/classify";
import type { Source } from "../packages/feeds/src/index";
import { d1, migrate } from "./db";

// Answers with the probabilities named by the article's title, as Workers AI does.
const answers: Record<string, object> = {
  ceremonia: { skip: 0.5, call: 0.2, event: 0, policy: 0.1, news: 0.2 },
  beca: { skip: 0.49, call: 0.2, event: 0.2, policy: 0.05, news: 0.06 },
  charla: { skip: 0.1, call: 0.2, event: 0.5, policy: 0.1, news: 0.1 },
  ley: { skip: 0.1, call: 0.1, event: 0, policy: 0.7, news: 0.1 },
  hallazgo: { skip: 0.1, call: 0.1, event: 0, policy: 0.1, news: 0.7 },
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

function setup() {
  const db = migrate();
  const source = db
    .prepare(
      "INSERT INTO sources (name, url) VALUES ('Prueba', 'https://example.org/f') RETURNING *",
    )
    .get() as unknown as Source;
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

describe("classifyNew", () => {
  it("hides from a skip probability of one half, breaks a tie toward a call, and leaves a failed item unlabelled", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, source, labels } = setup();

    await classifyNew(source, d1(db), model);

    expect(labels()).toEqual({
      ceremonia: "skip",
      beca: "call",
      charla: "event",
      ley: "policy",
      hallazgo: "news",
      caído: null,
    });
    expect(error).toHaveBeenCalledWith(expect.stringContaining("1 of 6 not classified"));
    error.mockRestore();
  });
});
