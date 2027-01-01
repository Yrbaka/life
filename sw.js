// Создан автоматически (build.py). Приложение целиком лежит на устройстве и открывается без интернета.
const VERSION = '822645a42764', CACHE = `life-${VERSION}`;
const FILES = {
 "api.js": "2532e09d743da74e440a6e6bc0350c9e0e65dd9af663c71dbb0e860b281d2f18",
 "app.js": "acea541e4077f9d8fe9aad0de71034a7657fba76f70626583698c0c6ecada9c9",
 "apple-touch-icon.png": "82296b8d47a2ffdbb7a3204b95a86abb0188b36e7e84992b63b6c8965b5fd5db",
 "backend.js": "3ee6f76cf9617d152393cc3378e0e5ffffed1d9d49f6ffb244b190de0e196163",
 "crypto.js": "f1493231847af2822ff3ed0277bf9e0ff414c0b8c3fda6889549fe79f6a8258d",
 "devices.js": "6348562fc7a04cf29bec3220bb3a3ae5d8e4a34063c25c5830a0b60079907ee3",
 "draw.js": "172fa399dc95439598eb940d668cb89b07fc05106fa16616d560291d8a2a209d",
 "favicon.png": "34d60634b880a06fcef64700e3a5ee5334de5eef250de0874aa94d96fc693f12",
 "forms.js": "3129ca0cbcc571fb8efd4b5f423bdb1bbc5dcfd934ab1992f3151faf6dcc4a74",
 "github.js": "4f82960b1fa237ea5c4336a6eb8634dde6d346b8141e9b7ccc62de716b6407ba",
 "habits.js": "8d001e14c8b5f1a6c9b6cf5e2641bc3bae09d7b67c119d57778f632aea7b3c01",
 "icon-192.png": "ba4e695fdd2d6791352df87057c35f640b141e7e2756f709da43dbeebdb5b7cf",
 "icon-512.png": "d1371148ac951249a088d8debeef21491cdbe4931adc91a06ac5366a43448040",
 "icon-maskable.png": "7d57cec40549904e45ee65844f814de31900459dcf0593da74028c20e37ccf8c",
 "index.html": "1e4820362a74ac5ea0d31eaf494ea3e8e9ea5737e214479b2ef0caa147212501",
 "life.css": "423b37561c13ceb2a9894065e7663162c9bf966388e4b21cdb8da853c6606f0e",
 "logo-autumn.svg": "9563c7bd4ee249054dac75e0d1d0df413199122630aba1a353554f9c070cc5af",
 "logo-spring.svg": "174004794c85dc8ddba61705ccbb21895cf802613837fd88af23604e883d7b5e",
 "logo-summer.svg": "22cd62f62b814e62f08744bbfdf78e0839cbb51395ac3c32bad098b5e241032c",
 "logo-winter.svg": "0b397b9e74d2df4df9b83e57d86ca759ad7ae20baed70e43e24fac56ba95e4ce",
 "manifest.webmanifest": "10d5aaae3b73a8e10410347c1773e17aa60dcd9d940e0c87d85a1b98229db147",
 "media.js": "5aacf3423e6b9f2c35bb8ba5e3a315983b95846255e6c3709354d186ca5795fe",
 "merge.js": "4c8c66197ef3b93c7f06a7e227dc487beca3542241f31127d555a34a196d935d",
 "music.js": "837ead34cc3a427d0dfd8fca9898bc0bc0b7c3f997e15130fd1b9d493b52bb69",
 "onest-cyrillic-ext-wght-normal.woff2": "1c1ed2f3d83ad6d60dab0ecab8629f6bdb8ec062821908013176638ede5ec1a6",
 "onest-cyrillic-wght-normal.woff2": "264bbdbc32eb9e7457aa4b8b6b102e160b42162c5ac144aa392a4936df079f0f",
 "onest-latin-ext-wght-normal.woff2": "67164fcd40cc20d990dc627be4226308e01618eb714f86addf88b1f97a753384",
 "onest-latin-wght-normal.woff2": "5e32fe94a818094fd1c74d956d93967190065825ffeb840f481c5c3c33607a29",
 "page.js": "c2526a504d3b397dc9ea3819272055344c7a7637a7dcc91e68bd4faa76dbe0b2",
 "pings.js": "54cc21d0ca51df24e1c93b339afc8ce9bfef263749283e38e8380b8f90fcbd95",
 "plot.js": "8686d9ecf662cfe62919d1ba4298b44ad0c776c2e6702e8134049fed62e2c293",
 "praise.js": "d1e00a736757e7c5b8150368e5fc82b1c292da74b9b56e50fa1b375cf0c1b56b",
 "qrcode.js": "18ae399f81182bc9de916e9c77b195df20cc58d6f2d55a62b085a299f1bf1780",
 "ranks.js": "17d091f7bb4ba749195d78c4b71885ddba054e62817b185506352b976e70c8db",
 "review.js": "da24342da9732b4ee403db3d720afe7eb6a0a4da79a01214d9b18e3f6176982c",
 "scene-autumn.svg": "d5454aecf95a3428110156c0dc3e95506829cc3966b62eafafafe2a0ad7b7b71",
 "scene-spring.svg": "23cbf68147c3cec7591d2f5ff5e21a94a5664269f611b7db94f8e18fd88ede56",
 "scene-summer.svg": "036dbc6e83eb8417987e962778105c5aa773d695925687ac71496bcdffda0f4c",
 "scene-winter.svg": "ca175ac71c1ef62f2583c430e505ca7b6db6caa4439f97bb5eb2ad3bc8270517",
 "scene.js": "a0bfd4a0c341b2cd94555181687bd5fb6ae0b00bae7042209a1ed69ed8333570",
 "setup.js": "b0c805c93de6ac6ce1725feee23e821cafd417fbf16c2ad965060495a2fe2225",
 "sleep.js": "c96d0cf010454186eaf7ec3a36363bcbe6e0ba4992ff9323fd89a92ee53c7d37",
 "sprite.svg": "bf3db6cad46b8640ea8f056d51068e41b9c6f97e6dd4edb553a8ae86562e53da",
 "sql-wasm.js": "694ca5b36aa3e6e71f417819d7df390b65343665fcfa5c69015ca33d93d291b3",
 "sql-wasm.wasm": "0734155c83e493983d1f2ff5b09a4fab6e35a32e9449c7e4e545756439f62d73",
 "steps.js": "0bbe3eb4aeaa9a22aff2a0f41018daba5964037f923de09d1d7996a209881ec4",
 "store.js": "bcdf9eb070407d6d8640ed96d71b1f1f13068ddbb85ae720bd92537c5c91876e",
 "stuff.js": "fa92691a4200bbdc959f661c290ea26a1bb49fbe740f98ada24d8b9c1c7923a6",
 "telegram.js": "686652a53892060e5ab53cffa65684b8589147a19ab24489a469be1b4f40bf4a",
 "took.js": "a0c1bfd480d56b7b83dfdcec70a5dd4227f5faafeb4215b8cabd3b75df3da8d2",
 "train.js": "8260119d8c157c84d13cfb5447216b9e9abed6704b8b8f1396e5b46beba81dc7",
 "transfer.js": "06b02286fafd12e16c3a8c5fd6a1d5daa093b25d87bed55a8d9cafc576ae432b",
 "ui.js": "f929d90b3d081887ba57bbf5e3ddc97a91e37664e32a5db48033eb0a797c7c81",
 "view-areas.js": "bd980c0c355394cb60016ba777885d76df1d28aac4b2aa960db2cdc967e84d5e",
 "view-calendar.js": "796ff2b4ea08f996f45b13a16f134f59ac65209bedcf089fd38a24141c2ed9e1",
 "view-folder.js": "13da2aa45e595063e891c98acff704576df53b4075608048946f3f3b69b97cf6",
 "view-goals.js": "d8cc51cd98551f2454f1dfa1c552cd59280e34040bf4494d49f39a9557fdb7b5",
 "view-gym.js": "ca7a32c39258dba5950034ff04241f1cc9bcda8dc38c5ae59b923bd617521e0e",
 "view-habits.js": "b44f1c80ec0875e7b75e9735d1dfd7c5ef96bce4f3f7b85b38a1c0f6148c6447",
 "view-history.js": "f815a9e68301f0ee0cd4db97c5f02e2d6f8b33a121869848742d14379438cdc0",
 "view-lists.js": "2d99b28bfcb691e27f45e75222b801d7764f5fd1d8cb6116b589759d9795bf88",
 "view-settings.js": "2720fa1274753100e6014d3025863f97c4b1a210cdd1521eeb620f6c9e175f6f",
 "view-thoughts.js": "d0ab82b7e81667ba01237d3edebd262597f051d6ef28dfdf23c658e643032abe",
 "view-today.js": "40cb761542d358c74d4dea3b39efb586129975fe4ac171da0d60f380e9817817"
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
