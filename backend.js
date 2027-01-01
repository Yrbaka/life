// То, что раньше делал сервер: проверка полей, повторы событий, план дня, история, напоминания.
// Адреса запросов прежние, поэтому экраны не заметили переезда.
import { table, write, newId, dropBlobs, onMail } from './store.js';

const fail = (text) => { throw new Error(text); };
// ---------- проверка полей ----------
const text = (limit = 300, required = false) => (v) => { const s = String(v ?? '').trim(); if (required && !s) fail('Нужно название'); return s.slice(0, limit); };
const integer = (lo, hi, nul = false) => (v) => { if (nul && (v == null || v === '')) return null; const n = Math.trunc(Number(v)); if (v == null || v === '' || !Number.isFinite(n)) fail('Здесь должно быть число'); return Math.max(lo, Math.min(hi, n)); };
const number = (v) => { if (v == null || v === '') return null; const n = Number(String(v).replace(',', '.')); if (!Number.isFinite(n)) fail('Здесь должно быть число'); return n; };
const isDate = (v) => /^\d{4}-\d\d-\d\d$/.test(v) && iso(toDate(v)) === v;
const day = (nul = true) => (v) => { if (nul && (v == null || v === '')) return null; if (!isDate(String(v))) fail('Неверная дата'); return v; };
const clock = (v) => { if (v == null || v === '') return null; if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) fail('Неверное время'); return v; };
const choice = (...options) => (v) => { if (!options.includes(v)) fail('Неизвестное значение'); return v; };
const weekdays = (v) => [...'0123456'].filter((x) => String(v ?? '').split(',').includes(x)).join(',');
const flag = integer(0, 1), ref = integer(1, 2 ** 53, true), title = text(300, true), minutes = integer(0, 1440), status = choice('active', 'paused', 'done');
export const RANK_FLOOR = { faceit: 100, dota: 0 };
const rank = integer(0, 20000, true);

// Таблица -> поле -> [значение по умолчанию, проверка]. Новое поле: строка здесь и поле в forms.js.
// Старым записям недостающее поле подставится само, переделывать базу не нужно.
const TABLES = {
  areas: { name: ['', title], icon: ['circle', text(40)], color: ['blue', text(20)], description: ['', text(2000)], goal_text: ['', text(500)], is_rest: [0, flag], hidden: [0, flag], sort: [0, integer(0, 9999)] },
  activities: { rest: [0, flag], area_id: [null, ref], title: ['', title], minutes: [30, minutes], effort: [2, integer(1, 3)] },
  goals: { area_id: [null, ref], title: ['', title], description: ['', text(5000)], start_date: [null, day()], due_date: [null, day()], progress: [0, integer(0, 100)], status: ['active', status], scale: [null, (v) => v && choice('percent', 'steps', 'number', 'faceit', 'dota')(v)], rank_now: [null, rank], rank_to: [null, rank], why: ['', text(500)], finished: [null, day()], cheered: [null, rank], num_from: [null, number], num_now: [null, number], num_to: [null, number], unit: ['', text(12)], lift_id: [null, ref], cheered_num: [null, number] },
  projects: { area_id: [null, ref], goal_id: [null, ref], title: ['', title], description: ['', text(5000)], status: ['active', status] },
  steps: { goal_id: [null, ref], project_id: [null, ref], title: ['', title], done: [0, flag], done_on: [null, day()] },
  // Несделанное, с которым разобрались: перенёс (to) или отпустил
  released: { item_id: [null, ref], event_id: [null, ref], date: [null, day(false)], to: [null, day()] },
  num_log: { goal_id: [null, ref], date: [null, day(false)], old: [0, number], new: [0, number] },
  wins: { goal_id: [null, ref], date: [null, day(false)], text: ['', text(500)] },
  tasks: { area_id: [null, ref], goal_id: [null, ref], title: ['', text(200000, true)], note: ['', text(200000)], due_date: [null, day()], inbox: [0, flag], done: [0, flag], created: [null, day()], done_on: [null, day()] },
  plan_items: { rest: [0, flag], date: [null, day()], area_id: [null, ref], activity_id: [null, ref], goal_id: [null, ref], task_id: [null, ref], event_id: [null, ref], title: ['', title], minutes: [30, minutes], spent: [0, integer(0, 864000)], started: [null, integer(0, 2 ** 53, true)], by_hand: [0, flag], at: [null, clock], done: [0, flag], sort: [0, integer(0, 9999)] },
  purchases: { title: ['', title], category: ['', text(100)], url: ['', text(2000)], price: [null, number], priority: [2, integer(1, 3)], status: ['planned', choice('planned', 'ordered', 'received')], bought: [null, day()], note: ['', text(200000)] },
  events: { rest: [0, flag], title: ['', title], area_id: [null, ref], date: [null, day(false)], start: [null, clock], end: [null, clock], minutes: [null, integer(0, 1440, true)], in_plan: [1, flag], repeat: ['none', choice('none', 'daily', 'weekly', 'biweekly', 'monthly', 'yearly')], weekdays: ['', weekdays], until: [null, day()], remind: [null, integer(0, 10080, true)], note: ['', text(5000)] },
  event_skips: { event_id: [null, ref], date: [null, day(false)] },
  habits: { title: ['', title], area_id: [null, ref], period: ['daily', choice('daily', 'week', 'days')], target: [3, integer(1, 7)], weekdays: ['', weekdays], remind_at: [null, clock], minutes: [null, integer(0, 1440, true)], auto: [0, flag], archived: [0, flag] },
  materials: { area_id: [null, ref], title: ['', title], kind: ['link', choice('book', 'video', 'link', 'notes')], url: ['', text(2000)], folder_id: [null, ref], text: ['', text(500000)], done: [0, flag] },
  thoughts: { date: [null, day()], title: ['', text(300)], text: ['', text(500000)], star: [0, flag], area_id: [null, ref], at: [null, clock], created: [null, day()] },
  notes: { area_id: [null, ref], text: ['', text(200000, true)], created: [null, day()] },
  metrics: { area_id: [null, ref], title: ['', title], unit: ['', text(30)], target: [null, number] },
  folders: { area_id: [null, ref], parent_id: [null, ref], title: ['', title], note: ['', text(20000)], progress: [0, integer(0, 100)], sort: [0, integer(0, 9999)] },
  // Фото и файлы: сами байты лежат отдельно, здесь только подпись и к чему прикреплено
  files: { owner: ['folder', choice('folder', 'areas', 'tasks', 'purchases', 'thoughts', 'materials', 'goals', 'bg')], owner_id: [null, ref], name: ['', text(200)], mime: ['', text(100)], size: [0, integer(0, 2 ** 40)], blob: ['', text(64)] },
  // work_*: рабочий вес, с которым занимаешься сейчас. work_reps_to: верх диапазона «8–10». kind пустой: угадываем по названию
  lifts: { title: ['', title], sort: [0, integer(0, 9999)], archived: [0, flag], work: [null, number], work_reps: [null, integer(1, 1000, true)], work_times: [null, integer(1, 50, true)], work_reps_to: [null, integer(1, 1000, true)], kind: ['', choice('', 'weight', 'cardio')], work_min: [null, number], work_km: [null, number], step: [null, number], goal: [null, number], goal_date: [null, day()], aim: [null, number], aim_reps: [null, integer(1, 1000, true)], aim_week: [null, day()], part: ['', choice('', 'top', 'low', 'core', 'cardio', 'other')], work_speed: [null, number], aim_times: [null, integer(1, 50, true)], aim_speed: [null, number], aim_km: [null, number], every: [null, integer(1, 12, true)], grow: ['', choice('', 'speed', 'time', 'km')] },
  // Тренировка по расписанию. event_id: повторяющееся событие в календаре, созданное из неё
  workouts: { title: ['', title], weekdays: ['', weekdays], start: [null, clock], minutes: [60, minutes], area_id: [null, ref], note: ['', text(5000)], event_id: [null, ref], sort: [0, integer(0, 9999)] },
  workout_lifts: { workout_id: [null, ref], lift_id: [null, ref], sort: [0, integer(0, 9999)] },
  // Рацион: приёмы пищи, которые повторяются каждый день. Цифры на весь приём
  diet: { title: ['', title], hint: ['', text(200)], text: ['', text(5000)], kcal: [null, number], p: [null, number], f: [null, number], c: [null, number], sort: [0, integer(0, 9999)] },
  pings: { title: ['', title], time: ['09:00', clock], period: ['daily', choice('daily', 'days', 'once')], weekdays: ['', weekdays], date: [null, day()], kind: ['', choice('', 'weight')], off: [0, flag] },
  sets: { lift_id: [null, ref], date: [null, day(false)], weight: [0, number], reps: [1, integer(1, 1000)], times: [1, integer(1, 50)], reps_to: [null, integer(1, 1000, true)], minutes: [null, number], km: [null, number], record: [0, flag], fail: [0, flag], speed: [null, number], before: ['', text(600)] },
  foods: { title: ['', title], kcal: [0, number], p: [0, number], f: [0, number], c: [0, number], grams: [100, integer(1, 5000)] },
  meals: { date: [null, day(false)], title: ['', title], grams: [100, integer(1, 5000)], kcal: [0, number], p: [0, number], f: [0, number], c: [0, number], diet_id: [null, ref], whole: [0, flag], note: ['', text(5000)] },
  metric_logs: { metric_id: [null, ref], date: [null, day(false)], value: [null, number] },
};
// Служебные таблицы: снаружи напрямую не меняются
const INNER = { moves: { item_id: [null], area_id: [null], title: [''], minutes: [0], from: [null], to: [null] }, walk: null, weights: null, ping_logs: null,  goal_log: { goal_id: [null], date: [null], old: [0], new: [0] }, rank_log: { goal_id: [null], date: [null], old: [0], new: [0] }, days: null, habit_logs: null, sleep: null, medals: null, settings: null };
export const ALL_TABLES = [...Object.keys(TABLES), ...Object.keys(INNER)];
// Что происходит с записью, когда удаляют ту, на которую она ссылается
const LINKS = {
  areas: [['folders', 'area_id', 1], ['activities', 'area_id', 1], ['materials', 'area_id', 1], ['notes', 'area_id', 1], ['metrics', 'area_id', 1], ['goals', 'area_id'], ['projects', 'area_id'], ['tasks', 'area_id'], ['plan_items', 'area_id'], ['events', 'area_id'], ['habits', 'area_id'], ['workouts', 'area_id'], ['thoughts', 'area_id']],
  goals: [['wins', 'goal_id', 1], ['num_log', 'goal_id', 1], ['goal_log', 'goal_id', 1], ['rank_log', 'goal_id', 1], ['steps', 'goal_id', 1], ['projects', 'goal_id'], ['tasks', 'goal_id'], ['plan_items', 'goal_id']],
  projects: [['steps', 'project_id', 1]], events: [['event_skips', 'event_id', 1], ['plan_items', 'event_id'], ['workouts', 'event_id']], tasks: [['plan_items', 'task_id']], activities: [['plan_items', 'activity_id']], metrics: [['metric_logs', 'metric_id', 1]], folders: [['folders', 'parent_id', 1], ['materials', 'folder_id', 1]], lifts: [['goals', 'lift_id'], ['sets', 'lift_id', 1], ['workout_lifts', 'lift_id', 1]], workouts: [['workout_lifts', 'workout_id', 1]], diet: [['meals', 'diet_id']],
};
export const DEFAULTS = { name: '', theme: 'dark', accent: 'energy', start: 'today', currency: '₴', n_events: '1', n_deadlines: '1', n_habits: '1', n_plan: '1', deadline_time: '10:00', t_high: '480', t_normal: '300', t_low: '150', sleep_goal: '480', season: 'auto', bg: 'season', bg_dim: '25', steps_goal: '8000', ask_time: '1', done_look: 'check', clock: '1', n_pings: '1', sp_client: '',
  b_sex: 'm', b_age: '', b_height: '', b_weight: '', b_active: '1.55', b_goal: 'keep', b_kcal: '', b_p: '', b_f: '', b_c: '' };

// ---------- даты ----------
const p2 = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const toDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => iso(new Date());
const add = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
const gap = (a, b) => Math.round((Date.UTC(...ymd(b)) - Date.UTC(...ymd(a))) / 864e5);
const ymd = (s) => { const [y, m, d] = s.split('-').map(Number); return [y, m - 1, d]; };
const wd = (s) => (toDate(s).getDay() + 6) % 7, monday = (s) => add(s, -wd(s));
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const within = (d, a, b) => d != null && d >= a && d <= b;

// ---------- чтение ----------
const BLANK = Object.fromEntries([...Object.entries(TABLES), ...Object.entries(INNER)].filter(([, f]) => f).map(([t, f]) => [t, Object.fromEntries(Object.entries(f).map(([k, [v]]) => [k, v]))]));
const rows = (name) => [...table(name)].map(([id, v]) => ({ id, ...BLANK[name], ...v })).sort((a, b) => a.id - b.id);
const row = (name, id) => { const v = table(name).get(Number(id)); return v ? { id: Number(id), ...BLANK[name], ...v } : null; };
const days = (d) => ({ date: d, energy: null, free_minutes: null, rest_day: 0, note: '', ...table('days').get(dayKey(d)) });
// День хранится под числом 20261226, чтобы попадать в общий порядок файлов
const dayKey = (d) => Number(d.replace(/-/g, ''));
const sleepRow = (d) => { const v = table('sleep').get(d); return v ? { quality: null, note: '', ...v, date: d } : null; };
const logs = () => [...table('habit_logs')].map(([k, v]) => { const [h, d] = k.split('_'); return { habit_id: Number(h), date: d, minutes: v.minutes ?? null }; });
const sum = (list, f = (x) => x.minutes) => list.reduce((s, x) => s + (f(x) || 0), 0);
const groupBy = (list, key) => { const out = new Map(); for (const x of list) { const k = key(x); if (!out.has(k)) out.set(k, []); out.get(k).push(x); } return out; };
const nulls = (a, b) => (a == null) - (b == null) || (a < b ? -1 : a > b ? 1 : 0);
const ORDER = {
  areas: (a, b) => a.sort - b.sort || a.id - b.id, notes: (a, b) => b.id - a.id, thoughts: (a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1), pings: (a, b) => nulls(a.time, b.time) || a.id - b.id, diet: (a, b) => a.sort - b.sort || a.id - b.id, workouts: (a, b) => a.sort - b.sort || a.id - b.id, workout_lifts: (a, b) => a.sort - b.sort || a.id - b.id, plan_items: (a, b) => a.sort - b.sort || a.id - b.id, metric_logs: (a, b) => nulls(a.date, b.date) || a.id - b.id,
  tasks: (a, b) => a.done - b.done || nulls(a.due_date, b.due_date) || b.id - a.id, purchases: (a, b) => (a.status === 'received') - (b.status === 'received') || a.priority - b.priority || b.id - a.id,
};
const list = (name, fit = () => true) => rows(name).filter(fit).sort(ORDER[name] || ((a, b) => a.id - b.id));
const settings = () => Object.fromEntries(Object.entries(DEFAULTS).map(([k, v]) => [k, table('settings').get(k)?.value ?? v]));

// Сколько занятие заняло на самом деле: по таймеру, а если его не включали, то по плану, когда стоит галочка
export const ticking = (p) => (p.spent || 0) + (p.started ? Math.max(0, (Date.now() - p.started) / 1000) : 0);
export const worked = (p) => { const s = ticking(p); return s >= 30 ? Math.max(1, Math.round(s / 60)) : p.done ? p.minutes : 0; };
// Всё сделанное: пункты плана и привычки со временем
function doneLog() {
  const habits = new Map(rows('habits').map((x) => [x.id, x]));
  return [...rows('plan_items').filter((p) => p.date && (p.done || worked(p))).map((p) => ({ area_id: p.area_id, date: p.date, title: p.title, minutes: worked(p), rest: p.rest, done: p.done })),
    ...logs().filter((l) => l.minutes != null && habits.has(l.habit_id)).map((l) => ({ area_id: habits.get(l.habit_id).area_id, date: l.date, title: habits.get(l.habit_id).title, minutes: l.minutes, rest: 0, done: 1 }))];
}
const resting = (p) => !!(p.rest || row('areas', p.area_id)?.is_rest);

// ---------- правила ----------
function occurs(ev, d) {
  if (d < ev.date || (ev.until && d > ev.until)) return false;
  switch (ev.repeat) {
    case 'none': return d === ev.date;
    case 'daily': return true;
    case 'weekly': case 'biweekly': {
      const set = ev.weekdays ? ev.weekdays.split(',').map(Number) : [wd(ev.date)];
      return set.includes(wd(d)) && (ev.repeat === 'weekly' || (gap(monday(ev.date), monday(d)) / 7) % 2 === 0);
    }
    case 'monthly': return d.slice(8) === ev.date.slice(8);
    case 'yearly': return d.slice(5) === ev.date.slice(5);
    default: return false;
  }
}
function eventMinutes(ev) {
  if (ev.start) return ev.end ? Math.max(0, mins(ev.end) - mins(ev.start)) : 60;
  if (ev.minutes != null) return ev.minutes;
  return rows('activities').find((a) => a.area_id === ev.area_id && a.title.toLowerCase() === ev.title.toLowerCase())?.minutes || 0;
}
function eventsBetween(from, to) {
  const skip = new Set(rows('event_skips').map((s) => `${s.event_id}_${s.date}`)), evs = rows('events').filter((e) => e.date <= to && (!e.until || e.until >= from)), out = [];
  for (let d = from; d <= to; d = add(d, 1)) for (const e of evs) if (!skip.has(`${e.id}_${d}`) && occurs(e, d)) out.push({ ...e, on: d });
  return out.sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : 0) || ((a.start || '') < (b.start || '') ? -1 : (a.start || '') > (b.start || '') ? 1 : 0));
}
const markEvent = (ev, d, done) => ({ table: 'plan_items', id: newId(), set: { ...BLANK.plan_items, date: d, area_id: ev.area_id, event_id: ev.id, title: ev.title, minutes: eventMinutes(ev), at: ev.start, rest: ev.rest, done } });
function withDone(events, items) {
  const marks = new Map(items.filter((i) => i.event_id).map((i) => [`${i.event_id}_${i.date}`, i]));
  const evs = events.map((e) => { const i = marks.get(`${e.id}_${e.on}`); return { ...e, length: eventMinutes(e), done: !!i?.done, ...(i && (i.spent || i.started) && { spent: i.spent, started: i.started, item_id: i.id }) }; }), shown = new Set(evs.map((e) => `${e.id}_${e.on}`));
  return [evs, items.filter((i) => !shown.has(`${i.event_id}_${i.date}`))];
}
function dueHabits(d) {
  const all = logs(), mon = monday(d);
  return list('habits', (x) => !x.archived).flatMap((x) => {
    const done = new Set(all.filter((l) => l.habit_id === x.id).map((l) => l.date)), on = done.has(d);
    const due = on || (x.period === 'days' ? x.weekdays.split(',').includes(String(wd(d))) : x.period === 'week' ? [0, 1, 2, 3, 4, 5, 6].filter((i) => done.has(add(mon, i))).length < x.target : true);
    return due ? [{ ...x, done: on }] : [];
  });
}
const low = (x) => Math.round(Math.max(1, Math.min(10, x)) * 10) / 10;
export function sleepScore(nights, goal) {
  const n = nights.length;
  if (!n) return { count: 0, average: 0, score: null, parts: {} };
  const out = { count: n, average: Math.round(sum(nights) / n), score: null, parts: {} };
  if (n < 3) return out;
  out.parts.length = low(sum(nights, (x) => Math.max(1, 10 - Math.max(0, goal - x.minutes) / 30)) / n);
  // Время по кругу: 23:50 и 00:10 отличаются на 20 минут, а не на сутки
  const T = 2 * Math.PI, at = nights.map((x) => (mins(x.bed) * T) / 1440), mid = Math.atan2(sum(at, Math.sin), sum(at, Math.cos));
  const mod = (x) => ((x % T) + T) % T, spread = (sum(at, (a) => Math.abs(mod(a - mid + Math.PI) - Math.PI)) / n) * 1440 / T;
  out.parts.rhythm = low(10 - Math.max(0, spread - 15) / 15);
  const rated = nights.map((x) => x.quality).filter(Boolean);
  if (rated.length) out.parts.feel = low(rated.reduce((a, b) => a + b, 0) / rated.length);
  const parts = Object.values(out.parts); out.score = low(parts.reduce((a, b) => a + b, 0) / parts.length);
  return out;
}
const rankProgress = (g) => { const lo = RANK_FLOOR[g.scale]; return Math.max(0, Math.min(100, Math.floor(((g.rank_now || 0) - lo) * 100 / Math.max(1, (g.rank_to || 0) - lo)))); };

// Цель числом: 70 из 100 кг. Начало можно указать, тогда счёт идёт от него (например, сбросить с 85 до 78).
const numProgress = (g) => { const from = g.num_from || 0, all = (g.num_to || 0) - from; return g.num_now == null || !all ? 0 : Math.max(0, Math.min(100, Math.floor((g.num_now - from) / all * 100 + 1e-9))); };
// Цель, связанная с упражнением, берёт лучший поднятый вес из зала сама
async function syncLift(lift) {
  if (!lift) return; const best = Math.max(0, ...rows('sets').filter((s) => s.lift_id === lift && !s.fail).map((s) => s.weight || 0)); if (!best) return;
  for (const g of rows('goals')) if (g.lift_id === lift && g.scale === 'number' && g.status !== 'done' && g.num_now !== best) await update('goals', g.id, { num_now: best });
}
// ---------- изменения ----------
function clean(name, data) { const f = TABLES[name] || fail('Не найдено'); return Object.fromEntries(Object.entries(data).filter(([k]) => k in f && k !== 'event_id' || (k === 'event_id' && name === 'event_skips')).map(([k, v]) => [k, f[k][1](v)])); }
// Привычки «отмечать самой»: стоят, пока в направлении есть хоть одно сделанное занятие за день
async function autoHabits(area, d) {
  if (!area || !d) return;
  const on = rows('plan_items').some((p) => p.area_id === area && p.date === d && p.done), mine = rows('habits').filter((x) => x.auto && x.area_id === area), has = table('habit_logs');
  const change = mine.flatMap((x) => { const id = `${x.id}_${d}`; return on ? (x.archived || has.has(id) ? [] : [{ table: 'habit_logs', id, set: { minutes: null } }]) : has.has(id) ? [{ table: 'habit_logs', id, del: true }] : []; });
  if (change.length) await write(change);
}
async function create(name, raw) {
  const data = clean(name, raw), must = name === 'areas' ? 'name' : 'title';
  if (must in TABLES[name] && !data[must] && !(name === 'thoughts' && data.text)) fail('Нужно название');
  const id = raw.id ? integer(1, 2 ** 53)(raw.id) : newId();
  if (row(name, id)) fail('Такая запись уже есть');
  if (name === 'event_skips' && rows(name).some((s) => s.event_id === data.event_id && s.date === data.date)) fail('Уже отменено');
  if (name === 'goals' && data.scale in RANK_FLOOR) data.progress = rankProgress(data);
  if (name === 'goals' && data.scale === 'number') data.progress = numProgress(data);
  if ('created' in TABLES[name] && !data.created) data.created = today();
  if (raw.id && name === 'plan_items' && raw.event_id) data.event_id = raw.event_id;
  if (name === 'purchases' && data.status === 'received' && !data.bought) data.bought = today();
  await write([{ table: name, id, set: { ...BLANK[name], ...data } }]);
  const made = row(name, id);
  if (raw._files) await write(raw._files.map(({ id: f, ...set }) => ({ table: 'files', id: f, set }))); // вернули удалённое вместе с фото
  if (name === 'plan_items' && made.done) await autoHabits(made.area_id, made.date);
  return made;
}
async function update(name, id, raw) {
  const before = row(name, id) || fail('Не найдено'), data = clean(name, raw), more = [];
  if (name === 'goals') {
    const goal = { ...before, ...data };
    if (goal.scale in RANK_FLOOR) data.progress = rankProgress(goal);
    if (goal.scale === 'number') data.progress = numProgress(goal);
    if (goal.scale !== before.scale) for (const n of ['rank_log', 'num_log']) for (const l of rows(n)) { if (l.goal_id === id) more.push({ table: n, id: l.id, del: true }); } // Elo, MMR и проценты между собой не сравнить
    else {
      if (goal.scale === 'number' && goal.lift_id === before.lift_id && before.num_now != null && goal.num_now != null && goal.num_now !== before.num_now) more.push({ table: 'num_log', id: newId(), set: { goal_id: id, date: today(), old: before.num_now, new: goal.num_now } });
      if (before.rank_now != null && goal.rank_now != null && goal.rank_now !== before.rank_now) more.push({ table: 'rank_log', id: newId(), set: { goal_id: id, date: today(), old: before.rank_now, new: goal.rank_now } });
      if ((data.progress ?? before.progress) !== before.progress) more.push({ table: 'goal_log', id: newId(), set: { goal_id: id, date: today(), old: before.progress, new: data.progress } });
    }
  }
  if ((name === 'steps' || name === 'tasks') && 'done' in data && data.done !== before.done && !('done_on' in raw)) data.done_on = data.done ? today() : null;
  if (name === 'purchases' && 'status' in data && data.status !== before.status) data.bought = data.status === 'received' ? today() : null;
  // Снял галочку: время, указанное руками, тоже сбрасывается
  if (name === 'plan_items' && 'done' in data && !data.done && before.by_hand && !('spent' in data)) { data.spent = 0; data.by_hand = 0; }
  // Перенос с сегодняшнего или прошедшего дня попадает в историю. Вернул обратно: переноса не было.
  if (name === 'plan_items' && 'date' in data && data.date !== before.date && !before.done && before.date && !before.rest) { const back = rows('moves').find((m) => m.item_id === id && m.from === data.date && m.to === before.date); if (back) more.push({ table: 'moves', id: back.id, del: true }); else if (before.date <= today()) more.push({ table: 'moves', id: newId(), set: { item_id: id, area_id: before.area_id, title: before.title, minutes: before.minutes, from: before.date, to: data.date } }); }
  if (name === 'plan_items' && 'date' in data && before.date == null && data.date) for (const m of rows('moves')) if (m.item_id === id && m.to == null) more.push(m.from === data.date ? { table: 'moves', id: m.id, del: true } : { table: 'moves', id: m.id, set: { to: data.date } });
  if (name === 'plan_items' && data.done && before.started) { data.spent = Math.round(ticking(before)); data.started = null; }
  // Дело, добавленное в план, закрывается вместе с пунктом плана
  if (name === 'plan_items' && 'done' in data && before.task_id && row('tasks', before.task_id)) more.push({ table: 'tasks', id: before.task_id, set: { done: data.done, done_on: data.done ? before.date || today() : null } });
  // Отметка «сделано» едет вместе с перенесённым событием
  const after = { ...before, ...data };
  if (name === 'events' && before.repeat === 'none' && after.repeat === 'none') for (const p of rows('plan_items')) if (p.event_id === id) more.push({ table: 'plan_items', id: p.id, set: { date: after.date, title: after.title, area_id: after.area_id, at: after.start, minutes: eventMinutes(after), rest: after.rest } });
  const diff = Object.fromEntries(Object.entries(data).filter(([k, v]) => v !== before[k]));
  if (Object.keys(diff).length) more.unshift({ table: name, id, set: diff });
  if (more.length) await write(more);
  if (name === 'plan_items' && (before.done || after.done)) { await autoHabits(before.area_id, before.date); await autoHabits(after.area_id, after.date); }
  return row(name, id);
}
async function remove(name, id) {
  const old = row(name, id) || fail('Не найдено'), change = [], files = [];
  const drop = (t, i) => {
    change.push({ table: t, id: i, del: true });
    if (t === 'habits') for (const l of logs()) if (l.habit_id === i) change.push({ table: 'habit_logs', id: `${i}_${l.date}`, del: true });
    if (t === 'pings') for (const k of table('ping_logs').keys()) if (Number(k.split('_')[0]) === i) change.push({ table: 'ping_logs', id: k, del: true });
    if (['folders', 'areas', 'tasks', 'purchases', 'thoughts', 'materials', 'goals'].includes(t)) for (const f of rows('files')) if (f.owner_id === i && f.owner === (t === 'folders' ? 'folder' : t)) drop('files', f.id);
    if (t === 'files') files.push(row('files', i));
    for (const [other, field, cascade] of LINKS[t] || []) for (const r of rows(other)) if (r[field] === i) { if (cascade) drop(other, r.id); else change.push({ table: other, id: r.id, set: { [field]: null } }); }
  };
  drop(name, id);
  await write(change);
  if (name === 'plan_items' && old.done) await autoHabits(old.area_id, old.date);
  await dropBlobs(files.map((f) => f.blob));
  return files.length && name !== 'files' ? { ...old, _files: files } : old;
}

// ---------- история ----------
function stats(q) {
  const from = day(false)(q.from), to = day(false)(q.to), area = q.area ? Number(q.area) : null, areas = new Map(rows('areas').map((a) => [a.id, a]));
  const log = doneLog();
  const mine = log.filter((p) => !area || p.area_id === area), span = mine.filter((p) => within(p.date, from, to));
  const group = (key) => [...groupBy(span, (p) => p[key])].map(([k, l]) => ({ [key]: k, minutes: sum(l), count: l.filter((p) => p.done).length })).sort((a, b) => b.minutes - a.minutes);
  const last = monday(to < today() ? to : from > today() ? from : today());
  const weeks = [7, 6, 5, 4, 3, 2, 1, 0].map((i) => { const start = add(last, -7 * i), l = mine.filter((p) => within(p.date, start, add(start, 6))); return { minutes: sum(l), count: l.filter((p) => p.done).length, start }; });
  const all = log.filter((p) => within(p.date, from, to)), rested = all.filter(resting), dayRows = [...table('days')].map(([k, v]) => ({ ...v, date: `${String(k).slice(0, 4)}-${String(k).slice(4, 6)}-${String(k).slice(6)}` })).filter((d) => within(d.date, from, to));
  const split = { total: 0, work: 0, rest: 0, open: 0, days: 0 };
  for (const d of dayRows) if (d.free_minutes > 0) {
    const l = all.filter((p) => p.date === d.date), rest = sum(l.filter(resting)), work = sum(l) - rest;
    split.days++; split.work += work; split.rest += rest; split.open += Math.max(0, d.free_minutes - work); // отдых рабочее время не занимает
  }
  split.total = split.work + split.rest + split.open;
  const gl = rows('goal_log').filter((l) => within(l.date, from, to)), rl = rows('rank_log').filter((l) => within(l.date, from, to));
  const goals = list('goals', (g) => g.status !== 'paused' && (!area || g.area_id === area)).map((g) => { const r = rl.filter((l) => l.goal_id === g.id); return { ...g, delta: sum(gl.filter((l) => l.goal_id === g.id), (l) => l.new - l.old), rank_from: r[0]?.old ?? null, rank_till: r.at(-1)?.new ?? null, minutes: sum(rows('plan_items').filter((p) => p.goal_id === g.id && within(p.date, from, to)), worked) }; }).sort((a, b) => b.delta - a.delta || b.minutes - a.minutes);
  const idle = [...areas.values()].filter((a) => !a.hidden).map((a) => ({ id: a.id, last: log.filter((p) => p.area_id === a.id).reduce((m, p) => (p.date > m ? p.date : m), '') })).filter((a) => a.last && a.last < add(today(), -14)).sort((a, b) => (a.last < b.last ? -1 : 1));
  const hl = logs();
  return { habits: list('habits', (x) => !x.archived && (!area || x.area_id === area)).map((x) => { const l = hl.filter((y) => y.habit_id === x.id); return { ...x, count: l.filter((y) => within(y.date, from, to)).length, total: l.length }; }),
    by_area: group('area_id'), by_title: area ? group('title').slice(0, 12) : [], weeks, rest: { minutes: sum(rested), days: new Set(rested.map((p) => p.date)).size, empty_days: dayRows.filter((d) => d.rest_day).length }, split, goals, idle };
}
// План и факт. Каждое занятие попадает ровно в одну графу: сделано, частично, пропущено, перенесено.
// Отдых и сегодняшние ещё не отмеченные занятия сюда не входят.
function report(q) {
  const from = day(false)(q.from), to = day(false)(q.to), area = q.area ? Number(q.area) : null, now = today(), last = to < now ? to : now, list_ = [];
  const push = (x, state, took) => { if (!area || x.area_id === area) list_.push({ date: x.date, title: x.title, area_id: x.area_id, minutes: x.minutes || 0, took, state, to: x.to, pid: x.pid ?? null, eid: x.eid ?? null }); };
  if (from <= last) {
    const items = rows('plan_items').filter((p) => within(p.date, from, last)), [evs, own] = withDone(eventsBetween(from, last).filter((e) => e.in_plan), items), marks = new Map(items.filter((i) => i.event_id).map((i) => [`${i.event_id}_${i.date}`, i]));
    const calm = new Map(rows('released').map((r) => [r.event_id ? `e${r.event_id}_${r.date}` : `p${r.item_id}`, r]));
    const judge = (x, real) => { if (resting(x)) return; const took = real ? worked(real) : 0, asked = x.minutes || 0; if (real?.done) push(x, asked && took < asked * 0.9 ? 'part' : 'full', took); else if (took) push(x, 'part', took); else if (x.date < now) { const r = calm.get(x.eid ? `e${x.eid}_${x.date}` : `p${x.pid}`); push(r?.to ? { ...x, to: r.to } : x, r ? (r.to ? 'move' : 'free') : 'miss', 0); } else push(x, 'wait', 0); };
    for (const p of own) judge({ ...p, pid: p.id }, p);
    for (const e of evs) { const i = marks.get(`${e.id}_${e.on}`); judge({ eid: e.id, date: e.on, title: e.title, area_id: e.area_id, rest: e.rest, minutes: i?.minutes ?? e.length }, i); }
    for (const m of rows('moves')) if (within(m.from, from, last) && !resting(m)) push({ ...m, date: m.from }, 'move', 0);
  }
  return list_.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
function duePings(d) {
  const has = table('ping_logs');
  return list('pings', (x) => !x.off).map((x) => ({ ...x, done: has.has(`${x.id}_${d}`) })).filter((x) => x.done || (x.period === 'daily' || (x.period === 'days' ? x.weekdays.split(',').includes(String(wd(d))) : x.date === d || (x.date && x.date < d && d === today() && ![...has.keys()].some((k) => k.startsWith(`${x.id}_`))))));
}
export const kcalOf = (x) => x.kcal || (x.p || 0) * 4 + (x.f || 0) * 9 + (x.c || 0) * 4;
function foodDay(d) { const goal = Number(settings().b_kcal) || 0, mine = rows('meals').filter((m) => m.date === d); return goal || rows('diet').length || mine.length ? { kcal: Math.round(sum(mine, (m) => kcalOf(m) * m.grams / 100)), goal } : null; }

// Тренировка в календаре: еженедельное событие. При смене расписания прежние дни остаются в истории как были.
const say = (n) => String(n).replace('.', ',');
export const sayReps = (a, b) => (b && b > a ? `${a}–${b}` : `${a}`);
export const isCardio = (l) => l.kind === 'cardio' || (!l.kind && !l.work && !l.work_reps && /(^|[^а-яё])(бег|кардио|вело|дорожк|эллипс|орбитрек|скакалк|ходьб|гребл|плаван|степпер)/i.test(l.title));
export const workoutText = (id) => list('workout_lifts', (x) => x.workout_id === id).map((x) => row('lifts', x.lift_id)).filter(Boolean).map((l) => (isCardio(l) ? [l.title, l.work_speed ? `${say(l.work_speed)} км/ч` : '', l.work_min ? `${say(l.work_min)} мин` : '', l.work_km ? `${say(l.work_km)} км` : ''] : [l.title, l.work ? `${say(l.work)} кг` : '', l.work_times && l.work_reps ? `${l.work_times}×${sayReps(l.work_reps, l.work_reps_to)}` : '']).filter(Boolean).join(' ')).join(', ');
async function workoutEvent(id, on) {
  const w = row('workouts', id) || fail('Не найдено'), old = row('events', w.event_id), now = today();
  if (on === undefined && !old) return { ok: true }; // в календарь не ставили
  const today_ = old && rows('plan_items').some((p) => p.event_id === old.id && p.date === now && (p.done || ticking(p))); // сегодняшняя уже отмечена: новое расписание начнётся с завтра
  const end = async () => { if (today_) await update('events', old.id, { until: now }); else if (old.date >= now) await remove('events', old.id); else await update('events', old.id, { until: add(now, -1) }); };
  if (on === false) { if (old) { await end(); await write([{ table: 'workouts', id, set: { event_id: null } }]); } return { ok: true }; }
  if (!w.weekdays) fail('Выбери дни недели');
  const till = w.start ? Math.min(1439, mins(w.start) + w.minutes) : null, set = { title: w.title, area_id: w.area_id, start: w.start, end: till && `${p2(Math.floor(till / 60))}:${p2(till % 60)}`, minutes: w.start ? null : w.minutes, weekdays: w.weekdays, note: workoutText(id), in_plan: 1, repeat: 'weekly' };
  if (old && old.weekdays === set.weekdays && old.start === set.start && old.end === set.end && old.minutes === set.minutes && old.repeat === 'weekly' && !old.until) { await update('events', old.id, set); return { ok: true }; }
  if (old) await end();
  let first = today_ ? add(now, 1) : now; while (!w.weekdays.split(',').includes(String(wd(first)))) first = add(first, 1);
  const made = await create('events', { ...set, date: first });
  await write([{ table: 'workouts', id, set: { event_id: made.id } }]);
  return { ok: true, first };
}
// Письмо от «Команд» айфона. Понимаем разные виды даты и числа: 8421, 8 421, 8,421, 8421.37
const MONTHS = ['янв|jan|січ', 'фев|feb|лют', 'мар|mar|бер', 'апр|apr|кві', 'мая|май|may|тра', 'июн|jun|чер', 'июл|jul|лип', 'авг|aug|сер', 'сен|sep|вер', 'окт|oct|жов', 'ноя|nov|лис', 'дек|dec|гру'].map((x) => new RegExp(`^(${x})`, 'i'));
export function readSteps(raw) {
  const out = {};
  for (const line of raw.split(/\r?\n/)) {
    let d = null, rest = line, m;
    if ((m = /(\d{4})-(\d\d)-(\d\d)(T[\d:+.Z-]*)?/.exec(line))) d = `${m[1]}-${m[2]}-${m[3]}`;
    else if ((m = /(\d{1,2})[./](\d{1,2})[./](\d{4})/.exec(line))) d = `${m[3]}-${p2(m[2])}-${p2(m[1])}`;
    else if ((m = /(\d{1,2})\s+(\p{L}{3,})\.?\s+(\d{4})(\s*[гр]\.?)?/u.exec(line))) { const k = MONTHS.findIndex((x) => x.test(m[2])); if (k >= 0) d = `${m[3]}-${p2(k + 1)}-${p2(m[1])}`; }
    if (!d || !isDate(d)) continue;
    rest = line.replace(m[0], ' ').replace(/\d{1,2}:\d\d(:\d\d)?/g, ' ').replace(/(\d)[\s\u00a0\u202f'’](?=\d{3}(\D|$))/g, '$1');
    const x = /\d[\d.,]*/.exec(rest)?.[0].replace(/[.,]$/, '');
    if (!x) continue;
    let n = /^\d{1,3}([.,]\d{3})+$/.test(x) ? Number(x.replace(/[.,]/g, '')) : Number(x.replace(',', '.'));
    if (n > 200000 && /^\d{1,3}[.,]\d{3}$/.test(x)) n = Number(x.replace(',', '.'));
    if (Number.isFinite(n) && n <= 200000) out[d] = Math.max(out[d] || 0, Math.round(n));
  }
  return out;
}
export async function takeSteps(raw) {
  const got = readSteps(raw), change = Object.entries(got).filter(([d, n]) => d <= add(today(), 1) && n > (table('walk').get(d)?.n || 0)).map(([d, n]) => ({ table: 'walk', id: d, set: { n } }));
  change.push({ table: 'settings', id: 'steps_mail', set: { value: JSON.stringify({ at: Date.now(), ok: Object.keys(got).length > 0, raw: raw.slice(0, 300) }) } });
  await write(change);
}
export const stepsMail = () => { try { return JSON.parse(table('settings').get('steps_mail').value); } catch { return null; } };
onMail(takeSteps);
function areaPage(id) {
  const area = row('areas', id) || fail('Не найдено'), habits = new Map(rows('habits').filter((x) => x.area_id === id).map((x) => [x.id, x]));
  const mine = Object.fromEntries(['activities', 'goals', 'projects', 'tasks', 'habits', 'materials', 'notes', 'metrics'].map((t) => [t, list(t, (x) => x.area_id === id)]));
  for (const m of mine.metrics) m.logs = list('metric_logs', (l) => l.metric_id === m.id);
  const history = [...rows('plan_items').filter((p) => p.done && p.date && p.area_id === id).map((p) => ({ area_id: id, date: p.date, title: p.title, minutes: worked(p), rest: p.rest })), ...logs().filter((l) => l.minutes != null && habits.has(l.habit_id)).map((l) => ({ area_id: id, date: l.date, title: habits.get(l.habit_id).title, minutes: l.minutes, rest: 0 }))].sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : 0)).slice(0, 15);
  return { area, history, ...mine };
}
function reminders(d) {
  const cfg = settings(), out = [], push = (key, time, head, body) => out.push({ key: `${key}-${d}`, time, title: head, body });
  if (cfg.n_events === '1') for (const e of eventsBetween(d, add(d, 7))) {
    if (e.remind == null) continue;
    const at = gap(d, e.on) * 1440 + mins(e.start || cfg.deadline_time) - e.remind;
    if (at >= 0 && at < 1440) push(`e${e.id}-${e.on}`, `${p2(Math.floor(at / 60))}:${p2(at % 60)}`, e.title, e.start ? `Начало в ${e.start}` : 'Весь день');
  }
  if (cfg.n_deadlines === '1') for (const t of rows('tasks')) if (!t.done && (t.due_date === d || t.due_date === add(d, 1))) push(`t${t.id}`, cfg.deadline_time, t.title.split('\n')[0].slice(0, 90), t.due_date === d ? 'Срок сегодня' : 'Срок завтра');
  if (cfg.n_habits === '1') for (const x of dueHabits(d)) if (x.remind_at && !x.done) push(`h${x.id}`, x.remind_at, x.title, 'Привычка на сегодня');
  if (cfg.n_plan === '1') for (const p of rows('plan_items')) if (p.date === d && !p.done && p.at) push(`p${p.id}-${p.at.replace(':', '')}`, p.at, p.title, `По плану, ${p.minutes} мин`);
  if (cfg.n_pings === '1') for (const x of duePings(d)) if (!x.done && x.time) push(`r${x.id}-${x.time.replace(':', '')}`, x.time, x.title, 'Напоминание');
  return out.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
}

// ---------- запросы ----------
export async function handle(path, method = 'GET', body = {}) {
  const [url, query] = path.split('?'), q = Object.fromEntries(new URLSearchParams(query)), [root, a, b] = url.split('/'), GET = method === 'GET';
  const date = (v) => day(false)(v);
  switch (root) {
    case 't': {
      if (!TABLES[a]) fail('Не найдено');
      if (GET) return list(a, (r) => Object.entries(q).every(([k, v]) => !(k in TABLES[a]) || (v === 'null' ? r[k] == null : String(r[k]) === v)));
      const out = await (method === 'POST' ? create(a, body) : method === 'PATCH' ? update(a, Number(b), body) : remove(a, Number(b)));
      // Цель, которая меряется этапами, считает прогресс сама
      const g = method !== 'DELETE' && a === 'goals' ? row('goals', out.id) : a === 'steps' ? row('goals', out.goal_id) : null;
      if (g?.scale === 'steps') { const all = rows('steps').filter((x) => x.goal_id === g.id), progress = all.length ? Math.floor(all.filter((x) => x.done).length / all.length * 100) : 0; if (progress !== g.progress) await update('goals', g.id, { progress }); }
      if (a === 'sets') await syncLift(out.lift_id); else if (a === 'goals' && g?.lift_id) await syncLift(g.lift_id);
      return a === 'goals' && g ? row('goals', g.id) : out;
    }
    case 'boot': return { settings: settings(), areas: list('areas'), medals: Object.fromEntries([...table('medals')].map(([n, v]) => [n, v.png])), bgs: rows('files').filter((f) => f.owner === 'bg') };
    case 'settings': {
      const change = Object.entries(body).filter(([k]) => k in DEFAULTS).map(([k, v]) => ({ table: 'settings', id: k, set: { value: k === 'deadline_time' ? clock(v) || DEFAULTS[k] : k.startsWith('t_') || k === 'sleep_goal' || k === 'bg_dim' ? String(integer(0, 960)(v)) : k === 'steps_goal' ? String(integer(1000, 100000)(v)) : text(60)(v) } }));
      await write(change); return settings();
    }
    case 'day': {
      const d = date(a);
      if (b === 'clear') { const gone = list('plan_items', (p) => p.date === d && !p.done && !p.event_id && !worked(p)); if (gone.length) await write(gone.map((p) => ({ table: 'plan_items', id: p.id, del: true }))); return gone; }
      if (!GET) {
        const rules = { energy: (v) => v && choice('high', 'normal', 'low')(v), free_minutes: integer(0, 1440, true), rest_day: flag, note: text(5000) };
        await write([{ table: 'days', id: dayKey(d), set: Object.fromEntries(Object.entries(body).filter(([k]) => k in rules).map(([k, v]) => [k, rules[k](v)])) }]);
        return days(d);
      }
      const [events, items] = withDone(eventsBetween(d, d), list('plan_items', (p) => p.date === d)), prev = [...table('sleep').keys()].filter((k) => k < d).sort().at(-1);
      return { day: days(d), items, events, habits: dueHabits(d), pings: duePings(d), thoughts: list('thoughts', (x) => x.date === d), walk: table('walk').get(d)?.n ?? null, food: foodDay(d), sleep: sleepRow(d), last_sleep: prev ? { bed: sleepRow(prev).bed, wake: sleepRow(prev).wake } : null, deadlines: rows('tasks').filter((t) => t.due_date === d && !t.done) };
    }
    case 'leftovers': { const d = date(a), from = add(d, -14); return rows('plan_items').filter((p) => !p.done && !p.event_id && (p.date == null || (p.date < d && p.date >= from))).sort((x, y) => (x.date != null) - (y.date != null) || (x.date === y.date ? 0 : x.date > y.date ? -1 : 1) || y.id - x.id).slice(0, 20); }
    case 'event-done': {
      const ev = row('events', a) || fail('Не найдено'), d = date(b), mark = rows('plan_items').filter((p) => p.event_id === ev.id && p.date === d);
      const timed = mark.find((p) => ticking(p) >= 30); let made = timed?.id || null;
      if (timed) await update('plan_items', timed.id, { done: body.done ? 1 : 0 }); // время с таймера не теряется
      else { const change = mark.map((p) => ({ table: 'plan_items', id: p.id, del: true })); if (body.done) { change.push(markEvent(ev, d, 1)); made = change.at(-1).id; } if (change.length) await write(change); }
      await autoHabits(ev.area_id, d); return { ok: true, id: made };
    }
    // Таймер: идёт только один, запуск следующего останавливает прежний
    case 'timer': {
      const now = Date.now(), stop = rows('plan_items').filter((p) => p.started), change = stop.map((p) => ({ table: 'plan_items', id: p.id, set: { spent: Math.round(ticking(p)), started: null } }));
      let id = Number(a);
      if (body.event) { const ev = row('events', body.event) || fail('Не найдено'), d = date(body.date), mark = rows('plan_items').find((p) => p.event_id === ev.id && p.date === d); if (mark) id = mark.id; else { const m = markEvent(ev, d, 0); await write([m]); id = m.id; } }
      if (body.on) { const p = row('plan_items', id) || fail('Не найдено'); change.push({ table: 'plan_items', id, set: { spent: Math.round(ticking(p)), started: now } }); }
      if (change.length) await write(change);
      return row('plan_items', id);
    }
    case 'work': {
      const from = date(q.from), to = date(q.to), out = {};
      for (const p of doneLog()) if (within(p.date, from, to) && !resting(p) && p.minutes) out[p.date] = (out[p.date] || 0) + p.minutes;
      return out;
    }
    case 'calendar': {
      const [events, items] = withDone(eventsBetween(date(q.from), date(q.to)), list('plan_items', (p) => within(p.date, q.from, q.to)));
      return { events, items, deadlines: rows('tasks').filter((t) => within(t.due_date, q.from, q.to)), goals: rows('goals').filter((g) => g.status === 'active' && within(g.due_date, q.from, q.to)) };
    }
    case 'habit-totals': { const out = {}; for (const l of logs()) out[l.habit_id] = (out[l.habit_id] || 0) + 1; return out; }
    case 'habit-logs': {
      if (GET) return logs().filter((l) => within(l.date, q.from, q.to));
      const x = row('habits', a) || fail('Не найдено'), id = `${x.id}_${date(b)}`, on = table('habit_logs').has(id);
      if (body.done && !on) await write([{ table: 'habit_logs', id, set: { minutes: x.auto ? 0 : x.minutes ?? 0 } }]);
      else if (body.done && body.minutes != null) await write([{ table: 'habit_logs', id, set: { minutes: integer(0, 1440)(body.minutes) } }]);
      if (!body.done && on) await write([{ table: 'habit_logs', id, del: true }]);
      return { ok: true };
    }
    case 'sleep': {
      if (!a) {
        const goal = Number(settings().sleep_goal), nights = [...table('sleep').keys()].filter((d) => within(d, q.from, q.to)).sort().map(sleepRow);
        return { goal, nights, months: Object.fromEntries([...groupBy(nights, (n) => n.date.slice(0, 7))].map(([m, l]) => [m, sleepScore(l, goal)])), ...sleepScore(nights, goal) };
      }
      const d = date(a);
      if (method === 'DELETE') { const old = sleepRow(d) || fail('Не найдено'); await write([{ table: 'sleep', id: d, del: true }]); return old; }
      const bed = clock(body.bed), wake = clock(body.wake);
      if (!bed || !wake || bed === wake) fail('Укажи, когда уснул и когда проснулся');
      await write([{ table: 'sleep', id: d, set: { bed, wake, minutes: (mins(wake) - mins(bed) + 1440) % 1440, quality: integer(1, 10, true)(body.quality), note: text(2000)(body.note) } }]);
      return sleepRow(d);
    }
    case 'report': return report(q);
    case 'walk': {
      if (!a) return Object.fromEntries([...table('walk')].filter(([k]) => within(k, q.from, q.to)).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, v]) => [k, v.n]));
      const n = integer(0, 200000, true)(body.n), d = date(a), had = table('walk').has(d);
      if (n == null) { if (had) await write([{ table: 'walk', id: d, del: true }]); } else await write([{ table: 'walk', id: d, set: { n } }]);
      return { n };
    }
    case 'weights': {
      if (!a) return [...table('weights')].map(([k, v]) => ({ date: k, value: v.value })).sort((x, y) => (x.date < y.date ? -1 : 1));
      const d = date(a), v = number(body.value);
      if (v == null) { if (table('weights').has(d)) await write([{ table: 'weights', id: d, del: true }]); return { value: null }; }
      if (v < 20 || v > 400) fail('Проверь вес');
      // Взвесился: напоминание о взвешивании на этот день выполнено
      await write([{ table: 'weights', id: d, set: { value: v } }, ...duePings(d).filter((x) => x.kind === 'weight' && !x.done).map((x) => ({ table: 'ping_logs', id: `${x.id}_${d}`, set: { at: Date.now() } }))]);
      return { value: v };
    }
    case 'ping': { const x = row('pings', a) || fail('Не найдено'), id = `${x.id}_${date(b)}`, on = table('ping_logs').has(id); if (body.done && !on) await write([{ table: 'ping_logs', id, set: { at: Date.now() } }]); if (!body.done && on) await write([{ table: 'ping_logs', id, del: true }]); return { ok: true }; }
    // Съел приём пищи из рациона: запись в дневнике появляется и исчезает вместе с галочкой
    case 'eat': {
      const x = row('diet', a) || fail('Не найдено'), d = date(b), had = rows('meals').filter((m) => m.diet_id === x.id && m.date === d);
      if (body.done && !had.length) await write([{ table: 'meals', id: newId(), set: { ...BLANK.meals, date: d, title: x.title, grams: 100, whole: 1, diet_id: x.id, note: x.text, kcal: x.kcal, p: x.p, f: x.f, c: x.c } }]);
      if (!body.done && had.length) await write(had.map((m) => ({ table: 'meals', id: m.id, del: true })));
      return { ok: true };
    }
    // Всё, что двигало цель, по датам: звания, проценты, этапы, дела, время из плана и свои заметки
    case 'goal-path': {
      const id = Number(a), mine = (n, f) => rows(n).filter((x) => x.goal_id === id && (!f || f(x)));
      return { rank: mine('rank_log'), percent: mine('goal_log'), steps: mine('steps', (x) => x.done && x.done_on), tasks: mine('tasks', (x) => x.done && x.done_on), wins: mine('wins'), num: mine('num_log'), lift: row('lifts', row('goals', id)?.lift_id) || null, sets: rows('sets').filter((s) => s.lift_id && s.lift_id === row('goals', id)?.lift_id), plan: mine('plan_items', (x) => x.done && x.date && !x.task_id).map((x) => ({ id: x.id, date: x.date, title: x.title, minutes: worked(x) })) };
    }
    case 'workout-event': return workoutEvent(Number(a), body.on);
    case 'stats': return stats(q);
    case 'area': return areaPage(Number(a));
    case 'reminders': return reminders(date(a));
    case 'medal': await write([{ table: 'medals', id: String(integer(1, 8)(a)), set: { png: body.png } }]); return { ok: true };
    case 'medals': await write([...table('medals').keys()].map((id) => ({ table: 'medals', id, del: true }))); return { ok: true };
    default: return fail('Не найдено');
  }
}
