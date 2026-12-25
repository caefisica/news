// Draws the picture each page shows when its link is shared, into public/og.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { programs } from "@news-reader/feeds/programs";
import { Resvg } from "@resvg/resvg-js";
import satori from "satori";

import { closingText } from "../app/utils/program-dates";
import { SITE_NAME, SITE_URL } from "../shared/site";
import {
  CALLS_IMAGE,
  HOME_IMAGE,
  PROGRAMS_IMAGE,
  SOCIAL_IMAGE_SIZE,
  programImage,
} from "../shared/social-images";

interface Card {
  path: string;
  title: string;
  lines: string[];
}

const cards: Card[] = [
  {
    path: HOME_IMAGE,
    title: "Becas y noticias de física",
    lines: ["Convocatorias y lecturas para estudiantes en Perú"],
  },
  {
    path: CALLS_IMAGE,
    title: "Convocatorias de física abiertas",
    lines: ["Becas, doctorados, maestrías y escuelas, por fecha de cierre"],
  },
  {
    path: PROGRAMS_IMAGE,
    title: "Programas anuales en el extranjero",
    lines: ["Escuelas de verano, prácticas pagadas y maestrías con beca"],
  },
  ...programs.map((program) => ({
    path: programImage(program),
    title: program.name,
    lines: [program.host, closingText(program)],
  })),
];

// The light theme's colors in app/assets/css/main.css. Satori reads no stylesheet.
const color = {
  surface: "#ffffff",
  text: "#1c1917",
  muted: "#524b47",
  accent: "#096c71",
  accentSoft: "#e3f7f7",
};

const publicFolder = fileURLToPath(new URL("../public", import.meta.url));

type Style = Record<string, string | number>;

function box(style: Style, children: unknown) {
  // Without a position, satori draws a box under the absolute backdrop.
  const base = { display: "flex", position: "relative" };
  return { type: "div", props: { style: { ...base, ...style }, children } };
}

function picture(svg: string, size: number, style: Style = {}) {
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  return { type: "img", props: { src, width: size, height: size, style } };
}

function layout({ title, lines }: Card, logo: string) {
  // The logo's atom without its tile, large and cut by the corner.
  const atom = logo.replace(/<rect[^>]*>/, "").replace("#fff", color.accentSoft);
  const backdrop = picture(atom, 600, { position: "absolute", right: -190, bottom: -230 });

  const brand = box({ alignItems: "center", gap: 20, fontSize: 34, fontWeight: 500 }, [
    picture(logo, 56),
    SITE_NAME,
  ]);

  const copy = box({ flexDirection: "column", gap: 28 }, [
    box(
      {
        fontSize: title.length > 45 ? 62 : 76,
        fontWeight: 600,
        lineHeight: 1.1,
        letterSpacing: "-0.025em",
      },
      title,
    ),
    box(
      { flexDirection: "column", color: color.muted, fontSize: 36, lineHeight: 1.4 },
      lines.map((line) => box({}, line)),
    ),
  ]);

  const address = box(
    { color: color.accent, fontSize: 28, fontWeight: 500 },
    new URL(SITE_URL).host,
  );

  return box(
    {
      ...SOCIAL_IMAGE_SIZE,
      boxSizing: "border-box",
      flexDirection: "column",
      justifyContent: "space-between",
      padding: "64px 80px 60px",
      borderTop: `16px solid ${color.accent}`,
      background: color.surface,
      color: color.text,
      fontFamily: "Inter",
    },
    [backdrop, brand, copy, address],
  );
}

// Satori draws the text as paths with these files, so the result is the same on
// every machine.
async function loadFonts() {
  return Promise.all(
    ([400, 500, 600] as const).map(async (weight) => {
      const file = import.meta.resolve(`@fontsource/inter/files/inter-latin-${weight}-normal.woff`);
      return { name: "Inter", weight, data: await readFile(fileURLToPath(file)) };
    }),
  );
}

async function draw(card: Card, logo: string, fonts: Awaited<ReturnType<typeof loadFonts>>) {
  const svg = await satori(layout(card, logo), { ...SOCIAL_IMAGE_SIZE, fonts });
  return new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng();
}

const fonts = await loadFonts();
const logo = await readFile(`${publicFolder}/favicon.svg`, "utf8");

// Pictures of past dates would otherwise stay in a local build.
await rm(`${publicFolder}/og`, { recursive: true, force: true });
await mkdir(`${publicFolder}/og`, { recursive: true });

await Promise.all(
  cards.map(async (card) => writeFile(publicFolder + card.path, await draw(card, logo, fonts))),
);
console.log(`Drew ${cards.length} pictures in public/og.`);
