'use strict';
// Cache only the signed-off static release files. Never cache arbitrary URLs, private notes, or feedback requests.
const RELEASE = "17e2a7dc7426f909ea39";
const FILES = {
  "appearance.css": "5ea0dddcb1f912de95538dc294d4377589771626fbb05c05a233855d5918cf3d",
  "apple-touch-icon.png": "801a1c857b02d1e067a40c1aacd9eddd531c8a99e592556bafc68e6a4baa17fe",
  "catalog.js": "b9612f565307c11f1e351dcf8c76464f9d37709da5287a911eadad789ed15051",
  "fonts/NotoSans-Bold.woff": "366ca415e5c174e5aeef3795dced409231e8e34165ecb242d352513305a5e8be",
  "fonts/NotoSans-Regular.woff": "811e6edab2afc96ef2609a14bc450554b0b5014f405ac74f0c451381533f86b9",
  "fonts/NotoSansMyanmar-Bold.woff": "86e464a88c7ceaf75e0da081d3551c9eb30de52361ef6abda6e0fc52fc5d3c32",
  "fonts/NotoSansMyanmar-Regular.woff": "66225e3c928b53bffb191a9b25801754a332e1dded94c5ead1d68441e9b6b0b1",
  "fonts/NotoSerif-Bold.woff": "80ece946c01f1695efd07be8d760f30c7104d75c1cfe4b467c32512c0d2c3548",
  "fonts/NotoSerif-Regular.woff": "452879bae0da4303d69c4f816cbc3b7e1587462a29e46d4bf456c213822d97ec",
  "icon-192.png": "8f1de118d20c01101882c08af0a7057ec222bae43e8e344470c74b9d0f64afc4",
  "icon-512.png": "c577fdb30a98bb4e726a898cbe5d884bde3f27644ba3e6a5106dadb26e293892",
  "icon-maskable-512.png": "6969085155a6b1986b092dfcccc1d27b38d2d5c7bf269364ad9c9fc1b220cae7",
  "icon.svg": "d3a9a992fbfa6d5c95459b572c3c9bfb219287b714b19a25ae8eb3188b7672a6",
  "index.html": "32240aa81d327de965be47245dd4ccd171d0296335fc50e31054b632fef0bede",
  "manifest.json": "b428d74464ec5bbafe40a3f4a4c3f84c9c6820e2d856b30257e668365c17104b",
  "pwa-client.js": "2fb61ec53a61f9abc4aaf858e0785da87f144588ba2dc4fe4ff37ee24229b4e1",
  "smart-assistant.js": "8355b90ed4fdd5df8cdea8197c66227b56e457459cc5f6ff8006e9686b8bc66a",
  "song-search.js": "df33a2975746ad3cf9ade8e9e80dca58107f65f797b38ee116c6ce324ea3c604"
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
