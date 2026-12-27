'use strict';
// Cache only the signed-off static release files. Never cache arbitrary URLs, private notes, or feedback requests.
const RELEASE = "761c1600e78a112440d8";
const FILES = {
  "appearance.css": "b8f14a552b6edd4886c252d329337d3d37c6b730d2bbcc99a340d5a1f7242613",
  "apple-touch-icon.png": "087a3962cd627057d8ea46d7461cd68b3f58b174b9e37c0f1576a78112fdd733",
  "catalog.js": "b9612f565307c11f1e351dcf8c76464f9d37709da5287a911eadad789ed15051",
  "fonts/NotoSans-Bold.woff": "366ca415e5c174e5aeef3795dced409231e8e34165ecb242d352513305a5e8be",
  "fonts/NotoSans-Regular.woff": "811e6edab2afc96ef2609a14bc450554b0b5014f405ac74f0c451381533f86b9",
  "fonts/NotoSansMyanmar-Bold.woff": "86e464a88c7ceaf75e0da081d3551c9eb30de52361ef6abda6e0fc52fc5d3c32",
  "fonts/NotoSansMyanmar-Regular.woff": "66225e3c928b53bffb191a9b25801754a332e1dded94c5ead1d68441e9b6b0b1",
  "fonts/NotoSerif-Bold.woff": "80ece946c01f1695efd07be8d760f30c7104d75c1cfe4b467c32512c0d2c3548",
  "fonts/NotoSerif-Regular.woff": "452879bae0da4303d69c4f816cbc3b7e1587462a29e46d4bf456c213822d97ec",
  "icon-192.png": "2492f1bd28f16af01cbe5dca1cd53061bddf2f2fbd978be8d2c8247f0f688499",
  "icon-512.png": "3e978a9a3d29b1b89910746a3931f4c7871a3bc056bd504bcafb3be276732d83",
  "icon-maskable-512.png": "480be0057774c3c2ebe8394238e33317da2b3cea38758fa54b07350c06d06e51",
  "icon.svg": "c79b289b73096e8a7c9107deb02eeeba1e39629a5a8e8fc69e06f24bfee041c1",
  "index.html": "a8165967360efc57b0be38b2b345e6efff6ef13ebe76fd77ab85a090e4514f1a",
  "manifest.json": "b428d74464ec5bbafe40a3f4a4c3f84c9c6820e2d856b30257e668365c17104b",
  "presentation-template.js": "41c033648602914c91d94f9a280f2ec267d9ce05198ed6136185a5f606182141",
  "presentation.js": "19624b0933e8e1debcc26446414b94e73cb13a71e2df289c2adadc7eee701ec0",
  "projection-backgrounds.js": "bf58a6506a12005aeac3d707556a8880551de8b30c22c6a6e0fff7c8437f87f2",
  "pwa-client.js": "2fb61ec53a61f9abc4aaf858e0785da87f144588ba2dc4fe4ff37ee24229b4e1",
  "smart-assistant.js": "8355b90ed4fdd5df8cdea8197c66227b56e457459cc5f6ff8006e9686b8bc66a",
  "song-search.js": "2ad3cb33850b81b55312315ce600b9daf225edb957e2964a605c20d006fc7002"
};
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
