// Создан автоматически (build.py). Приложение целиком лежит на устройстве и открывается без интернета.
const VERSION = '5af0234f8378', CACHE = `life-${VERSION}`;
const FILES = {
 "api.js": "2532e09d743da74e440a6e6bc0350c9e0e65dd9af663c71dbb0e860b281d2f18",
 "app.js": "2c2eae45b9c8959faef07b338d824796db319c15d509ba64bddcafc1282502f0",
 "apple-touch-icon.png": "82296b8d47a2ffdbb7a3204b95a86abb0188b36e7e84992b63b6c8965b5fd5db",
 "backend.js": "48644c4883d5842e15fb4e81fb65a358cbed59de6c4e0db16a7b7e2e5bc27fab",
 "crypto.js": "f1493231847af2822ff3ed0277bf9e0ff414c0b8c3fda6889549fe79f6a8258d",
 "devices.js": "6348562fc7a04cf29bec3220bb3a3ae5d8e4a34063c25c5830a0b60079907ee3",
 "favicon.png": "34d60634b880a06fcef64700e3a5ee5334de5eef250de0874aa94d96fc693f12",
 "forms.js": "3fce684561c691cff2e3aaf4945933523e4b92a38db6ff5494fe6c50498fa48a",
 "github.js": "c9ef4611e7634673073d187637bf05f73f0f966c3ac4162a1386a2f69751df30",
 "habits.js": "8d001e14c8b5f1a6c9b6cf5e2641bc3bae09d7b67c119d57778f632aea7b3c01",
 "icon-192.png": "ba4e695fdd2d6791352df87057c35f640b141e7e2756f709da43dbeebdb5b7cf",
 "icon-512.png": "d1371148ac951249a088d8debeef21491cdbe4931adc91a06ac5366a43448040",
 "icon-maskable.png": "7d57cec40549904e45ee65844f814de31900459dcf0593da74028c20e37ccf8c",
 "index.html": "92135e2fa910069aabef12dd723a5c8b06dbd136620dcac667f4f0d2cef4490d",
 "life.css": "b78750c3700cabb776aca21c77867000c56b69121bbf495a680022f77b25318f",
 "logo-autumn.svg": "9563c7bd4ee249054dac75e0d1d0df413199122630aba1a353554f9c070cc5af",
 "logo-spring.svg": "174004794c85dc8ddba61705ccbb21895cf802613837fd88af23604e883d7b5e",
 "logo-summer.svg": "22cd62f62b814e62f08744bbfdf78e0839cbb51395ac3c32bad098b5e241032c",
 "logo-winter.svg": "0b397b9e74d2df4df9b83e57d86ca759ad7ae20baed70e43e24fac56ba95e4ce",
 "manifest.webmanifest": "10d5aaae3b73a8e10410347c1773e17aa60dcd9d940e0c87d85a1b98229db147",
 "media.js": "603e4a90332ac1a0c0743ea5a75af8b541034a3b36091799ad37ff6f1bf07d35",
 "merge.js": "4c8c66197ef3b93c7f06a7e227dc487beca3542241f31127d555a34a196d935d",
 "music.js": "837ead34cc3a427d0dfd8fca9898bc0bc0b7c3f997e15130fd1b9d493b52bb69",
 "onest-cyrillic-ext-wght-normal.woff2": "1c1ed2f3d83ad6d60dab0ecab8629f6bdb8ec062821908013176638ede5ec1a6",
 "onest-cyrillic-wght-normal.woff2": "264bbdbc32eb9e7457aa4b8b6b102e160b42162c5ac144aa392a4936df079f0f",
 "onest-latin-ext-wght-normal.woff2": "67164fcd40cc20d990dc627be4226308e01618eb714f86addf88b1f97a753384",
 "onest-latin-wght-normal.woff2": "5e32fe94a818094fd1c74d956d93967190065825ffeb840f481c5c3c33607a29",
 "pings.js": "b9e7366060010856cc545cd04112d9daeb9b98b91b9271b806dbe05d5d7fb5b5",
 "plot.js": "50f5d0dfd0325febbd7a54c65ce802f1ef9b366f6eee604017b535f363ded08c",
 "qrcode.js": "18ae399f81182bc9de916e9c77b195df20cc58d6f2d55a62b085a299f1bf1780",
 "ranks.js": "96569420188176a2cb402ec07eb661de898d074a947702b86421b75f75d90e0c",
 "scene-autumn.svg": "d5454aecf95a3428110156c0dc3e95506829cc3966b62eafafafe2a0ad7b7b71",
 "scene-spring.svg": "23cbf68147c3cec7591d2f5ff5e21a94a5664269f611b7db94f8e18fd88ede56",
 "scene-summer.svg": "036dbc6e83eb8417987e962778105c5aa773d695925687ac71496bcdffda0f4c",
 "scene-winter.svg": "ca175ac71c1ef62f2583c430e505ca7b6db6caa4439f97bb5eb2ad3bc8270517",
 "scene.js": "a0bfd4a0c341b2cd94555181687bd5fb6ae0b00bae7042209a1ed69ed8333570",
 "setup.js": "b0c805c93de6ac6ce1725feee23e821cafd417fbf16c2ad965060495a2fe2225",
 "sleep.js": "c96d0cf010454186eaf7ec3a36363bcbe6e0ba4992ff9323fd89a92ee53c7d37",
 "sprite.svg": "91fba597120840aa85972f01ee01278a5063cbc44e292c3ffca7c25f98ff0a65",
 "sql-wasm.js": "694ca5b36aa3e6e71f417819d7df390b65343665fcfa5c69015ca33d93d291b3",
 "sql-wasm.wasm": "0734155c83e493983d1f2ff5b09a4fab6e35a32e9449c7e4e545756439f62d73",
 "steps.js": "0bbe3eb4aeaa9a22aff2a0f41018daba5964037f923de09d1d7996a209881ec4",
 "store.js": "c6b0a2f840cecadd64016ed6f5f6c6369afb5692d5d44a1f35f64ae794607c4f",
 "stuff.js": "3f895f8d2e6875404cd7a39ff61a13511859b7a53ddb54b23ae80faac0560ce8",
 "took.js": "a0c1bfd480d56b7b83dfdcec70a5dd4227f5faafeb4215b8cabd3b75df3da8d2",
 "transfer.js": "4afd1b353f22ae09b115a9fbd8140c273d073b822d0ca3a11de25f7218262ac8",
 "ui.js": "43c361d110f7cefec239a224ace8068cb6d3d1f62edfd2a110af9caf0d687680",
 "view-areas.js": "d77192f11280c0a51d8fbc1e6e52485ee5f8ee19d320135f80511ce7a9f0f2b9",
 "view-calendar.js": "796ff2b4ea08f996f45b13a16f134f59ac65209bedcf089fd38a24141c2ed9e1",
 "view-folder.js": "13da2aa45e595063e891c98acff704576df53b4075608048946f3f3b69b97cf6",
 "view-goals.js": "191381efd763e36678b0aa800805b0a242377b49a8ed5d4b86fa2b1b55ec4cbc",
 "view-gym.js": "0fa0d295446cd5248386023eedebe91176b530a6fcc9f3cc95a8622f6be8c7c5",
 "view-habits.js": "b44f1c80ec0875e7b75e9735d1dfd7c5ef96bce4f3f7b85b38a1c0f6148c6447",
 "view-history.js": "5bb6e7995c31b6d6e3fbd0f6ae584c76e77ed0933a1cd6c167045838705691f2",
 "view-lists.js": "2d99b28bfcb691e27f45e75222b801d7764f5fd1d8cb6116b589759d9795bf88",
 "view-settings.js": "5cbfc0663b3583de810e05cd7a70c01375686f1d6703c09eabb6bf15a1e190ec",
 "view-thoughts.js": "08abddb1f8d434fc47ccc182316e3b112f5b416ee68f188a0164e9610ec47142",
 "view-today.js": "dac2a7f38d1cefcf78c705f8c3951ea4c0e53185192fcd903205c713a950a650"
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
