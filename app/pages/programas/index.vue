<script setup lang="ts">
import { programPath, programStage, programs } from "@news-reader/feeds/programs";

import { PROGRAMS_IMAGE } from "#shared/social-images";
import { programDates } from "~/utils/program-dates";

usePageMeta({
  title: "Programas anuales de física en el extranjero",
  description:
    "Escuelas de verano, prácticas pagadas y maestrías con beca a las que puedes postular desde Perú, con sus fechas y requisitos.",
  path: "/programas",
  image: PROGRAMS_IMAGE,
});

const now = new Date();

// The next to close goes first, and the ones that closed go last.
const isClosed = (program: (typeof programs)[number]) =>
  programStage(program, now.getTime() / 1000) === "closed";
const sorted = programs.toSorted(
  (a, b) =>
    Number(isClosed(a)) - Number(isClosed(b)) || Date.parse(a.deadline) - Date.parse(b.deadline),
);
</script>

<template>
  <div class="view">
    <ViewToolbar title="Programas anuales" />

    <div class="view-body">
      <p class="intro">
        Programas en el extranjero que abren cada año y a los que puedes postular desde Perú, con
        beca o pago.
      </p>

      <ul>
        <li v-for="program in sorted" :key="program.id">
          <NuxtLink :to="programPath(program)" class="program">
            <h2 class="program-name">{{ program.name }}</h2>
            <p class="program-host">{{ program.host }}</p>
            <p class="program-dates">{{ programDates(program, now) }}</p>
          </NuxtLink>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.intro {
  max-width: var(--measure);
  padding: var(--space-5);
  color: var(--text-2);
}

.program {
  display: block;
  padding: var(--space-4) var(--space-5);
  border-top: 1px solid var(--border);
}

.program:hover {
  background: var(--hover-bg);
}

.program:focus-visible {
  outline-offset: var(--focus-inset);
}

.program-name {
  font-size: var(--text-base);
  font-weight: 500;
  line-height: var(--leading-tight);
}

.program-host {
  margin-top: var(--space-1);
  color: var(--text-2);
  font-size: var(--text-sm);
}

.program-dates {
  margin-top: var(--space-1);
  color: var(--text-3);
  font-size: var(--text-xs);
}
</style>
