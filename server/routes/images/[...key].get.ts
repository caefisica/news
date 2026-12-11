// A key names one article's cover, which never changes once copied.
export default defineEventHandler(async (event) => {
  const { IMAGES }: { IMAGES: R2Bucket } = event.context.cloudflare.env;

  const object = await IMAGES.get(getRouterParam(event, "key") ?? "");
  if (!object) {
    throw createError({ statusCode: 404 });
  }

  setResponseHeaders(event, {
    "content-type": object.httpMetadata?.contentType,
    "cache-control": "public, max-age=31536000, immutable",
    "x-content-type-options": "nosniff",
  });
  return object.body;
});
