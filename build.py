"""Собирает sw.js: список файлов с контрольными суммами. Новая сумма = новая версия у всех устройств."""
import hashlib, json, sys
from pathlib import Path
web = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent)
skip = {"sw.js", "build.py", "README.md", ".nojekyll"}
files = {p.relative_to(web).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(web.rglob("*")) if p.is_file() and p.name not in skip and "LICENSE" not in p.name}
version = hashlib.sha256(json.dumps(files).encode()).hexdigest()[:12]
(web / "sw.js").write_text(f"""// Создан автоматически (build.py). Приложение целиком лежит на устройстве и открывается без интернета.
const VERSION = '{version}', CACHE = `life-${{VERSION}}`;
const FILES = {json.dumps(files, indent=1)};
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
// Новая версия ставится, только если все файлы скачались и совпали. Иначе остаётся старая, попробуем позже.
async function install() {{
  const cache = await caches.open(CACHE);
  await Promise.all(Object.entries(FILES).map(async ([path, sum]) => {{
    const res = await fetch(`${{path}}?v=${{VERSION}}`, {{ cache: 'reload' }}), body = await res.arrayBuffer();
    if (!res.ok || hex(await crypto.subtle.digest('SHA-256', body)) !== sum) throw new Error(`${{path}} ещё не обновился`);
    await cache.put(path, new Response(body, {{ headers: {{ 'Content-Type': res.headers.get('Content-Type') || '' }} }}));
  }}));
}}
self.addEventListener('install', (e) => e.waitUntil(install().then(() => self.skipWaiting(), async (err) => {{ await caches.delete(CACHE); throw err; }})));
self.addEventListener('activate', (e) => e.waitUntil((async () => {{
  for (const k of await caches.keys()) if (k.startsWith('life-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
}})()));
self.addEventListener('fetch', (e) => {{
  const url = new URL(e.request.url), root = new URL('./', self.location).href;
  if (e.request.method !== 'GET' || !url.href.startsWith(root)) return; // запросы к GitHub сюда не попадают и не хранятся
  const path = url.origin + url.pathname === root ? 'index.html' : (url.origin + url.pathname).slice(root.length);
  if (path in FILES) e.respondWith(caches.open(CACHE).then((c) => c.match(path)).then((r) => r || fetch(e.request)));
}});
self.addEventListener('notificationclick', (e) => {{ e.notification.close(); e.waitUntil(self.clients.matchAll({{ type: 'window' }}).then((l) => (l[0] ? l[0].focus() : self.clients.openWindow('./')))); }});
""", encoding="utf-8")
print(version, len(files), "файлов")
