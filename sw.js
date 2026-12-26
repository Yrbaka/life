// Создан автоматически (build.py). Приложение целиком лежит на устройстве и открывается без интернета.
const VERSION = 'e4f89ba1328b', CACHE = `life-${VERSION}`;
const FILES = {
 "css/life.css": "7f1b8122f6de921a04aaf93a0e73475f33930830fd450c843229531ca0ebc034",
 "fonts/onest-cyrillic-ext-wght-normal.woff2": "1c1ed2f3d83ad6d60dab0ecab8629f6bdb8ec062821908013176638ede5ec1a6",
 "fonts/onest-cyrillic-wght-normal.woff2": "264bbdbc32eb9e7457aa4b8b6b102e160b42162c5ac144aa392a4936df079f0f",
 "fonts/onest-latin-ext-wght-normal.woff2": "67164fcd40cc20d990dc627be4226308e01618eb714f86addf88b1f97a753384",
 "fonts/onest-latin-wght-normal.woff2": "5e32fe94a818094fd1c74d956d93967190065825ffeb840f481c5c3c33607a29",
 "icons/apple-touch-icon.png": "82296b8d47a2ffdbb7a3204b95a86abb0188b36e7e84992b63b6c8965b5fd5db",
 "icons/favicon.png": "34d60634b880a06fcef64700e3a5ee5334de5eef250de0874aa94d96fc693f12",
 "icons/icon-192.png": "ba4e695fdd2d6791352df87057c35f640b141e7e2756f709da43dbeebdb5b7cf",
 "icons/icon-512.png": "d1371148ac951249a088d8debeef21491cdbe4931adc91a06ac5366a43448040",
 "icons/icon-maskable.png": "7d57cec40549904e45ee65844f814de31900459dcf0593da74028c20e37ccf8c",
 "icons/sprite.svg": "0e5b9ff9064ad3bfd0646486a92ad5f494cb5979dfb6dce112da619bde582eea",
 "index.html": "e2684ac85e5f5c835fc64abafa8e82eb8107db50b2d18e50c0262ee3259230f5",
 "js/api.js": "2532e09d743da74e440a6e6bc0350c9e0e65dd9af663c71dbb0e860b281d2f18",
 "js/app.js": "3417888eb355f0aa0920b30af0e6ca6e5a24140504b3fc26d8d5240f919bb374",
 "js/backend.js": "ff6e85d326b2f92b52105201c036da0b3a3c57dd1cdb91f63a92facce1e9f477",
 "js/crypto.js": "711457a292392473c680980991d201a8bc2a9388773adb156305b76383ff7b42",
 "js/forms.js": "9a9c1497717bc140b143d65a2479b12734759493279ce85a625115b1c1062dc1",
 "js/github.js": "21fbac0d714ae4df03aadb668d03880fa486733e2f1e0c2dad371157ab88a5e2",
 "js/habits.js": "8d001e14c8b5f1a6c9b6cf5e2641bc3bae09d7b67c119d57778f632aea7b3c01",
 "js/merge.js": "4c8c66197ef3b93c7f06a7e227dc487beca3542241f31127d555a34a196d935d",
 "js/ranks.js": "42b0ae88584c124aa6616f917ef8da0f083a5ace02836eaca1faf9ba449047d8",
 "js/setup.js": "444ca750f412868771a88bbfb94d0d5fd4cc5345dfbd461e4db378fde40f87d6",
 "js/sleep.js": "c96d0cf010454186eaf7ec3a36363bcbe6e0ba4992ff9323fd89a92ee53c7d37",
 "js/store.js": "aca4527a66785caa4bc079d05ec4c7fa7483be83dce768f681b211416ec3c3d1",
 "js/transfer.js": "9c8be27a1b4edee99373b74be409e0a3aa0d08591e8368eb4d91da327f4486dd",
 "js/ui.js": "38d291d45c116f6a7540abd18ccc627338322bea957f14e92122ba5c3e9a556a",
 "js/views/areas.js": "d2a24ed32773e4ecec075075da90af0a9effa1bc09c0cfd2d74ccdaaf6aed48f",
 "js/views/calendar.js": "5ad15d203881f775cadd5740d62cc2290e96e8bdd04dbeaedf65732ff48192a6",
 "js/views/goals.js": "af96a8a93df28876df5db01781f524bc3547b9cea52190d500ed3b8ead9cc394",
 "js/views/habits.js": "a9b187d80d1573ef0023025e98277623356da8b4a338b68ab284c94812cda991",
 "js/views/history.js": "354fe0a0a45d253583b0f41138c33d1e46bd73558b66e8f852479cd8b006035d",
 "js/views/lists.js": "24d2b772d0b8c1c694387a6dc41e03672c7a422a66bc886698e3a47f5e369bc0",
 "js/views/settings.js": "bbf6e954089bd5cbb4265342d5199d63004d694c6389df16b7eedba2a0f08cd6",
 "js/views/today.js": "8778678d18091b585b8c1336517b42346b01ddc538701fcc925ea079134c8402",
 "manifest.webmanifest": "4eb9057860e017d26f58034f6ac7673e2ef890915d3299775ea088c9b22fa992",
 "vendor/qrcode.js": "18ae399f81182bc9de916e9c77b195df20cc58d6f2d55a62b085a299f1bf1780",
 "vendor/sql-wasm.js": "694ca5b36aa3e6e71f417819d7df390b65343665fcfa5c69015ca33d93d291b3",
 "vendor/sql-wasm.wasm": "0734155c83e493983d1f2ff5b09a4fab6e35a32e9449c7e4e545756439f62d73"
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
