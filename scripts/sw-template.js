/* Gerado por scripts/build-sw.mjs. Não edite o arquivo em out/. */
const VERSION = "__VERSION__";
const FILES = __FILES__;
const PREFIX = "quanto-gastei-";
const CACHE = PREFIX + VERSION;

self.addEventListener("install", (event) => {
  // Tudo ou nada: uma versão só fica pronta com todos os arquivos guardados.
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: "reload" })))),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(respond(request));
});

async function respond(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request, { ignoreSearch: true, ignoreVary: true });
  if (cached) return cached;
  if (request.mode === "navigate") {
    const { pathname } = new URL(request.url);
    const page = pathname.endsWith("/") ? null : await cache.match(pathname + "/", { ignoreVary: true });
    if (page) return page;
  }
  try {
    return await fetch(request);
  } catch (error) {
    if (request.mode === "navigate") {
      const home = await cache.match("/", { ignoreVary: true });
      if (home) return home;
    }
    throw error;
  }
}
