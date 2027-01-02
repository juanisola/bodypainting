/* la version forma parte del nombre para descartar caches viejas al publicar. */
const CACHE_NAME = 'emilia-v115';

/** guarda la portada y los archivos con hash que ella menciona. */
async function precacheShell() {
  const cache = await caches.open(CACHE_NAME);
  const response = await fetch('./', { cache: 'reload' });
  const html = await response.clone().text();
  await cache.put('./', response);
  // los nombres con hash cambian en cada compilacion, por eso se leen del html.
  const assets = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((match) => match[1]);
  await cache.addAll([...new Set(assets)]);
  await precacheReferences(cache, assets.filter((path) => /\.(?:css|js)$/.test(path)));
}

/** fuentes, modelos y texturas solo figuran dentro del css y del codigo, por eso se buscan aparte. */
async function precacheReferences(cache, sources) {
  for (const path of sources) {
    const response = await cache.match(path, { ignoreVary: true });
    const text = await response.text();
    // la firma de compilacion distingue un archivo de una propiedad del codigo como "dato.bin".
    const names = [...text.matchAll(/[\w-]+-[\w-]{8}\.(?:woff2|webp|glb|bin)/g)].map((match) => new URL(match[0], response.url).href);
    await cache.addAll([...new Set(names)]);
  }
}

/** responde desde cache y guarda lo que llegue por red. */
async function cacheFirst(request) {
  // muchos servidores agregan vary: origin y eso impediria encontrar lo precargado.
  const cached = await caches.match(request, { ignoreVary: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) (await caches.open(CACHE_NAME)).put(request, response.clone());
  return response;
}

/** prioriza la red en la portada para recibir versiones nuevas. */
async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok) (await caches.open(CACHE_NAME)).put('./', response.clone());
    return response;
  } catch {
    return (await caches.match('./', { ignoreVary: true })) ?? Response.error();
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheShell().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(request.mode === 'navigate' ? networkFirst(request) : cacheFirst(request));
});
