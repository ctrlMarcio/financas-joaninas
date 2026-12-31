// Cache do ecrã para abrir offline. Os registos vivem no localStorage,
// por isso a app funciona sem rede mesmo antes de este cache existir.
// Ao alterar ficheiros, sobe a versão (v1 -> v2) para forçar atualização.
var CACHE = "joaninas-v5";
var SHELL = [
  "./",
  "index.html",
  "styles.css",
  "core.js",
  "app.js",
  "config.js",
  "manifest.webmanifest",
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "fonts/nunito-latin.woff2",
  "fonts/nunito-latin-ext.woff2",
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(function (hit) {
      return hit || fetch(event.request);
    })
  );
});
