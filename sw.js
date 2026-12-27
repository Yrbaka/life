// Создан автоматически (build.py). Приложение целиком лежит на устройстве и открывается без интернета.
const VERSION = '95f1be713fb9', CACHE = `life-${VERSION}`;
const FILES = {
 "api.js": "2532e09d743da74e440a6e6bc0350c9e0e65dd9af663c71dbb0e860b281d2f18",
 "app.js": "0ed21593b957deee27a12d1d2168b78a3c8dadb0831922b04e7fdfbc50b3cd1b",
 "apple-touch-icon.png": "82296b8d47a2ffdbb7a3204b95a86abb0188b36e7e84992b63b6c8965b5fd5db",
 "backend.js": "085927458080a65e9628651367dd1a6c13fcb88c9bf33b85721397162f17e5d2",
 "crypto.js": "f1493231847af2822ff3ed0277bf9e0ff414c0b8c3fda6889549fe79f6a8258d",
 "devices.js": "6348562fc7a04cf29bec3220bb3a3ae5d8e4a34063c25c5830a0b60079907ee3",
 "favicon.png": "34d60634b880a06fcef64700e3a5ee5334de5eef250de0874aa94d96fc693f12",
 "forms.js": "a4e764e3af2034804fd09091f3fde98567d63825d15ce74374a4f0214d2bc7dc",
 "github.js": "c9ef4611e7634673073d187637bf05f73f0f966c3ac4162a1386a2f69751df30",
 "habits.js": "8d001e14c8b5f1a6c9b6cf5e2641bc3bae09d7b67c119d57778f632aea7b3c01",
 "icon-192.png": "ba4e695fdd2d6791352df87057c35f640b141e7e2756f709da43dbeebdb5b7cf",
 "icon-512.png": "d1371148ac951249a088d8debeef21491cdbe4931adc91a06ac5366a43448040",
 "icon-maskable.png": "7d57cec40549904e45ee65844f814de31900459dcf0593da74028c20e37ccf8c",
 "index.html": "d0f5afec31bf036870539898ca0aac56b702befd971814c107e881822274c4a9",
 "life.css": "c4c411f61aac203be8f8d1ca67f51601e973ac2fb6a40e1f4d5c6cec98957f6d",
 "logo-autumn.svg": "9563c7bd4ee249054dac75e0d1d0df413199122630aba1a353554f9c070cc5af",
 "logo-spring.svg": "174004794c85dc8ddba61705ccbb21895cf802613837fd88af23604e883d7b5e",
 "logo-summer.svg": "22cd62f62b814e62f08744bbfdf78e0839cbb51395ac3c32bad098b5e241032c",
 "logo-winter.svg": "0b397b9e74d2df4df9b83e57d86ca759ad7ae20baed70e43e24fac56ba95e4ce",
 "manifest.webmanifest": "10d5aaae3b73a8e10410347c1773e17aa60dcd9d940e0c87d85a1b98229db147",
 "media.js": "dc585f74b3ca225dba59cab8ff6ac1a2be5795f77ad2c034a146070c0c104afa",
 "merge.js": "4c8c66197ef3b93c7f06a7e227dc487beca3542241f31127d555a34a196d935d",
 "onest-cyrillic-ext-wght-normal.woff2": "1c1ed2f3d83ad6d60dab0ecab8629f6bdb8ec062821908013176638ede5ec1a6",
 "onest-cyrillic-wght-normal.woff2": "264bbdbc32eb9e7457aa4b8b6b102e160b42162c5ac144aa392a4936df079f0f",
 "onest-latin-ext-wght-normal.woff2": "67164fcd40cc20d990dc627be4226308e01618eb714f86addf88b1f97a753384",
 "onest-latin-wght-normal.woff2": "5e32fe94a818094fd1c74d956d93967190065825ffeb840f481c5c3c33607a29",
 "plot.js": "942b293c34e6fa62ea2297de8ebc3eeb86512d07ba4a105d4774028c1252665e",
 "qrcode.js": "18ae399f81182bc9de916e9c77b195df20cc58d6f2d55a62b085a299f1bf1780",
 "ranks.js": "96569420188176a2cb402ec07eb661de898d074a947702b86421b75f75d90e0c",
 "scene-autumn.svg": "d5454aecf95a3428110156c0dc3e95506829cc3966b62eafafafe2a0ad7b7b71",
 "scene-spring.svg": "23cbf68147c3cec7591d2f5ff5e21a94a5664269f611b7db94f8e18fd88ede56",
 "scene-summer.svg": "036dbc6e83eb8417987e962778105c5aa773d695925687ac71496bcdffda0f4c",
 "scene-winter.svg": "ca175ac71c1ef62f2583c430e505ca7b6db6caa4439f97bb5eb2ad3bc8270517",
 "scene.js": "a0bfd4a0c341b2cd94555181687bd5fb6ae0b00bae7042209a1ed69ed8333570",
 "setup.js": "b0c805c93de6ac6ce1725feee23e821cafd417fbf16c2ad965060495a2fe2225",
 "sleep.js": "c96d0cf010454186eaf7ec3a36363bcbe6e0ba4992ff9323fd89a92ee53c7d37",
 "sprite.svg": "5ab6dcc6cb424e8a0cb9d3b2996ec88370bbab0b43fde01e82253216418a74b3",
 "sql-wasm.js": "694ca5b36aa3e6e71f417819d7df390b65343665fcfa5c69015ca33d93d291b3",
 "sql-wasm.wasm": "0734155c83e493983d1f2ff5b09a4fab6e35a32e9449c7e4e545756439f62d73",
 "store.js": "94de65e4aa0ee8a9b8b7d957dbbd786ef393390224c1cbd1e385672d25a220e0",
 "transfer.js": "9e79e1538f618d776c7de7d3d49b99d1cf5fde2d2605f1fce03d4ac660093266",
 "ui.js": "62bd4ba818190e51eb0fcd5e9a359ebd0c6a490ee3d8c04d33f7bb700e029655",
 "view-areas.js": "5e76238254672248f325f7ec2542e792ad3f4df74cf67565273594b04d930a1a",
 "view-calendar.js": "ab6a65d9f0740b151fedf704f40d9309e3d4fa1d6812c099d51f3dde71fae2c3",
 "view-folder.js": "01b8d8b0d1f19c21bd24e0a459d3b89a292bdf6088ec60e0e192922bb2a126e4",
 "view-goals.js": "191381efd763e36678b0aa800805b0a242377b49a8ed5d4b86fa2b1b55ec4cbc",
 "view-gym.js": "aac0ffaf4e0ff5691552447fde2db7f405de5bb2542e38f7c0125209407e4f88",
 "view-habits.js": "b44f1c80ec0875e7b75e9735d1dfd7c5ef96bce4f3f7b85b38a1c0f6148c6447",
 "view-history.js": "e0761c10b59bfc4f1258f54d2c55cea2fbef86f8d9700b3257e4f8c70a8210e1",
 "view-lists.js": "d2d9bf381adb509044ced66184453d813a89fbfbfcdd6811563c698e7a8799c8",
 "view-settings.js": "f02658b13ab386da4d2f74f99463ba7d0d22a64974c88ee094b0ffa3ee526d71",
 "view-today.js": "8cc667f8fcefcab77818e281082c4c960a537cbb9292a5d746de1d9780e7e43f"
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
