<script setup lang="ts">
import type { Article } from "#shared/types/news";
import type { ArticleGroup } from "~/utils/dates";

const props = defineProps<{
  groups: ArticleGroup<Article>[];
  selectedId: number | null;
  wide: boolean;
  now: Date;
}>();
const emit = defineEmits<{ select: [article: Article] }>();

const articles = computed(() => props.groups.flatMap((group) => group.items));

// One row is in the tab order: the selected one, or the first.
const tabbableId = computed(() =>
  articles.value.some((article) => article.id === props.selectedId)
    ? props.selectedId
    : (articles.value[0]?.id ?? null),
);
</script>

<template>
  <div class="list" data-list>
    <section
      v-for="group in groups"
      :key="group.key"
      class="group"
      :aria-labelledby="`grupo-${group.key}`"
    >
      <div class="group-head">
        <h2 :id="`grupo-${group.key}`" class="group-title">{{ group.label }}</h2>
        <NuxtLink v-if="group.more" :to="group.more" class="link">Ver todas</NuxtLink>
      </div>
      <ul>
        <ArticleRow
          v-for="article in group.items"
          :key="article.id"
          :article="article"
          :date-shown="group.by"
          :selected="article.id === selectedId"
          :tabbable="article.id === tabbableId"
          :wide="wide"
          :now="now"
          @select="emit('select', article)"
        />
      </ul>
    </section>
  </div>
</template>

<style scoped>
.group-head {
  position: sticky;
  top: 0;
  z-index: var(--z-sticky);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  height: var(--group-h);
  padding-inline: var(--space-5);
  border-bottom: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--text-2);
  font-size: var(--text-xs);
}

.group-title {
  font-size: inherit;
  font-weight: 500;
}

.list:focus-within :deep(.row.selected) {
  background: var(--selected-bg-active);
}

@media (max-width: 767px) {
  .group-head {
    padding-inline: var(--space-4);
  }
}
</style>
