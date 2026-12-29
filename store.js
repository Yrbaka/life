// Хранилище на устройстве: IndexedDB с зашифрованными файлами и обмен с GitHub.
// Данные разбиты на файлы по таблицам и месяцам, чтобы не пересылать всё из-за одной галочки.
import { sealBytes, unsealBytes, randomName, seal, unseal, fileName, openVault, newVault, makeInvite, readInvite } from './crypto.js';
import { alive, mergeRow, mergeRows, same } from './merge.js';
import { github } from './github.js';

// ---------- IndexedDB ----------
let idb;
const open = () => idb ||= new Promise((ok, no) => { const r = indexedDB.open('life', 1); r.onupgradeneeded = () => { r.result.createObjectStore('meta'); r.result.createObjectStore('files'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (store, mode, fn) => { const db = await open(); return new Promise((ok, no) => { const x = db.transaction(store, mode), out = fn(x.objectStore(store)); x.oncomplete = () => ok(out?.result); x.onerror = x.onabort = () => no(x.error || new Error('Не получилось записать на устройство')); }); };
const getMeta = (k) => tx('meta', 'readonly', (s) => s.get(k)), putMeta = (k, v) => tx('meta', 'readwrite', (s) => { s.put(v, k); }), delMeta = (k) => tx('meta', 'readwrite', (s) => { s.delete(k); });

// ---------- память ----------
const files = new Map(); // 'plan_items.2026-12' -> { rows, path, sha, dirty }
const cache = new Map(); // таблица -> Map(id -> запись)
let keys = null, conf = null, hub = null, clock = 0;
export const status = { state: 'idle', text: '', at: null };
const listeners = new Set();
let inbox = null; // кто разбирает файлы с шагами
export const onMail = (fn) => { inbox = fn; };
export const onChange = (fn) => listeners.add(fn);
export const touched = () => listeners.forEach((f) => f('data')); // записи поменялись не из экрана, а сами
const say = (state, text = '') => { status.state = state; status.text = text; if (state === 'ok') status.at = new Date(); listeners.forEach((f) => f('status')); };
const tick = () => { clock = Math.max(clock + 1, Date.now()); return clock; };
const see = (rows) => { for (const r of Object.values(rows)) clock = Math.max(clock, r.t, r.d || 0, ...Object.values(r.m || {})); };

// Старые номера из прежней LIFE маленькие, новые строятся из времени создания
let lastId = 0;
export const newId = () => { lastId = Math.max(lastId + 1, Date.now() * 1000 + Math.floor(Math.random() * 1000)); return lastId; };
const BY_KEY = { sleep: (id) => id.slice(0, 4), habit_logs: (id) => id.split('_')[1].slice(0, 7), settings: () => 'all', walk: (id) => id.slice(0, 4), weights: (id) => id.slice(0, 4), ping_logs: (id) => id.split('_')[1].slice(0, 7), devices: () => 'all', medals: (id) => id };
const WHOLE = new Set([...Object.keys(BY_KEY), 'days']); // записи с готовым ключом: два устройства могут создать одну и ту же
const shard = (table, id) => `${table}.${BY_KEY[table] ? BY_KEY[table](String(id)) : id < 1e12 ? `o${Math.floor(id / 400)}` : new Date(id / 1000).toISOString().slice(0, 7)}`;

export function table(name) {
  if (!cache.has(name)) {
    const all = new Map();
    for (const [f, x] of files) if (f.startsWith(`${name}.`)) for (const [id, r] of Object.entries(x.rows)) if (alive(r)) all.set(BY_KEY[name] ? id : Number(id), r.v);
    cache.set(name, all);
  }
  return cache.get(name);
}
async function fileFor(name) { if (!files.has(name)) files.set(name, { rows: {}, path: `d/${await fileName(keys, name)}`, sha: null, dirty: false }); return files.get(name); }
const saveFile = async (name, x) => { const body = await seal(keys, { name, rows: x.rows }, x.path), rev = crypto.randomUUID(); await tx('files', 'readwrite', (s) => { s.put({ body, sha: x.sha, dirty: x.dirty, rev }, x.path); }); x.body = body; x.rev = rev; };
// LIFE может быть открыт в двух вкладках. Перед записью подхватываем то, что сохранила соседняя.
async function catchUp(name, x) {
  const on = await tx('files', 'readonly', (s) => s.get(x.path));
  if (!on || on.rev === x.rev) return false;
  const { rows } = await unseal(keys, on.body, x.path); see(rows);
  x.rows = mergeRows(x.rows, rows); x.sha = on.sha; x.dirty = x.dirty || on.dirty; x.rev = on.rev; x.body = on.body;
  cache.delete(name.split('.')[0]);
  return true;
}
const tabs = typeof BroadcastChannel === 'function' ? new BroadcastChannel('life') : null;
const alone = (fn) => (globalThis.navigator?.locks ? navigator.locks.request('life', fn) : fn());
if (tabs) tabs.onmessage = async ({ data }) => { if (!keys) return; if (data === 'forget') { location.reload(); return; } let changed = false; await lock(async () => { for (const name of data) changed = (await catchUp(name, await fileFor(name))) || changed; }); if (changed) listeners.forEach((f) => f('data')); };

// Изменения: [{ table, id, set: {...} }] или [{ table, id, del: true }]. Сначала на устройство, потом в облако.
let writing = Promise.resolve();
export function write(changes) {
  const job = writing.then(() => alone(async () => {
    const touched = new Map();
    for (const c of changes) {
      const name = shard(c.table, c.id), x = await fileFor(name);
      if (!touched.has(name)) { await catchUp(name, x); touched.set(name, { x, rows: x.rows, dirty: x.dirty }); }
      const old = x.rows[c.id], now = tick();
      const base = c.del ? { v: {}, t: old?.t || now, d: now } : alive(old) && !WHOLE.has(c.table) ? { v: { ...c.set }, t: old.t, m: Object.fromEntries(Object.keys(c.set).map((k) => [k, now])) } : { v: { ...(alive(old) ? old.v : null), ...c.set }, t: now };
      x.rows = { ...x.rows, [c.id]: old ? mergeRow(old, base) : base };
      x.dirty = true;
      cache.delete(c.table);
    }
    try { for (const [name, { x }] of touched) await saveFile(name, x); } catch (e) {
      for (const [name, was] of touched) { was.x.rows = was.rows; was.x.dirty = was.dirty; cache.delete(name.split('.')[0]); }
      throw new Error('Не получилось сохранить на устройстве. Проверь, есть ли свободное место.');
    }
    tabs?.postMessage([...touched.keys()]);
  }));
  writing = job.catch(() => {});
  return job.then(() => { soon(1500); });
}

// ---------- обмен ----------
let timer, busy = null, again = false, wait = 0;
export const soon = (ms) => { clearTimeout(timer); timer = setTimeout(sync, ms); };
export function sync() {
  if (!keys || !hub) return Promise.resolve();
  if (busy) { again = true; return busy; }
  busy = round().then(() => { wait = 0; say('ok'); }, (e) => { wait = Math.min(300000, (wait || 7500) * 2); say(['token', 'missing', 'key'].includes(e.code) ? 'broken' : 'offline', e.message || 'Не получилось, попробую ещё раз'); })
    .finally(() => { busy = null; clearTimeout(timer); timer = setTimeout(sync, again ? 300 : wait || (document.hidden ? 120000 : 8000)); again = false; });
  return busy;
}
// Всё, что есть на этом устройстве, должно лежать и в хранилище. Если там чего-то не хватает (или пропал ключ), возвращаем отсюда.
let looked = false; // хотя бы раз за запуск сверяем список целиком
const keyText = () => JSON.stringify(conf.vault, null, 1);
async function heal(list) {
  const back = {}, sha = list['key.json'];
  if (!sha) back['key.json'] = keyText();
  else if (sha !== conf.keySha) { const there = await hub.read(sha).then(JSON.parse).catch(() => null); if (there?.key === conf.vault.key) { conf = { ...conf, keySha: sha }; await putMeta('conf', conf); } else back['key.json'] = keyText(); }
  for (const x of files.values()) if (x.body && !x.dirty && !(x.path in list)) x.dirty = true;
  const lost = [...table('files').values()].map((f) => `f/${f.blob}`).filter((path) => !(path in list));
  for (const path of lost) await bx('readwrite', (s) => { const q = s.get(path); q.onsuccess = () => { if (q.result?.up) s.put({ ...q.result, up: false }, path); }; });
  looked = true;
  return back;
}
async function round() {
  let eaten = [];
  for (let tries = 0; tries < 6; tries++) {
    const head = await hub.head();
    if (!head) throw new Error('Хранилище пустое, хотя ключ уже был создан');
    const dirty = () => [...files].filter(([, x]) => x.dirty);
    let tree = null, mail = {}, back = {};
    if (!looked || head !== conf.head || dirty().length || eaten.length) {
      if (dirty().length) say('sending');
      const now = await hub.files(head);
      tree = now.tree;
      await remember(now.files);
      mail = Object.fromEntries(Object.entries(now.files).filter(([p]) => p.startsWith('steps/')));
      if (head !== conf.head) await pull(now.files, head);
      back = await heal(now.files); // после pull: значит, наш ключ к этим записям подходит
      // Шаги с айфона приходят открытым файлом: забираем в зашифрованную таблицу, а сам файл убираем
      for (const [path, sha] of Object.entries(mail)) if (inbox && !eaten.includes(path)) { await inbox(await hub.read(sha), path); eaten.push(path); listeners.forEach((f) => f('data')); }
    }
    // Берём на отправку то, что есть сейчас. Что изменится за это время, уйдёт следующим заходом.
    await writing;
    const batch = dirty().map(([name, x]) => ({ name, x, rows: x.rows, body: x.body }));
    const gone = Object.fromEntries(eaten.filter((p) => p in mail).map((p) => [p, null]));
    if (!batch.length && !Object.keys(gone).length && !Object.keys(back).length) return pushBlobs();
    if (!tree) continue; // запись появилась только что: без списка файлов отправлять нельзя, новый набор стёр бы остальные
    try {
      const made = await hub.commit(head, tree, { ...back, ...Object.fromEntries(batch.map((b) => [b.x.path, b.body])) }, gone);
      conf = { ...conf, head: made };
      const now = (await hub.files(made)).files;
      await lock(async () => { for (const b of batch) { await catchUp(b.name, b.x); b.x.sha = now[b.x.path]; if (b.x.rows === b.rows) b.x.dirty = false; await saveFile(b.name, b.x); } });
      await putMeta('conf', conf);
      await remember(now);
      eaten = [];
      if (!dirty().length) return pushBlobs();
    } catch (e) { if (e.code !== 'conflict') throw e; await new Promise((ok) => { setTimeout(ok, 200 + Math.random() * 800); }); }
  }
  throw new Error('Другое устройство сейчас тоже сохраняет, попробую ещё раз');
}
const lock = (fn) => { const job = writing.then(() => alone(fn)); writing = job.catch(() => {}); return job; };
const opened = (path, text) => unseal(keys, text, path).catch(() => { throw Object.assign(new Error('Записи зашифрованы другим ключом. Открой LIFE на устройстве, где всё на месте, подожди минуту и подключи это заново.'), { code: 'key' }); });
async function pull(list, head) {
  const known = new Map([...files].map(([n, x]) => [x.path, x.sha])), need = Object.entries(list).filter(([p, sha]) => p.startsWith('d/') && known.get(p) !== sha);
  const got = [];
  for (let i = 0; i < need.length; i += 6) got.push(...await Promise.all(need.slice(i, i + 6).map(async ([path, sha]) => ({ path, sha, ...(await opened(path, await hub.read(sha))) }))));
  let changed = false, met = false;
  await lock(async () => {
    for (const g of got) {
      const x = await fileFor(g.name); await catchUp(g.name, x);
      const rows = mergeRows(x.rows, g.rows);
      see(g.rows);
      if (!same(rows, x.rows)) { if (g.name.startsWith('devices.')) met = true; else changed = true; cache.delete(g.name.split('.')[0]); }
      x.rows = rows; x.sha = g.sha; x.dirty = !same(rows, g.rows);
      await saveFile(g.name, x);
    }
    conf = { ...conf, head };
    await putMeta('conf', conf);
    tabs?.postMessage(got.map((g) => g.name));
  });
  if (changed) listeners.forEach((f) => f('data'));
  else if (met) listeners.forEach((f) => f('devices'));
}

// ---------- фото и файлы ----------
// Каждый файл шифруется отдельно и лежит в своей базе. На другие устройства скачивается, когда понадобится.
let bdb, remote = {}; // remote: какие файлы уже есть в хранилище, путь -> sha
const openBlobs = () => bdb ||= new Promise((ok, no) => { const r = indexedDB.open('life-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('b'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const bx = async (mode, fn) => { const db = await openBlobs(); return new Promise((ok, no) => { const x = db.transaction('b', mode), out = fn(x.objectStore('b')); x.oncomplete = () => ok(out?.result); x.onerror = x.onabort = () => no(new Error('Не хватает места на устройстве')); }); };
async function remember(list) { remote = Object.fromEntries(Object.entries(list).filter(([p]) => p.startsWith('f/'))); await putMeta('remote', remote); }
export async function putBlob(bytes) {
  const id = randomName(), path = `f/${id}`;
  const data = await sealBytes(keys, bytes, path);
  await bx('readwrite', (s) => { s.put({ data, up: false }, path); });
  soon(1500);
  return id;
}
const urls = new Map();
export function blobUrl(id, mime) {
  if (!urls.has(id)) {
    const job = (async () => {
      const path = `f/${id}`, on = await bx('readonly', (s) => s.get(path));
      let data = on?.data?.length ? on.data : null;
      if (!data) {
        if (!remote[path]) { const head = await hub.head(); if (head) await remember((await hub.files(head)).files); }
        if (!remote[path]) throw new Error('Файл ещё не дошёл с другого устройства');
        data = await hub.bytes(remote[path]);
        await bx('readwrite', (s) => { s.put({ data, up: true }, path); }).catch(() => {});
      }
      return URL.createObjectURL(new Blob([await unsealBytes(keys, data, path)], { type: mime }));
    })();
    urls.set(id, job); job.catch(() => urls.delete(id));
  }
  return urls.get(id);
}
// Удалённый файл исчезает из хранилища не сразу: пару минут его ещё можно вернуть
export async function dropBlobs(ids) { if (ids.length) await putMeta('gone', [...(await getMeta('gone')) || [], ...ids.map((id) => ({ id, at: Date.now() }))]); }
export const uploading = async () => { const [k, v] = await Promise.all([bx('readonly', (s) => s.getAllKeys()), bx('readonly', (s) => s.getAll())]); return k.filter((_, i) => !v[i].up); };
async function pushBlobs() {
  const used = new Set([...table('files').values()].map((f) => `f/${f.blob}`)), gone = (await getMeta('gone')) || [], ripe = gone.filter((g) => Date.now() - g.at > 120000), links = {};
  for (const path of await uploading()) {
    if (!used.has(path)) continue; // файл записан, а строка о нём ещё нет
    say('sending', 'Отправляю файлы');
    links[path] = await hub.upload((await bx('readonly', (s) => s.get(path))).data);
    if (Object.keys(links).length >= 5) break;
  }
  const added = Object.keys(links);
  for (const g of ripe) if (!used.has(`f/${g.id}`)) { await bx('readwrite', (s) => { s.delete(`f/${g.id}`); }); if (remote[`f/${g.id}`]) links[`f/${g.id}`] = null; }
  if (Object.keys(links).length) {
    const head = await hub.head(), now = await hub.files(head);
    if (head !== conf.head) await pull(now.files, head);
    const made = await hub.commit(head, now.tree, {}, Object.fromEntries(Object.entries(links).filter(([p, sha]) => sha || now.files[p])));
    for (const path of added) await bx('readwrite', (s) => { const r = s.get(path); r.onsuccess = () => { if (r.result) s.put({ ...r.result, up: true }, path); }; });
    conf = { ...conf, head: made }; await putMeta('conf', conf);
    await remember({ ...now.files, ...Object.fromEntries(Object.entries(links).filter(([, sha]) => sha)) });
    if (added.length) again = true;
  }
  if (ripe.length) await putMeta('gone', ((await getMeta('gone')) || []).filter((g) => !ripe.some((r) => r.id === g.id)));
}

// ---------- вход ----------
async function load() {
  const paths = await tx('files', 'readonly', (s) => s.getAllKeys()), rows = await tx('files', 'readonly', (s) => s.getAll());
  files.clear(); cache.clear();
  await Promise.all(paths.map(async (path, i) => { const { name, rows: data } = await unseal(keys, rows[i].body, path); see(data); files.set(name, { rows: data, path, sha: rows[i].sha, dirty: rows[i].dirty, body: rows[i].body, rev: rows[i].rev }); }));
}
async function start() {
  hub = github({ ...conf, token: await unseal(keys, conf.token, 'token') }); looked = false;
  await load();
  remote = (await getMeta('remote')) || {};
  navigator.storage?.persist?.().catch(() => {});
}
// 'new' (настроить), 'locked' (нужен пароль) или 'open'
export async function boot() {
  conf = await getMeta('conf');
  if (!conf) return 'new';
  keys = await getMeta('keys');
  if (!keys) return 'locked';
  await start();
  return 'open';
}
export async function unlock(password) { keys = await openVault(password, conf.vault); if (conf.remember) await putMeta('keys', keys); await start(); }
// Мелкие секреты этого устройства, например вход в Spotify. На другие устройства не уходят.
export async function secret(name, value) { if (value === undefined) { const v = await getMeta(`x-${name}`); return v ? unseal(keys, v, `x-${name}`).catch(() => null) : null; } return value === null ? delMeta(`x-${name}`) : putMeta(`x-${name}`, await seal(keys, value, `x-${name}`)); }
export const place = () => ({ owner: conf.owner, repo: conf.repo });
export const remembers = () => conf.remember;
export async function setRemember(on) { conf = { ...conf, remember: on }; await putMeta('conf', conf); if (on) await putMeta('keys', keys); else await delMeta('keys'); }
export const where = () => `${conf.owner}/${conf.repo}`;

// Первое устройство создаёт ключ, следующие находят его в хранилище и открывают паролем
export async function connect({ owner, repo, token, password, remember = true }) {
  const h = github({ owner, repo, token }), info = await h.check();
  if (!info.isPrivate) throw new Error('Это хранилище публичное. Сделай его приватным: Settings → General → Change visibility.');
  let head = await h.head(), vault = null, k;
  if (head) { const { files: list } = await h.files(head); if (list['key.json']) vault = JSON.parse(await h.read(list['key.json'])); else if (Object.keys(list).some((p) => p.startsWith('d/'))) throw new Error('В хранилище есть записи, но пропал ключ. Открой LIFE на устройстве, где всё на месте, и подожди минуту: ключ вернётся сам.'); }
  const fresh = !vault;
  if (vault) k = await openVault(password, vault);
  else {
    if (password.trim().length < 10) throw new Error('Пароль слишком короткий: нужно хотя бы 10 символов');
    const made = await newVault(password);
    try { await h.firstFile('key.json', JSON.stringify(made.file, null, 1)); } catch (e) { if (e.code === 'conflict') throw new Error('Хранилище уже настраивает другое устройство. Попробуй ещё раз.'); throw e; }
    vault = made.file; k = made.keys;
  }
  keys = k;
  await tx('files', 'readwrite', (s) => { s.clear(); });
  conf = { owner, repo, vault, remember, head: null, token: await seal(k, token, 'token') };
  await putMeta('conf', conf);
  if (remember) await putMeta('keys', k); else await delMeta('keys');
  await start();
  for (let i = 0; i < 3; i++) { await sync(); if (status.state === 'ok') return fresh; if (status.state === 'broken') { conf = null; keys = hub = null; await delMeta('conf'); await delMeta('keys'); break; } await new Promise((ok) => { setTimeout(ok, 1000); }); }
  throw new Error(status.text);
}
export async function setToken(token) { const h = github({ ...conf, token }); await h.check(); conf = { ...conf, token: await seal(keys, token, 'token') }; await putMeta('conf', conf); hub = h; await sync(); if (status.state === 'broken') throw new Error(status.text); }
export async function invite(password) { await openVault(password, conf.vault); return makeInvite(password, { owner: conf.owner, repo: conf.repo, token: await unseal(keys, conf.token, 'token') }); }
export const acceptInvite = async (code, password, remember) => connect({ ...(await readInvite(password, code)), password, remember });
// Своё имя устройство придумывает один раз и держит у себя
export async function device(name) { let me = await getMeta('device'); if (!me) { me = { id: `x${crypto.randomUUID().slice(0, 13)}`, name }; await putMeta('device', me); } return me; }
export const pending = () => [...files.values()].some((x) => x.dirty);
export async function forget() { const me = await getMeta('device'); if (me && table('devices').has(me.id)) { await write([{ table: 'devices', id: me.id, del: true }]); await Promise.race([sync(), new Promise((ok) => { setTimeout(ok, 5000); })]); } clearTimeout(timer); keys = hub = null; tabs?.postMessage('forget'); (await open()).close(); idb = null; (await openBlobs()).close(); bdb = null; await new Promise((ok) => { const r = indexedDB.deleteDatabase('life-files'); r.onsuccess = r.onerror = r.onblocked = ok; }); await new Promise((ok) => { const r = indexedDB.deleteDatabase('life'); r.onsuccess = r.onerror = r.onblocked = ok; }); }
