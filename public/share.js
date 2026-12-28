self.addEventListener("fetch", (event) => {
  const base = self.registration.scope;
  if (event.request.method !== "POST" || event.request.url !== base + "share")
    return;
  event.respondWith(
    (async () => {
      const photo = (await event.request.formData()).get("photo");
      if (
        photo instanceof File &&
        /^(image\/(png|jpeg|webp)|video\/(webm|mp4|quicktime))$/.test(photo.type)
      ) {
        const cache = await caches.open("anaaar-akhroot-inbox");
        await cache.put(base + "incoming", new Response(photo));
        return Response.redirect(base + "?shared", 303);
      }
      return Response.redirect(base + "?unsupported", 303);
    })(),
  );
});
