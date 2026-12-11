/// <reference lib="webworker" />
import { build, files, version } from '$service-worker';

const worker = self as unknown as ServiceWorkerGlobalScope;
const cacheName = `meu-anki-${version}`;
const assets = new Set([...build, ...files]);

worker.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll([...assets, '/']);
    })()
  );
});

worker.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('meu-anki-') && key !== cacheName) await caches.delete(key);
      }
      await worker.clients.claim();
    })()
  );
});

worker.addEventListener('fetch', (event) => {
  if (
    event.request.method !== 'GET' ||
    new URL(event.request.url).origin !== worker.location.origin
  )
    return;
  const pathname = new URL(event.request.url).pathname;
  if (event.request.mode !== 'navigate' && !assets.has(pathname)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      if (event.request.mode === 'navigate') {
        try {
          return await fetch(event.request);
        } catch {
          return (await cache.match('/')) ?? Response.error();
        }
      }
      return (await cache.match(event.request)) ?? fetch(event.request);
    })()
  );
});
