// Keeps a copy of the game on the phone, so it opens with no signal. The newest version is used whenever there is one.
const CACHE = 'scrapline', PAGE = './', EXTRA = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
const url = p => new URL(p, self.registration.scope).href;

/** Fetches the page with everything it needs. The old copy is only replaced once all of it has arrived. */
async function refresh() {
  const page = await fetch(url(PAGE), { cache: 'no-cache' });
  if (!page.ok) throw new Error('no page');
  const cache = await caches.open(CACHE), files = [...(await page.clone().text()).matchAll(/(?:src|href)="(?:\.\/)?(assets\/[^"]+)"/g)].map(m => m[1]), want = [...files, ...EXTRA].map(url);
  const have = new Set((await cache.keys()).map(r => r.url));
  await cache.addAll(want.filter(u => !have.has(u)));
  await cache.put(url(PAGE), page.clone());
  for (const u of have) if (u !== url(PAGE) && !want.includes(u)) await cache.delete(u);
  return page;
}
self.addEventListener('install', e => e.waitUntil(refresh().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  if (r.mode === 'navigate') {
    const fresh = refresh();
    e.waitUntil(fresh.catch(() => {}));
    // Waits a few seconds for the newest version, then opens the copy.
    const copy = () => caches.match(url(PAGE));
    const slow = new Promise(done => setTimeout(done, 3000)).then(copy);
    e.respondWith(Promise.race([fresh, slow.then(c => c ?? fresh)]).catch(async () => (await copy()) ?? Response.error()));
  } else e.respondWith(caches.match(r).then(c => c ?? fetch(r)));
});
