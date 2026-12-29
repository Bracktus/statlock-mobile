// Makes the app open offline. scripts/build-web.mjs fills in the two placeholders.
// Stats themselves are never cached here, so they are always live.
const CACHE = 'app-__VERSION__';
const FILES = __FILES__;
const SHELL = new URL('./', self.registration.scope).href;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('app-') && k !== CACHE).map((k) => caches.delete(k)))
    )
  );
});

// Newest version when online, the saved one when offline or slow.
async function shell() {
  const saved = await caches.match(SHELL);
  try {
    const res = await fetch(SHELL, { cache: 'no-cache', signal: AbortSignal.timeout(saved ? 3000 : 30000) });
    if (res.ok) return res;
  } catch {}
  return saved || Response.error();
}

self.addEventListener('fetch', (e) => {
  const url = e.request.url;
  if (e.request.method !== 'GET' || !url.startsWith(SHELL)) return;
  if (e.request.mode === 'navigate') e.respondWith(shell());
  else e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});
