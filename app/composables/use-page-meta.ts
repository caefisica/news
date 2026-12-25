import type { MaybeRefOrGetter } from "vue";

import { SITE_NAME, absoluteUrl } from "#shared/site";
import { HOME_IMAGE, SOCIAL_IMAGE_SIZE } from "#shared/social-images";

export interface PageMeta {
  // Without the site's name, which nuxt.config.ts adds.
  title: string;
  description: string;
  // The address search engines keep. Null leaves the page out of them.
  path: string | null;
  image?: string;
}

export function usePageMeta(page: MaybeRefOrGetter<PageMeta>) {
  const meta = computed(() => toValue(page));
  const url = computed(() => (meta.value.path === null ? undefined : absoluteUrl(meta.value.path)));

  useSeoMeta({
    title: () => meta.value.title,
    description: () => meta.value.description,
    robots: () => (url.value ? undefined : "noindex, follow"),
    ogType: "website",
    ogSiteName: SITE_NAME,
    ogLocale: "es_PE",
    ogTitle: () => meta.value.title,
    ogDescription: () => meta.value.description,
    ogUrl: url,
    ogImage: () => absoluteUrl(meta.value.image ?? HOME_IMAGE),
    ogImageWidth: SOCIAL_IMAGE_SIZE.width,
    ogImageHeight: SOCIAL_IMAGE_SIZE.height,
    ogImageAlt: () => meta.value.title,
    twitterCard: "summary_large_image",
  });

  useHead({
    link: () => (url.value ? [{ rel: "canonical", href: url.value }] : []),
  });
}
