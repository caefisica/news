<script setup lang="ts">
import type { NuxtError } from "#app";

const props = defineProps<{ error: NuxtError }>();

const missing = props.error.statusCode === 404;
const title = missing ? "Esta página no existe" : "No se pudo mostrar la página";

useHead({ title });
</script>

<template>
  <!-- The layout's sidebar needs the database, which an error page cannot reach. -->
  <div>
    <header class="topbar">
      <a href="/"><BrandMark /></a>
    </header>

    <main>
      <h1 class="sr-only">{{ title }}</h1>
      <StatePanel
        icon="solar:compass-linear"
        :title="missing ? 'No encontramos esta página' : 'Algo falló de nuestro lado'"
        :text="
          missing
            ? 'Puede que el enlace esté mal escrito o que ya no exista.'
            : 'Vuelve a intentarlo en un momento.'
        "
      >
        <a href="/" class="btn btn-primary">Ir al inicio</a>
      </StatePanel>
    </main>
  </div>
</template>

<style scoped>
.topbar {
  display: flex;
  align-items: center;
  height: var(--topbar-h);
  padding-inline: var(--space-5);
  border-bottom: 1px solid var(--border);
  background: var(--surface-2);
}
</style>
