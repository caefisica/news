import type { LocationQuery } from "vue-router";

import { queryCategories, querySourceIds } from "~/composables/use-feed-filters";
import type { PageMeta } from "~/composables/use-page-meta";

const HOME: PageMeta = {
  title: "Becas y noticias de física",
  description: "Becas, convocatorias y lecturas de física para estudiantes en Perú.",
  path: "/",
};

const CATEGORY_PAGES: Record<string, Omit<PageMeta, "path">> = {
  becas: {
    title: "Becas de física y ciencia",
    description:
      "Becas, posgrados y prácticas para estudiantes e investigadores de física en Perú, de fuentes peruanas y del extranjero.",
  },
  institucional: {
    title: "Noticias de instituciones científicas",
    description:
      "Lo que publican universidades, institutos y grupos de física, reunido en un solo lugar.",
  },
  divulgacion: {
    title: "Divulgación de física",
    description: "Lecturas de física y ciencia para seguir aprendiendo, de medios elegidos a mano.",
  },
  ciencia: {
    title: "Noticias de ciencia e investigación",
    description:
      "Resultados recientes de física y ciencia, con artículos de autores que trabajan en Perú.",
  },
};

// What the feed says about itself for the filters in the URL. Search engines get
// the front page and each category. A source's view only repeats what that source
// publishes, and searches and combined filters have no end.
export function feedPage(query: LocationQuery, viewTitle: string): PageMeta {
  const [category, ...otherCategories] = queryCategories(query);
  const hasSource = querySourceIds(query).length > 0;

  if (!category && !hasSource && !query.q) return HOME;

  const page = category ? CATEGORY_PAGES[category] : undefined;
  if (page && otherCategories.length === 0 && !hasSource && !query.q) {
    return { ...page, path: `/?categoria=${category}` };
  }

  return { title: viewTitle, description: HOME.description, path: null };
}
