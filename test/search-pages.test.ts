import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { feedPage } from "~/utils/feed-page";
import { programDates } from "~/utils/program-dates";

import { programs } from "../packages/feeds/src/kinds/programs/list";

type Handler = (event: unknown) => unknown;

// Nitro provides these as globals to every route file.
const sendRedirect = vi.fn();

beforeAll(() => {
  vi.stubGlobal("defineEventHandler", (handler: Handler) => handler);
  vi.stubGlobal("setResponseHeader", vi.fn());
  vi.stubGlobal("getRequestURL", (event: { url: string }) => new URL(event.url));
  vi.stubGlobal("sendRedirect", sendRedirect);
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe("feedPage", () => {
  it("gives search engines the front page and each category", () => {
    expect(feedPage({}, "Todo").path).toBe("/");
    expect(feedPage({ categoria: "becas" }, "Becas").path).toBe("/?categoria=becas");
  });

  it.each([
    ["a source", { fuente: "3" }],
    ["a search", { q: "láser" }],
    ["a category with a search", { categoria: "becas", q: "láser" }],
    ["a category with a source", { categoria: "becas", fuente: "3" }],
    ["two categories", { categoria: "becas,ciencia" }],
    ["an unknown category", { categoria: "otra" }],
  ])("keeps %s out", (_name, query) => {
    expect(feedPage(query, "Vista").path).toBeNull();
  });
});

describe("programDates", () => {
  const program = {
    ...programs[0]!,
    opensOn: "2026-11-15",
    deadline: "2027-01-21T23:59:59-05:00",
    renewOn: "2027-11-01",
  };

  it.each([
    ["2026-11-01", "Abre el 15 de noviembre de 2026. Cierra el 21 de enero de 2027."],
    ["2026-12-25", "Cierra el 21 de enero de 2027."],
    [
      "2027-02-01",
      "Cerró el 21 de enero de 2027. Las próximas fechas suelen salir en noviembre de 2027.",
    ],
  ])("on %s", (day, text) => {
    expect(programDates(program, new Date(`${day}T15:00:00Z`))).toBe(text);
  });
});

describe("sitemap", () => {
  it("lists every programme by its full address", async () => {
    const { default: handler } = await import("../server/routes/sitemap.xml.get");
    const xml = String((handler as unknown as Handler)({}));

    for (const { id } of programs) {
      expect(xml).toMatch(new RegExp(`<loc>https://[^<]+/programas/${id}</loc>`));
    }
  });
});

// The redirects a visit to `url` gets when the site's address is `siteUrl`.
async function visit(siteUrl: string, url: string) {
  vi.resetModules();
  vi.doMock("#shared/site", () => ({ SITE_URL: siteUrl }));
  sendRedirect.mockClear();

  const { default: handler } = await import("../server/middleware/canonical-host");
  await (handler as unknown as Handler)({ url });
  return sendRedirect.mock.calls.map(([, target, status]) => [target, status]);
}

describe("the workers.dev address", () => {
  const page = "https://news.caefisica.workers.dev/?categoria=becas";

  it("answers while it is the site's own address", async () => {
    expect(await visit("https://news.caefisica.workers.dev", page)).toEqual([]);
  });

  it("sends readers to the same page of a new domain, once", async () => {
    expect(await visit("https://example.org", page)).toEqual([
      ["https://example.org/?categoria=becas", 301],
    ]);
    expect(await visit("https://example.org", "https://example.org/?categoria=becas")).toEqual([]);
  });
});
