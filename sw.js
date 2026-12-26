// Создан автоматически (build.py). Приложение целиком лежит на устройстве и открывается без интернета.
const VERSION = '403028693bb6', CACHE = `life-${VERSION}`;
const FILES = {
 "api.js": "2532e09d743da74e440a6e6bc0350c9e0e65dd9af663c71dbb0e860b281d2f18",
 "app.js": "cfe574948e71a7f7df65de6a0bfe7d8f42518a8486b744d2c6e14b02e3732361",
 "apple-touch-icon.png": "82296b8d47a2ffdbb7a3204b95a86abb0188b36e7e84992b63b6c8965b5fd5db",
 "backend.js": "ff6e85d326b2f92b52105201c036da0b3a3c57dd1cdb91f63a92facce1e9f477",
 "crypto.js": "711457a292392473c680980991d201a8bc2a9388773adb156305b76383ff7b42",
 "devices.js": "6348562fc7a04cf29bec3220bb3a3ae5d8e4a34063c25c5830a0b60079907ee3",
 "favicon.png": "34d60634b880a06fcef64700e3a5ee5334de5eef250de0874aa94d96fc693f12",
 "forms.js": "9a9c1497717bc140b143d65a2479b12734759493279ce85a625115b1c1062dc1",
 "github.js": "21fbac0d714ae4df03aadb668d03880fa486733e2f1e0c2dad371157ab88a5e2",
 "habits.js": "8d001e14c8b5f1a6c9b6cf5e2641bc3bae09d7b67c119d57778f632aea7b3c01",
 "icon-192.png": "ba4e695fdd2d6791352df87057c35f640b141e7e2756f709da43dbeebdb5b7cf",
 "icon-512.png": "d1371148ac951249a088d8debeef21491cdbe4931adc91a06ac5366a43448040",
 "icon-maskable.png": "7d57cec40549904e45ee65844f814de31900459dcf0593da74028c20e37ccf8c",
 "index.html": "0698d84cb846f480d3ff489fb864fc34d3de92886269ca023e623fb60ca0da27",
 "life.css": "ea9bcdb212c79dec9a14afc2e9bb56e2a7352c367d20df73a69e15282edfad83",
 "manifest.webmanifest": "10d5aaae3b73a8e10410347c1773e17aa60dcd9d940e0c87d85a1b98229db147",
 "merge.js": "4c8c66197ef3b93c7f06a7e227dc487beca3542241f31127d555a34a196d935d",
 "onest-cyrillic-ext-wght-normal.woff2": "1c1ed2f3d83ad6d60dab0ecab8629f6bdb8ec062821908013176638ede5ec1a6",
 "onest-cyrillic-wght-normal.woff2": "264bbdbc32eb9e7457aa4b8b6b102e160b42162c5ac144aa392a4936df079f0f",
 "onest-latin-ext-wght-normal.woff2": "67164fcd40cc20d990dc627be4226308e01618eb714f86addf88b1f97a753384",
 "onest-latin-wght-normal.woff2": "5e32fe94a818094fd1c74d956d93967190065825ffeb840f481c5c3c33607a29",
 "qrcode.js": "18ae399f81182bc9de916e9c77b195df20cc58d6f2d55a62b085a299f1bf1780",
 "ranks.js": "42b0ae88584c124aa6616f917ef8da0f083a5ace02836eaca1faf9ba449047d8",
 "setup.js": "b0c805c93de6ac6ce1725feee23e821cafd417fbf16c2ad965060495a2fe2225",
 "sleep.js": "c96d0cf010454186eaf7ec3a36363bcbe6e0ba4992ff9323fd89a92ee53c7d37",
 "sprite.svg": "0e5b9ff9064ad3bfd0646486a92ad5f494cb5979dfb6dce112da619bde582eea",
 "sql-wasm.js": "694ca5b36aa3e6e71f417819d7df390b65343665fcfa5c69015ca33d93d291b3",
 "sql-wasm.wasm": "0734155c83e493983d1f2ff5b09a4fab6e35a32e9449c7e4e545756439f62d73",
 "store.js": "ebf09596a66029d18d8938a689211cbc8bfd29468d5235afeb8dde9c81019ff4",
 "transfer.js": "9e79e1538f618d776c7de7d3d49b99d1cf5fde2d2605f1fce03d4ac660093266",
 "ui.js": "16f4e2d560a2ad1d36d6531528ce4cce819c13221ae0331f9f6a1a59e1fe6cc7",
 "view-areas.js": "9d5899bf4883bde7db0babab8df203d78eb69b483820e8347e03bf50c9284fe6",
 "view-calendar.js": "ab6a65d9f0740b151fedf704f40d9309e3d4fa1d6812c099d51f3dde71fae2c3",
 "view-goals.js": "191381efd763e36678b0aa800805b0a242377b49a8ed5d4b86fa2b1b55ec4cbc",
 "view-habits.js": "b44f1c80ec0875e7b75e9735d1dfd7c5ef96bce4f3f7b85b38a1c0f6148c6447",
 "view-history.js": "36f2ce90ae53f99ce7dc83f29d0d4e4ca5b253a1bf9225f642e510d1e5d6170c",
 "view-lists.js": "fcb3418adb6e074033fc50e3a9bf79bdac74cbfbbc6754722a476e6651505710",
 "view-settings.js": "6eb5964a53c5bfbae9f89a1a1bae43b9a5610d52967d0f6d98cb765d908b9b62",
 "view-today.js": "e67d60ca1b54159a89edd47dfde9f35d083ec4e9c661f836d0d37f574118853e"
};
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
// Новая версия ставится, только если все файлы скачались и совпали. Иначе остаётся старая, попробуем позже.
async function install() {
  const cache = await caches.open(CACHE);
  await Promise.all(Object.entries(FILES).map(async ([path, sum]) => {
    const res = await fetch(`${path}?v=${VERSION}`, { cache: 'reload' }), body = await res.arrayBuffer();
    if (!res.ok || hex(await crypto.subtle.digest('SHA-256', body)) !== sum) throw new Error(`${path} ещё не обновился`);
    await cache.put(path, new Response(body, { headers: { 'Content-Type': res.headers.get('Content-Type') || '' } }));
  }));
}
self.addEventListener('install', (e) => e.waitUntil(install().then(() => self.skipWaiting(), async (err) => { await caches.delete(CACHE); throw err; })));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('life-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url), root = new URL('./', self.location).href;
  if (e.request.method !== 'GET' || !url.href.startsWith(root)) return; // запросы к GitHub сюда не попадают и не хранятся
  const path = url.origin + url.pathname === root ? 'index.html' : (url.origin + url.pathname).slice(root.length);
  if (path in FILES) e.respondWith(caches.open(CACHE).then((c) => c.match(path)).then((r) => r || fetch(e.request)));
});
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then((l) => (l[0] ? l[0].focus() : self.clients.openWindow('./')))); });
