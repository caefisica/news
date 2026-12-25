<script setup lang="ts">
import { CALLS_IMAGE } from "#shared/social-images";

usePageMeta({
  title: "Convocatorias de física abiertas",
  description:
    "Becas, doctorados, maestrías y escuelas de física con postulación abierta, por fecha de cierre.",
  path: "/convocatorias",
  image: CALLS_IMAGE,
});

const { sources, error, refresh } = await useSources();
const { setQuery } = useFeedFilters(sources);
</script>

<template>
  <div class="view">
    <ViewToolbar title="Convocatorias">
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

    <ArticleFeed v-else calls :sources="sources" @escape="setQuery('')" />
  </div>
</template>
