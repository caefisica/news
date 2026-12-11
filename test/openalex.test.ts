import { afterEach, describe, expect, it, vi } from "vitest";

import { parseItem } from "../packages/feeds/src/index";
import { fetchOpenAlex } from "../packages/feeds/src/openalex/fetch";

const author = (name: string, country: string) => ({
  author: { display_name: name },
  countries: [country],
});

function respond(response: Response) {
  const request = vi.fn(async (_url: URL, _init: RequestInit) => response);
  vi.stubGlobal("fetch", request);
  return request;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("OpenAlex source", () => {
  it("asks for the last 60 days and turns a work into an article", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-11T12:00:00Z") });
    const request = respond(
      Response.json({
        results: [
          {
            id: "https://openalex.org/W1",
            doi: "https://doi.org/10.1/x",
            display_name: "Spin waves in <i>FeGa</i> nanorings",
            publication_date: "2026-12-04",
            authorships: [author("A. Smith", "US"), author("B. Quispe", "PE")],
            abstract_inverted_index: { waves: [1], Spin: [0], travel: [2] },
          },
        ],
      }),
    );

    const items = await fetchOpenAlex("https://api.openalex.org/works?filter=type:article");

    expect(request.mock.calls[0]?.[0].searchParams.get("filter")).toBe(
      "type:article,from_publication_date:2026-10-12,to_publication_date:2026-12-11",
    );
    expect(items.map((item) => parseItem(item, "identity"))).toEqual([
      {
        guid: "https://openalex.org/W1",
        title: "Spin waves in FeGa nanorings",
        link: "https://doi.org/10.1/x",
        description: "Spin waves travel",
        author: "B. Quispe et al.",
        image: null,
        published_at: Date.parse("2026-12-04T12:00:00Z") / 1000,
      },
    ]);
  });

  it("sends the API key in a header and not in the URL", async () => {
    const request = respond(Response.json({ results: [] }));

    await fetchOpenAlex("https://api.openalex.org/works?filter=a", "k3y");

    const [url, init] = request.mock.calls[0]!;
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer k3y");
    expect(url.href).not.toContain("k3y");
  });

  it.each([
    [new Response("", { status: 429 }), "código 429"],
    [new Response("<html>"), "formato inesperado"],
  ])("fails with the reason for the reader", async (response, reason) => {
    respond(response);

    await expect(fetchOpenAlex("https://api.openalex.org/works?filter=a")).rejects.toThrow(reason);
  });
});
