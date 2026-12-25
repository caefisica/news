<script setup lang="ts">
import { SITE_NAME, absoluteUrl } from "#shared/site";
import { feedPage } from "~/utils/feed-page";

const route = useRoute();
const { sources, error, refresh } = await useSources();
const { title, setQuery } = useFeedFilters(sources);

usePageMeta(() => feedPage(route.query, title.value));

// Google takes the name it shows for the site from here.
useStructuredData({ "@type": "WebSite", name: SITE_NAME, url: absoluteUrl("/") });
</script>

<template>
  <div class="view">
    <ViewToolbar :title="title">
      <FeedSearch :sources="sources" />
    </ViewToolbar>

    <StatePanel
      v-if="error"
      tone="danger"
      icon="solar:cloud-cross-linear"
      title="No se pudo cargar la lista de fuentes"
      :text="loadErrorText(error)"
    >
      <button type="button" class="btn btn-primary" @click="refresh()">Reintentar</button>
    </StatePanel>

    <ArticleFeed v-else :sources="sources" @escape="setQuery('')" />
  </div>
</template>
