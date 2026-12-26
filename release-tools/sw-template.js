'use strict';
// Cache only the signed-off static release files. Never cache arbitrary URLs, private notes, or feedback requests.
const RELEASE = __RELEASE__;
const FILES = __FILES__;
const SCOPE = self.registration.scope;
const PREFIX = 'dai-songbook:' + SCOPE + ':';
const CACHE = PREFIX + RELEASE;
const URLS = new Map(Object.entries(FILES).map(([path, hash]) => [new URL(path, SCOPE).href, hash]));
const HOME = new URL('index.html', SCOPE).href;
const ROOT = new URL('.', SCOPE).href;
async function digest(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2, '0')).join('');
}
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      for (const [url, expected] of URLS) {
        const response = await fetch(url, {cache:'reload', credentials:'same-origin', redirect:'error'});
        if (!response.ok || response.type !== 'basic' || await digest(await response.clone().arrayBuffer()) !== expected) {
          throw new Error('Release file unavailable or incomplete');
        }
        await cache.put(url, response);
      }
    } catch (err) {
      await caches.delete(CACHE);
      throw err;
    }
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (!event.source?.url?.startsWith(SCOPE)) return;
  if (event.data?.type === 'ACTIVATE_DAI_UPDATE') self.skipWaiting();
  if (event.data?.type === 'CHECK_DAI_CACHE' && event.ports?.[0]) {
    event.waitUntil((async () => {
      try {
        const cache = await caches.open(CACHE);
        const cached = await Promise.all(Array.from(URLS.keys(), key => cache.match(key, {ignoreVary:true})));
        event.ports[0].postMessage({ready:cached.every(Boolean)});
      } catch { event.ports[0].postMessage({ready:false}); }
    })());
  }
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== new URL(SCOPE).origin) return;
  const isHome = event.request.mode === 'navigate' && (url.pathname === new URL(ROOT).pathname || url.pathname === new URL(HOME).pathname);
  const key = isHome ? HOME : url.href;
  if (!URLS.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(key, {ignoreVary:true});
    if (cached) return cached;
    // Recover an evicted resource only if its bytes match this exact release.
    try {
      const response = await fetch(key, {cache:'reload', credentials:'same-origin', redirect:'error'});
      if (!response.ok || await digest(await response.clone().arrayBuffer()) !== URLS.get(key)) throw new Error('Release unavailable');
      await cache.put(key, response.clone());
      return response;
    } catch {
      return new Response('Offline copy unavailable. Reconnect and reopen the app.', {status:503, headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }
  })());
});
