import type { DatabaseSync } from "node:sqlite";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ingestSource } from "../packages/feeds/src/index";
import { openPrograms, programsToRenew } from "../packages/feeds/src/kinds/programs/index";
import { programs } from "../packages/feeds/src/kinds/programs/list";
import { d1, migrate, r2 } from "./db";

const lastSecond = (day: string) => Date.parse(`${day}T23:59:59-05:00`) / 1000;

// Checks a source the migrations add, which answers with `body`: XML as text,
// anything else as JSON.
async function check(db: DatabaseSync, name: string, body: unknown) {
  const request = vi.fn(async (_url: URL) =>
    typeof body === "string" ? new Response(body) : Response.json(body),
  );
  vi.stubGlobal("fetch", request);

  const { id } = db.prepare("SELECT id FROM sources WHERE name = ?").get(name) as { id: number };
  await ingestSource(id, { DB: d1(db), IMAGES: r2().bucket });
  return request.mock.calls[0]![0];
}

function stored(db: DatabaseSync, columns: string) {
  return db.prepare(`SELECT ${columns} FROM articles ORDER BY id`).all();
}

let db: DatabaseSync;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-25T12:00:00Z") });
  vi.spyOn(console, "log").mockImplementation(() => {});
  db = migrate();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const job = (id: string, position: string, metadata = {}) => ({
  id,
  created: "2026-12-23T17:19:48+00:00",
  metadata: {
    position,
    status: "open",
    deadline_date: "2027-02-15",
    institutions: [{ value: "Uppsala U. (main)" }],
    description: "<div>Three positions.</div><div>Apply online.</div>",
    ...metadata,
  },
});

const event = (id: string, deadline: string | null) => ({
  id,
  title: "Spring School on Superstring Theory | (smr 4345)",
  url: `//indico.ictp.it/event/${id}/`,
  location: "ICTP",
  description: "<p>The call is open.</p>",
  startDate: { date: "2027-04-05", time: "08:00:00" },
  endDate: { date: "2027-04-09", time: "22:00:00" },
  deadlineDate: deadline && { date: deadline, time: "00:00:00" },
  creationDate: { date: "2026-10-01", time: "09:00:00.000000" },
  modificationDate: { date: "2026-11-20", time: "11:18:49.957547" },
});

// An event page of ICTP-SAIFR.
const page = (id: number, text: string) => ({
  id,
  date_gmt: "2026-11-10T12:00:00",
  title: { rendered: "School &#8211; Neutrino Physics" },
  link: `https://www.ictp-saifr.org/${id}/`,
  content: { rendered: text },
});

// A feed with one post, whose deadline comes after the part the summary keeps.
const item = (text: string) => `<rss version="2.0"><channel><item>
  <title>Becas</title>
  <link>https://example.org/becas</link>
  <guid>https://example.org/becas</guid>
  <pubDate>Mon, 21 Dec 2026 09:00:00 -0500</pubDate>
  <description><![CDATA[<p>${"Requisitos de la beca. ".repeat(20)}${text}</p>]]></description>
</item></channel></rss>`;

const announcement = (title: string, tags: string[], text = "") => `<item>
  <title>${title}</title>
  <link>https://example.org/${encodeURIComponent(title)}</link>
  <pubDate>Mon, 07 Dec 2026 09:00:00 +0000</pubDate>
  ${tags.map((tag) => `<category>${tag}</category>`).join("")}
  <description>Cut short… Read More »</description>
  <content:encoded><![CDATA[<p>${text}</p>]]></content:encoded>
</item>`;

// A Quantiki item gives its fields and then its body, as HTML.
const field = (label: string, value: string) =>
  `<div class="field field-name-x"><div>${label}:&nbsp;</div><div>${value}</div></div>`;

const quantikiPost = (path: string, title: string, fields: string) => `<item>
  <title>${title}</title>
  <link>https://www.quantiki.org/${path}/${encodeURIComponent(title)}</link>
  <pubDate>Wed, 23 Dec 2026 07:35:14 +0000</pubDate>
  <dc:creator>someone</dc:creator>
  <description><![CDATA[${fields}<div class="field field-name-body"><p>Funded for four years. Apply by 1 May 2027.</p></div>]]></description>
</item>`;

const position = (title: string, type: string) =>
  quantikiPost(
    "position",
    title,
    field("Application deadline", "Friday, January 8, 2027") + field("Job type", type),
  );

const feed = (...items: string[]) =>
  `<rss version="2.0"><channel>${items.join("")}</channel></rss>`;

describe("INSPIRE", () => {
  it("stores an open position as a call with its place and deadline", async () => {
    const url = await check(db, "INSPIRE", { hits: { hits: [job("1", "PhD in Theory")] } });

    expect(url.searchParams.get("rank")).toBe("PHD");
    expect(stored(db, "title, link, description, author, label, deadline")).toEqual([
      {
        title: "PhD in Theory · Uppsala U.",
        link: "https://inspirehep.net/jobs/1",
        description: "Three positions. Apply online.",
        author: "Uppsala U.",
        label: "call",
        deadline: lastSecond("2027-02-15"),
      },
    ]);
  });

  it("leaves out closed positions, prizes and studentships only for China", async () => {
    await check(db, "INSPIRE", {
      hits: {
        hits: [
          job("1", "Closed PhD", { status: "closed" }),
          job("2", "Annual Thesis Prize 2026"),
          job("3", "QMUL–CSC PhD Studentship"),
          job("4", "PhD in Cosmology"),
        ],
      },
    });

    expect(stored(db, "guid")).toEqual([{ guid: "4" }]);
  });

  it("follows a deadline that the source moves", async () => {
    await check(db, "INSPIRE", { hits: { hits: [job("1", "PhD")] } });
    await check(db, "INSPIRE", {
      hits: { hits: [job("1", "PhD", { deadline_date: "2027-03-01" })] },
    });

    expect(stored(db, "deadline")).toEqual([{ deadline: lastSecond("2027-03-01") }]);
  });
});

describe("ICTP", () => {
  it("stores an event with its dates, place and deadline", async () => {
    await check(db, "ICTP", { results: [event("11419", "2027-02-15")] });

    expect(stored(db, "title, link, description, label, published_at, deadline")).toEqual([
      {
        title: "Spring School on Superstring Theory",
        link: "https://indico.ictp.it/event/11419/",
        description: expect.stringMatching(
          /^5.9 de abril de 2027, ICTP, Trieste\. The call is open\.$/u,
        ),
        label: "event",
        published_at: Date.parse("2026-11-20T11:18:49Z") / 1000,
        deadline: lastSecond("2027-02-15"),
      },
    ]);
  });

  it("keeps an event until the end of its last day, and none without a deadline", async () => {
    await check(db, "ICTP", {
      results: [event("1", "2026-12-24"), event("2", "2026-12-25"), event("3", null)],
    });

    expect(stored(db, "guid")).toEqual([{ guid: "2" }]);
  });
});

describe("UNI", () => {
  it("stores an event of a server without deadlines, dated by its creation", async () => {
    const school = {
      ...event("183", null),
      url: "https://indico.uni.edu.pe/event/183/",
      location: "",
      deadlineDate: undefined,
      modificationDate: undefined,
    };
    await check(db, "UNI Eventos", { results: [school] });

    expect(stored(db, "link, description, label, published_at, deadline")).toEqual([
      {
        link: "https://indico.uni.edu.pe/event/183/",
        description: expect.stringMatching(/^5.9 de abril de 2027\. The call is open\.$/u),
        label: "event",
        published_at: Date.parse("2026-10-01T09:00:00Z") / 1000,
        deadline: null,
      },
    ]);
  });
});

describe("ICTP-SAIFR", () => {
  it("stores an event with its dates, summary and deadline", async () => {
    await check(db, "ICTP-SAIFR", [
      page(
        1,
        `<p>&nbsp;</p><p>July 26 &#8211; August 6, 2027</p><p>ICTP-SAIFR, São Paulo, Brazil</p>
        <h3>Home</h3><p>The study of neutrinos.</p><p>Organizers:</p><p>A. Person</p>
        <p>Click HERE for online application</p><p>Application deadline: February 2, 2027</p>`,
      ),
    ]);

    expect(stored(db, "title, link, description, label, deadline")).toEqual([
      {
        title: "School – Neutrino Physics",
        link: "https://www.ictp-saifr.org/1/",
        description: expect.stringMatching(
          /^26 de julio.+6 de agosto de 2027, São Paulo\. The study of neutrinos\.$/u,
        ),
        label: "event",
        deadline: lastSecond("2027-02-02"),
      },
    ]);
  });

  it("leaves out a page without an open deadline", async () => {
    await check(db, "ICTP-SAIFR", [
      page(1, "<p>March 15 – 26, 2027</p><p>Deadline: December 3, 2026</p>"),
      page(2, "<p>July 26 – 30, 2027</p><p>Deadline:</p><p>Lecturers</p>"),
      page(3, "<p>April 5 – 9, 2027</p><p>Deadline: February 4, 2027</p>"),
    ]);

    expect(stored(db, "guid")).toEqual([{ guid: "3" }]);
  });
});

describe("SBF", () => {
  const ADMISSIONS = 456;
  const OPENINGS = 458;

  const post = (title: string, text: string, details = {}) => ({
    date_gmt: "2026-12-17T12:00:00",
    title: { rendered: title },
    link: "https://www.sbfisica.org.br/post",
    categories: [ADMISSIONS],
    content: { rendered: `<p>${text}</p>` },
    ...details,
  });

  it.each([
    [
      "As inscrições estão abertas até o dia 31 de janeiro de 2027. Aulas em 1 de março de 2027.",
      "2027-01-31",
    ],
    ["Inscrições de 7 DE DEZEMBRO DE 2026 a 15 DE JANEIRO DE 2027", "2027-01-15"],
    ["O prazo para candidatura é 1º de janeiro de 2027.", "2027-01-01"],
    ["As inscrições vão até o dia 22/12.", "2026-12-22"],
    ["As inscrições vão até 7/1.", "2027-01-07"],
    [
      "Inscrições: de 02/12/2026 a 21/12/2026 com prioridade. Data final para inscrições dia 25/01/2027.",
      "2027-01-25",
    ],
  ])("reads the deadline of «%s»", async (text, day) => {
    await check(db, "SBF Brasil", [post("Mestrado em Física", text)]);

    expect(stored(db, "label, deadline")).toEqual([{ label: "call", deadline: lastSecond(day) }]);
  });

  it("does not take an academic term for a deadline", async () => {
    await check(db, "SBF Brasil", [
      post("Doutorado", "Estão abertas as inscrições para o Processo Seletivo 2027/1."),
      post("Mestrado", "Inscrições para a turma de 1/2027."),
    ]);

    expect(stored(db, "deadline")).toEqual([{ deadline: null }, { deadline: null }]);
  });

  it("keeps admissions and student calls, and leaves out postdocs and other openings", async () => {
    await check(db, "SBF Brasil", [
      post("Processo seletivo PPGFIS", ""),
      post("Escola de Verão", "", { categories: [OPENINGS] }),
      post("Bolsa de pós-doutorado", ""),
      post("Concurso para professor", "", { categories: [OPENINGS] }),
      post("ICTP-SAIFR promove escola sobre neutrinos", ""),
    ]);

    expect(stored(db, "title")).toEqual([
      { title: "Processo seletivo PPGFIS" },
      { title: "Escola de Verão" },
    ]);
  });

  it("stores a call posted twice once, with the deadline of the newest post", async () => {
    await check(db, "SBF Brasil", [
      post("Escola de Verão", "Inscrições até 25/01/2027."),
      post("Escola de Verão", "Inscrições até 10/01/2027.", { date_gmt: "2026-12-03T12:00:00" }),
    ]);

    expect(stored(db, "deadline")).toEqual([{ deadline: lastSecond("2027-01-25") }]);
  });
});

describe("Spanish calls", () => {
  it.each([
    ["Pueden postular sin límite de edad hasta el 15 de enero de 2027.", "2027-01-15"],
    ["Los interesados pueden postular en www.gob.pe hasta el martes 5 de enero.", "2027-01-05"],
    [
      "Las postulaciones cierran el 9 de enero. Las postulaciones cierran el 2 de enero.",
      "2027-01-09",
    ],
    [
      "El plazo se iniciará el 30 de octubre 2026 y finalizará el 31 de marzo del 2027.",
      "2027-03-31",
    ],
    [
      "CIERRE DE CONVOCATORIA: Erfurt - 25 de octubre de 2026 Leipzig - 28 DE DICIEMBRE 2026",
      "2026-12-28",
    ],
    ["Cierre de convocatoria: estancias entre 1 de febrero y 30 de junio de 2026", "2026-06-30"],
  ])("reads the deadline of «%s»", async (text, day) => {
    await check(db, "PRONABEC", item(text));

    expect(stored(db, "deadline")).toEqual([{ deadline: lastSecond(day) }]);
  });

  it.each([
    "Los seleccionados deberán aceptar la beca desde el 16 hasta el 21 de diciembre.",
    "Los resultados se publicarán a partir del 9 de junio de 2027.",
    "Más de 9000 postulantes rendirán el examen el 7 de enero de 2027.",
  ])("reads none in «%s»", async (text) => {
    await check(db, "PRONABEC", item(text));

    expect(stored(db, "deadline")).toEqual([{ deadline: null }]);
  });

  it("reads the deadline of a Blogger post", async () => {
    await check(db, "OGCRI-UNMSM", item("Fecha límite de postulación: 11 de enero de 2027"));

    expect(stored(db, "deadline")).toEqual([{ deadline: lastSecond("2027-01-11") }]);
  });

  it("reads the deadline of an Instagram caption", async () => {
    const node = {
      // The code gives the day of the post, 20 December 2026.
      code: "DhMAxMFp19L",
      user: { username: "derivate.pe" },
      caption: { text: "¡Ampliamos!\n\nInscríbete o envía tu resumen hasta el 4 de enero." },
      display_uri: "https://example.org/cover.jpg",
    };
    await check(db, "@derivate.pe", {
      data: {
        xig_user_by_username: { polaris_ordered_timeline_connection: { edges: [{ node }] } },
      },
    });

    expect(stored(db, "deadline")).toEqual([{ deadline: lastSecond("2027-01-04") }]);
  });
});

describe("Hyperspace", () => {
  it.each([
    ["Applications should be made before the 24th January 2027.", "2027-01-24"],
    ["Please apply by February 1st, 2027, for the best chances of funding.", "2027-02-01"],
    ["We accept applications until the deadline on January 15 2027 for Fall 2027.", "2027-01-15"],
    [
      "The application deadline for non-EU/EEA nationals is 1 April 2027 (and 31 January 2027 for a scholarship).",
      "2027-04-01",
    ],
    ["Registrations are open and will close on January 14.", "2027-01-14"],
    ["Deadline: May 1, 2027 Expected starting date: August 1, 2027", "2027-05-01"],
  ])("reads the deadline of «%s»", async (text, day) => {
    await check(db, "Hyperspace", feed(announcement("PhD position", ["Jobs", "PhD"], text)));

    expect(stored(db, "description, deadline")).toEqual([
      { description: text, deadline: lastSecond(day) },
    ]);
  });

  it.each([
    "You can apply if you obtain your degree before the start of the contract on 1 November 2027.",
    "Application Deadline: October 17, 2028",
    "The deadline is in January 2027.",
  ])("reads none in «%s»", async (text) => {
    await check(db, "Hyperspace", feed(announcement("PhD position", ["Jobs", "PhD"], text)));

    expect(stored(db, "deadline")).toEqual([{ deadline: null }]);
  });

  it("keeps positions for students and schools, and leaves out the rest", async () => {
    await check(
      db,
      "Hyperspace",
      feed(
        announcement("Master students, Nijmegen", ["Jobs", "MSc"]),
        announcement("Exchange of researchers", ["Jobs", "faculty", "PhD", "postdoc"]),
        announcement("Summer School, Les Houches", ["Conferences"]),
        announcement("Thermodynamics workshop", ["Conferences", "PhD"]),
      ),
    );

    expect(stored(db, "title")).toEqual([
      { title: "Master students, Nijmegen" },
      { title: "Summer School, Les Houches" },
    ]);
  });
});

describe("Quantiki", () => {
  it("takes the deadline from its field and leaves the fields out of the summary", async () => {
    await check(db, "Quantiki", feed(position("Quantum walks in Galway", "PhD")));

    expect(stored(db, "description, author, deadline")).toEqual([
      {
        description: "Funded for four years. Apply by 1 May 2027.",
        author: null,
        deadline: lastSecond("2027-01-08"),
      },
    ]);
  });

  it("keeps positions for students and schools, and leaves out the rest", async () => {
    const dates = field("Registration deadline", "Monday, March 1, 2027");
    await check(
      db,
      "Quantiki",
      feed(
        position("Internship in Taiwan", "Other"),
        position("International School of Physics seeks a lecturer", "Professorship"),
        position("Quantum codes in Melbourne", "PostDoc"),
        quantikiPost("conference", "Winter School on Sensing", dates),
        quantikiPost("conference", "Workshop on Metrology", dates),
      ),
    );

    expect(stored(db, "title, deadline")).toEqual([
      { title: "Internship in Taiwan", deadline: lastSecond("2027-01-08") },
      { title: "Winter School on Sensing", deadline: lastSecond("2027-03-01") },
    ]);
  });
});

describe("yearly programmes", () => {
  const summer = {
    id: "summer",
    name: "Programa de verano",
    host: "CERN, Suiza",
    link: "https://example.org/summer",
    description: "Para estudiantes.",
    opensOn: "2026-12-01",
    deadline: "2027-01-21T23:59:59+01:00",
    renewOn: "2027-12-01",
  };

  it("gives a programme while it is open, and each year as a new call", () => {
    const given = (time: string, program = summer) =>
      openPrograms([program], Date.parse(time) / 1000).map(({ guid }) => guid);

    expect(given("2026-11-30T12:00:00Z")).toEqual([]);
    expect(given("2026-12-01T12:00:00Z")).toEqual(["summer-2027"]);
    expect(given("2027-01-21T22:59:58Z")).toEqual(["summer-2027"]);
    expect(given("2027-01-21T22:59:59Z")).toEqual([]);

    const renewed = { ...summer, opensOn: "2027-12-01", deadline: "2028-01-20T23:59:59+01:00" };
    expect(given("2027-12-02T12:00:00Z", renewed)).toEqual(["summer-2028"]);
  });

  it("asks for new dates from the day the next call can be out", () => {
    expect(programsToRenew([summer], "2027-11-30")).toEqual([]);
    expect(programsToRenew([summer], "2027-12-01")).toEqual([summer]);
  });

  it("lists each programme once, with readable dates in order", () => {
    expect(new Set(programs.map(({ id }) => id)).size).toBe(programs.length);

    for (const { id, opensOn, deadline, renewOn } of programs) {
      expect(Date.parse(opensOn), id).toBeLessThan(Date.parse(deadline));
      expect(Date.parse(deadline), id).toBeLessThan(Date.parse(renewOn));
    }
  });
});

it.each([
  ["INSPIRE", "INSPIRE respondió con un formato inesperado."],
  ["ICTP", "Indico respondió con un formato inesperado."],
  ["ICTP-SAIFR", "ICTP-SAIFR respondió con un formato inesperado."],
  ["SBF Brasil", "La SBF respondió con un formato inesperado."],
])("records that %s changed its format", async (name, reason) => {
  vi.spyOn(console, "error").mockImplementation(() => {});

  await check(db, name, { message: "moved" });

  expect(db.prepare("SELECT last_error FROM sources WHERE name = ?").get(name)).toEqual({
    last_error: reason,
  });
});
