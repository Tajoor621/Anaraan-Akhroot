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

// Only reload the tab that explicitly requested recovery. Other tabs may have
// unsaved edits or running jobs. A stale shell cannot listen for controllerchange.
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const scope = self.registration.scope;
    const windows = await self.clients.matchAll({
      type: "window", includeUncontrolled: true,
    });
    // Navigation can wait for activation itself. Do not hold activation open.
    for (const tab of windows) {
      if (tab.url === scope + "?refresh=enhance2")
        void tab.navigate(scope).catch(() => {});
    }
  })());
});
