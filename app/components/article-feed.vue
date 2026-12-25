<script setup lang="ts">
import type { Article, ArticlePage, Source } from "#shared/types/news";
import { CADENCE } from "~/utils/cadence";
import { groupByDay, groupByDeadline } from "~/utils/dates";
import type { ArticleGroup } from "~/utils/dates";

const SKELETON_ROWS = 12;
const NO_ARTICLES: ArticlePage = { articles: [], page: 1, pageSize: 0 };

// A full page means the server may hold more.
const isFull = (page: ArticlePage) => page.pageSize > 0 && page.articles.length === page.pageSize;

const props = defineProps<{ sources: Source[]; calls?: boolean }>();
const emit = defineEmits<{ escape: [] }>();

const requestFetch = useRequestFetch();
const { q, categories, sourceIds, active, allowedSourceIds, clear } = useFeedFilters(
  toRef(props, "sources"),
);

// The front page, before any search or filter, is a selection.
const isFront = computed(() => !props.calls && !active.value);

const view = computed(() => {
  if (props.calls) return "calls";
  return isFront.value ? "front" : undefined;
});

const params = computed(() => ({
  view: view.value,
  q: q.value || undefined,
  source_id: allowedSourceIds.value?.join(","),
}));

const nothingAllowed = computed(() => allowedSourceIds.value?.length === 0);

function fetchPage(page: number, query = params.value) {
  return requestFetch<ArticlePage>("/api/articles", { query: { page, ...query } });
}

const { data, status, error, refresh } = useAsyncData(
  props.calls ? "calls" : "feed",
  () => (nothingAllowed.value ? Promise.resolve(NO_ARTICLES) : fetchPage(1)),
  { watch: [params] },
);

// The front page works without it, so a failure only leaves the group out.
const { data: closingSoon } = useAsyncData(
  "closing-soon",
  () =>
    isFront.value
      ? requestFetch<{ articles: Article[] }>("/api/closing-soon")
      : Promise.resolve({ articles: [] }),
  { watch: [isFront] },
);

const laterArticles = ref<Article[]>([]);
const nextPage = ref(2);
const exhausted = ref(false);
const loadingMore = ref(false);
const moreFailed = ref(false);
const sentinel = ref<HTMLElement | null>(null);
let observer: IntersectionObserver | undefined;
let generation = 0;

const articles = computed(() => [...(data.value?.articles ?? []), ...laterArticles.value]);

const now = new Date();

const groups = computed<ArticleGroup<Article>[]>(() => {
  if (props.calls) return groupByDeadline(articles.value, now);

  const closing = isFront.value ? (closingSoon.value?.articles ?? []) : [];
  if (closing.length === 0) return groupByDay(articles.value, now);

  const closingIds = new Set(closing.map(({ id }) => id));
  const rest = articles.value.filter(({ id }) => !closingIds.has(id));
  return [
    {
      key: "closing-soon",
      label: "Cierran pronto",
      items: closing,
      by: "deadline",
      more: "/convocatorias",
    },
    ...groupByDay(rest, now),
  ];
});

const hasMore = computed(() => !exhausted.value && data.value !== undefined && isFull(data.value));

// A new first page replaces the list, so a page still in flight is stale.
watch(data, () => {
  generation++;
  laterArticles.value = [];
  nextPage.value = 2;
  exhausted.value = false;
  loadingMore.value = false;
  moreFailed.value = false;
});

const pending = computed(() => status.value === "pending");
const firstLoad = computed(() => pending.value && articles.value.length === 0);
const failed = computed(() => error.value !== undefined && error.value !== null);

async function loadMore() {
  if (loadingMore.value || moreFailed.value || !hasMore.value || pending.value) return;
  const current = generation;
  loadingMore.value = true;
  try {
    const next = await fetchPage(nextPage.value);
    if (current !== generation) return;
    laterArticles.value = [...laterArticles.value, ...next.articles];
    nextPage.value++;
    exhausted.value = !isFull(next);
  } catch {
    if (current === generation) moreFailed.value = true;
  } finally {
    if (current === generation) {
      loadingMore.value = false;
      watchSentinel(sentinel.value);
    }
  }
}

function retryMore() {
  moreFailed.value = false;
  void loadMore();
}

// Observing again reports the sentinel even if it never left the viewport,
// so a short page that does not fill the screen still loads the next one.
function watchSentinel(el: HTMLElement | null) {
  observer?.disconnect();
  if (!el) return;
  // The list scrolls inside its pane, so the margin must apply to the pane, not the viewport.
  observer ??= new IntersectionObserver(
    (entries) => {
      if (entries[0]?.isIntersecting) void loadMore();
    },
    { root: el.closest("[data-scroll]"), rootMargin: "200px" },
  );
  observer.observe(el);
}

watch(sentinel, watchSentinel);

onMounted(() => watchSentinel(sentinel.value));

onBeforeUnmount(() => observer?.disconnect());

const plural = (count: number) => `${count} ${count === 1 ? "artículo" : "artículos"}`;

const listFormat = new Intl.ListFormat("es", { style: "long", type: "conjunction" });

const emptyText = computed(() => {
  const parts: string[] = [];
  if (q.value) parts.push(`la búsqueda «${q.value}»`);
  if (categories.value.length > 0) {
    const labels = categories.value.map((id) => categoryLabel(id) ?? id);
    parts.push(
      `${labels.length === 1 ? "la categoría" : "las categorías"} ${listFormat.format(labels)}`,
    );
  }
  if (sourceIds.value.length > 0) {
    const names = sourceIds.value.map(
      (id) => props.sources.find((source) => source.id === id)?.name ?? String(id),
    );
    parts.push(`${names.length === 1 ? "la fuente" : "las fuentes"} ${listFormat.format(names)}`);
  }
  if (parts.length === 0) return props.calls ? "No hay convocatorias abiertas ahora." : CADENCE;
  const hint =
    parts.length === 1 && q.value ? "Prueba con otras palabras." : "Prueba con menos filtros.";
  return `No hay artículos para ${listFormat.format(parts)}. ${hint}`;
});

const statusText = computed(() => {
  if (failed.value) return "No se pudieron cargar los artículos.";
  if (firstLoad.value) return "Cargando artículos.";
  if (pending.value) return "Actualizando resultados.";
  if (articles.value.length === 0) return "Sin resultados.";
  const count = plural(articles.value.length);
  return hasMore.value ? `${count} cargados.` : `${count}. No hay más.`;
});
</script>

<template>
  <div class="feed" :aria-busy="pending">
    <p class="sr-only" role="status" aria-live="polite" aria-atomic="true">{{ statusText }}</p>

    <ArticleBrowser :groups="groups" :stale="pending" @escape="emit('escape')">
      <template v-if="failed" #state>
        <StatePanel
          tone="danger"
          icon="solar:cloud-cross-linear"
          title="No se pudieron cargar los artículos"
          :text="loadErrorText(error)"
        >
          <button type="button" class="btn btn-primary" @click="refresh()">Reintentar</button>
        </StatePanel>
      </template>

      <template v-else-if="firstLoad" #state>
        <ArticleSkeleton :rows="SKELETON_ROWS" />
      </template>

      <template v-else-if="articles.length === 0" #state>
        <StatePanel icon="solar:inbox-line-linear" title="Sin resultados" :text="emptyText">
          <button v-if="active" type="button" class="btn" @click="clear">Ver todo</button>
        </StatePanel>
      </template>

      <div ref="sentinel" class="sentinel" />

      <p v-if="loadingMore" class="feed-note">Cargando más artículos…</p>
      <div v-else-if="moreFailed" class="feed-note feed-note-danger">
        <span>No se pudieron cargar más artículos.</span>
        <button type="button" class="btn" @click="retryMore">Reintentar</button>
      </div>
      <p v-else-if="!hasMore" class="feed-note">
        {{ calls ? "No hay más convocatorias." : "No hay más artículos." }}
      </p>
    </ArticleBrowser>
  </div>
</template>

<style scoped>
.feed {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.sentinel {
  height: 1px;
}

.feed-note {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-4);
  padding-block: var(--space-5);
  color: var(--text-3);
  font-size: var(--text-xs);
  text-align: center;
}

.feed-note-danger {
  flex-wrap: wrap;
  color: var(--danger);
}
</style>
