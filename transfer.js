// Перенос: база прежней LIFE (.db), копия (.json) и чистый старт.
import { table, write } from './store.js';
import { ALL_TABLES, DEFAULTS } from './backend.js';

const KEYS = { sleep: (r) => r.date, habit_logs: (r) => `${r.habit_id}_${r.date}`, settings: (r) => r.key, medals: (r) => String(r.n), days: (r) => Number(r.date.replace(/-/g, '')) };
const DROP = { sleep: ['date'], habit_logs: ['habit_id', 'date'], settings: ['key'], medals: ['n', 'v'], days: ['date'] };

async function sqlite(bytes) {
  if (!window.initSqlJs) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'sql-wasm.js'; s.onload = ok; s.onerror = () => no(new Error('Не получилось загрузить чтение базы')); document.head.append(s); });
  const SQL = await window.initSqlJs({ locateFile: (f) => `${f}` });
  bytes[18] = bytes[19] = 1; // база прежней LIFE помечена как WAL, а здесь один файл без журнала
  return new SQL.Database(bytes);
}
const png = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return `data:image/png;base64,${btoa(s)}`; };

async function readDb(bytes) {
  let db;
  try { db = await sqlite(bytes); db.exec('SELECT 1 FROM areas'); } catch (e) { throw new Error(/загрузить/.test(e.message) ? e.message : 'Это не копия базы LIFE'); }
  const have = new Set((db.exec("SELECT name FROM sqlite_master WHERE type='table'")[0]?.values || []).map((v) => v[0])), out = {};
  for (const name of ALL_TABLES) {
    if (!have.has(name)) continue;
    const res = db.exec(`SELECT * FROM ${name}`)[0]; if (!res) continue;
    out[name] = Object.fromEntries(res.values.map((v) => {
      const r = Object.fromEntries(res.columns.map((c, i) => [c, v[i]])), id = KEYS[name] ? KEYS[name](r) : r.id;
      delete r.id; if (name === 'medals') r.png = png(r.png);
      for (const k of DROP[name] || []) delete r[k];
      return [id, r];
    }).filter(([id]) => name !== 'settings' || id in DEFAULTS));
  }
  db.close();
  return out;
}
export async function readCopy(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder().decode(bytes.subarray(0, 15)) === 'SQLite format 3') return readDb(bytes);
  let x; try { x = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new Error('Это не похоже на копию LIFE. Нужен файл .db или .json'); }
  if (x.life !== 1 || !x.tables?.areas) throw new Error('В этом файле нет копии LIFE');
  return x.tables;
}
const numeric = (name, id) => (['sleep', 'habit_logs', 'settings', 'medals', 'walk', 'weights', 'ping_logs'].includes(name) ? id : Number(id));
export const count = (tables) => ['plan_items', 'events', 'tasks', 'goals', 'habit_logs', 'sleep', 'notes'].reduce((s, t) => s + Object.keys(tables[t] || {}).length, 0);
// Заменяет всё содержимое. Старое остаётся в истории хранилища.
export async function replaceAll(tables) {
  const change = [];
  for (const name of ALL_TABLES) {
    const next = tables[name] || {};
    for (const id of table(name).keys()) if (!(id in next)) change.push({ table: name, id, del: true });
    for (const [id, set] of Object.entries(next)) if (set && typeof set === 'object') change.push({ table: name, id: numeric(name, id), set });
  }
  change.push({ table: 'settings', id: 'seeded', set: { value: '1' } });
  await write(change);
}
export const copy = () => JSON.stringify({ life: 1, saved: new Date().toISOString(), tables: Object.fromEntries(ALL_TABLES.map((t) => [t, Object.fromEntries([...table(t)].filter(([k]) => t !== 'settings' || !String(k).startsWith('tg_')))])) });
export const isEmpty = () => !table('settings').has('seeded');

const START = [
  ['Университет', 'graduation-cap', 'blue', 'Предметы, задания, дедлайны', 0, [['Домашнее задание', 60, 3], ['Повторить конспект', 30, 2]]],
  ['Спорт', 'dumbbell', 'orange', 'Зал, кардио, силовые показатели', 0, [['Тренировка', 60, 3], ['Кардио', 30, 2], ['Растяжка', 15, 1]]],
  ['Немецкий', 'languages', 'yellow', 'Уровни, занятия, экзамены', 0, [['Lesen', 30, 2], ['Hören', 25, 1], ['Schreiben', 40, 3], ['Sprechen', 20, 2], ['Грамматика', 35, 3], ['Словарный запас', 15, 1]]],
  ['Английский', 'book-open', 'aqua', 'Практика, словарь, прогресс', 0, [['Практика', 30, 2], ['Словарь', 15, 1]]],
  ['Программирование', 'code', 'violet', 'Python, курсы, проекты', 0, [['Python', 30, 2], ['Курс', 45, 2], ['Свой проект', 90, 3]]],
  ['Dota 2', 'gamepad-2', 'red', 'Рейтинг, тренировки, анализ игр', 0, [['Игра', 90, 2], ['Разбор матча', 30, 2]]],
  ['CS2', 'crosshair', 'orange', 'FACEIT, механика, демки', 0, [['FACEIT', 90, 2], ['Тренировка механики', 30, 2], ['Просмотр демок', 30, 1]]],
  ['Музыка', 'music', 'magenta', 'Гитара, создание музыки', 0, [['Гитара', 30, 1], ['Создание музыки', 60, 2]]],
  ['Вождение', 'car', 'blue', 'ПДД, теория, подготовка', 0, [['Билеты ПДД', 30, 2], ['Теория', 30, 2]]],
  ['Уход за собой', 'droplets', 'aqua', 'Кожа, душ, линзы', 0, [['Уход за кожей', 10, 1], ['Душ', 20, 1]]],
  ['Покупки', 'shopping-bag', 'green', 'Одежда, питание, техника', 0, [['Сходить в магазин', 40, 1], ['Выбрать и заказать', 30, 1]]],
  ['Отдых', 'coffee', 'green', 'Свободное время и развлечения', 1, [['Отдых', 60, 1], ['Прогулка', 90, 1], ['Фильм или сериал', 90, 1]]],
];
export async function startFresh() {
  const change = []; let n = 0;
  START.forEach(([name, icon, color, description, is_rest, acts], i) => {
    change.push({ table: 'areas', id: i + 1, set: { name, icon, color, description, goal_text: name === 'Немецкий' ? 'Подготовка и сдача Goethe B2' : '', is_rest, hidden: 0, sort: i } });
    for (const [title, minutes, effort] of acts) change.push({ table: 'activities', id: ++n, set: { area_id: i + 1, title, minutes, effort, rest: 0 } });
  });
  change.push({ table: 'settings', id: 'seeded', set: { value: '1' } });
  await write(change);
}
