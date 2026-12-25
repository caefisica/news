<script setup lang="ts">
import { programPath, programs } from "@news-reader/feeds/programs";

import { absoluteUrl } from "#shared/site";
import { programImage } from "#shared/social-images";
import { programDates } from "~/utils/program-dates";

const route = useRoute();
const program = programs.find(({ id }) => id === route.params.id);
if (!program) {
  throw createError({ statusCode: 404, statusMessage: "Not Found", fatal: true });
}

const dates = programDates(program, new Date());

usePageMeta({
  title: `${program.name} · ${program.host}`,
  description: `${dates} ${program.description}`,
  path: programPath(program),
  image: programImage(program),
});

useStructuredData({
  "@type": "BreadcrumbList",
  itemListElement: [
    {
      "@type": "ListItem",
      position: 1,
      name: "Programas anuales",
      item: absoluteUrl("/programas"),
    },
    { "@type": "ListItem", position: 2, name: program.name },
  ],
});
</script>

<template>
  <div class="view">
    <ViewToolbar>
      <template #title>
        <NuxtLink to="/programas" class="back">
          <Icon name="solar:arrow-left-linear" size="16" />
          Programas anuales
        </NuxtLink>
      </template>
    </ViewToolbar>

    <div class="view-body">
      <article class="program">
        <header>
          <h1 class="name">{{ program.name }}</h1>
          <p class="host">{{ program.host }}</p>
        </header>

        <p class="dates">
          <Icon name="solar:calendar-linear" size="16" class="dates-icon" />
          {{ dates }}
        </p>

        <p class="description">{{ program.description }}</p>

        <a :href="program.link" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
          <Icon name="solar:square-top-down-linear" size="16" />
          Ver la página oficial
          <span class="sr-only">(se abre en una pestaña nueva)</span>
        </a>

        <p class="note">
          Leemos las fechas y los requisitos en la página del programa. Confírmalos ahí antes de
          postular.
        </p>
      </article>
    </div>
  </div>
</template>

<style scoped>
.back {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--hit);
  color: var(--text-2);
  font-size: var(--text-sm);
}

.back:hover {
  color: var(--text-1);
}

.program {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-5);
  max-width: var(--measure);
  padding: var(--space-6) var(--space-5) var(--space-8);
}

.name {
  font-size: var(--text-lg);
  font-weight: 500;
  line-height: var(--leading-tight);
  text-wrap: balance;
}

.host {
  margin-top: var(--space-1);
  color: var(--text-2);
}

.dates {
  display: flex;
  gap: var(--space-2);
  font-weight: 500;
}

.dates-icon {
  flex-shrink: 0;
  margin-top: var(--space-1);
}

.description {
  color: var(--text-2);
  line-height: var(--leading-body);
}

.note {
  color: var(--text-3);
  font-size: var(--text-sm);
}
</style>
