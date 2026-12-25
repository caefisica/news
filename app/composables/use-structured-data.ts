// Describes the page to search engines with schema.org terms.
export function useStructuredData(data: Record<string, unknown>) {
  useHead({
    script: [
      {
        type: "application/ld+json",
        innerHTML: JSON.stringify({ "@context": "https://schema.org", ...data }),
      },
    ],
  });
}
