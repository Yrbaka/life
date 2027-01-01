// Прибавка веса от недели к неделе. Смотрит на записанные тренировки и решает, сколько брать дальше.
// Правило: всё сделал – прибавляем не больше 10%, не дотянул – повторяем, дважды не дотянул – немного назад.
import { t, api } from './api.js';
import { isCardio, sayReps } from './backend.js';
import { today, addDays, monday, toDate, long } from './ui.js';

const r2 = (n) => Math.round(n * 100) / 100, num = (n) => String(r2(n)).replace('.', ','), n1 = num;
export const est = (s) => (s.reps === 1 ? s.weight : s.weight * (1 + Math.min(s.reps, 12) / 30));
const days = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const stepOf = (l) => l.step ?? 2.5;
export const isTry = (l, s) => !!s.record || (!isCardio(l) && s.times === 1 && s.reps <= 2 && (l.work_reps || 8) >= 4); // проба максимума, а не рабочий подход

// Тренировки упражнения по дням: рабочий вес дня, худший по повторам подход (записал «8–10», значит до верха дошёл), сколько подходов
export function sessions(l, sets) {
  const by = {}; for (const s of sets) if (s.lift_id === l.id && !isTry(l, s)) (by[s.date] ||= []).push(s);
  return Object.entries(by).sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, list]) => { const w = Math.max(...list.map((s) => s.weight || 0)), top = list.filter((s) => (s.weight || 0) === w); return { date, w, reps: Math.min(...top.map((s) => s.reps_to || s.reps)), times: top.reduce((n, s) => n + s.times, 0), fail: list.some((s) => s.fail), ...run(list) }; });
}
// Скорость: записанная руками или средняя по времени и расстоянию
export const speedOf = (s) => s.speed || (s.km && s.minutes ? Math.round(s.km / s.minutes * 600) / 10 : null);
function run(list) { const x = { minutes: list.reduce((n, s) => n + (s.minutes || 0), 0), km: r2(list.reduce((n, s) => n + (s.km || 0), 0)) }; return { ...x, speed: Math.max(0, ...list.map((s) => s.speed || 0)) || speedOf(x) }; }

// Разделы на странице весов. Раздел угадывается по названию, но его можно поставить руками.
export const PARTS = [['top', 'Верх'], ['low', 'Низ'], ['core', 'Пресс'], ['cardio', 'Кардио'], ['other', 'Другое']];
export function partOf(l) {
  if (l.part) return l.part; if (isCardio(l)) return 'cardio'; const n = l.title.toLowerCase().replace(/ё/g, 'е');
  if (/скручив|пресс(?!.*ног)|планк|подъ?ем\S* (ног|колен)|уголок|книжк|вакуум/.test(n)) return 'core';
  if (/(^|\s)ног|икр|присед|выпад|ягод|бедр|станов|румынск|голен|гакк|квадр|бицепс\S* бед|сведени\S* ног|разведени\S* ног/.test(n)) return 'low';
  return 'top';
}
// До скольких повторов дорасти, прежде чем прибавить вес. Мелкий вес прыжком на 20% не поднять.
function ceiling(l, w, low) { if (l.work_reps_to > low) return l.work_reps_to; const st = stepOf(l); return st && st / w > 0.1 ? low + 5 : low; }
const kg = (n) => `${String(r2(n)).replace('.', ',')} кг`;

// Что дальше, если на весе cur.w сделано reps повторов во всех подходах
function grow(l, cur, reps) {
  const low = l.work_reps || cur.reps, st = stepOf(l), base = { times: cur.times, reps: low, to: l.work_reps_to || null };
  if (!cur.w) return { ...base, w: 0, reps: reps + Math.max(1, Math.round(reps * 0.05)), to: null, kind: 'reps', why: 'Свой вес: добавляем повторы' };
  if (!st) return { ...base, w: cur.w, kind: 'hold', why: 'Прибавка выключена' };
  const cap = ceiling(l, cur.w, low);
  if (reps < cap) return { ...base, w: cur.w, reps: Math.max(low, reps + 1), to: null, kind: 'reps', why: l.work_reps_to ? `Сначала дойди до ${cap} повторов` : `Прибавка ${kg(st)} тут слишком резкая, сначала повторы до ${cap}` };
  const twice = l.goal && reps >= cap + 2 && st * 2 / cur.w <= 0.1;
  return { ...base, w: r2(cur.w + st * (twice ? 2 : 1)), kind: 'up', why: twice ? 'Сделал с хорошим запасом: двойная прибавка' : 'Всё сделал: прибавляем' };
}
function decide(l, ses, on) {
  const last = ses.at(-1), low = l.work_reps || last?.reps || 8, times = l.work_times || last?.times || 3, w = l.work ?? last?.w ?? null, base = { w, reps: low, to: l.work_reps_to || null, times };
  if (!last || (l.work != null && l.work !== last.w)) return w == null && !l.work_reps ? null : { ...base, w: w || 0, kind: 'start', why: last ? 'Ты поменял рабочий вес' : 'Начинаем с рабочего веса' };
  const away = days(last.date, on);
  if (away > 28 && w) return { ...base, w: Math.max(stepOf(l) || 1, down(l, w)), kind: 'down', why: 'Перерыв больше месяца: начни чуть легче' };
  // Успех недели: все тренировки этой недели на том же весе
  const wk = monday(last.date), same = ses.filter((s) => s.w === last.w), week = same.filter((s) => monday(s.date) === wk), miss = (s) => s.fail || s.reps < low;
  if (week.some(miss)) { const before = same.filter((s) => monday(s.date) < wk), prev = before.at(-1); if (w && prev && miss(prev)) return { ...base, w: down(l, w), kind: 'down', why: 'Две недели подряд не вышло: шаг назад и снова вверх' }; return { ...base, kind: 'hold', why: 'Не дотянул: тот же вес ещё раз' }; }
  if (last.times < times) return { ...base, kind: 'hold', why: `Сделано подходов: ${last.times} из ${times}. Сначала добери все` };
  if (away > 14) return { ...base, kind: 'hold', why: 'Был перерыв: повтори прежний вес' };
  return grow(l, { w: last.w, reps: low, times }, Math.min(...week.map((s) => s.reps)));
}
function down(l, w) { const st = stepOf(l) || 1; return r2(Math.max(st, w - Math.max(st, Math.round(w * 0.1 / st) * st))); }
// ---------- кардио ----------
// Держим один уровень несколько недель (обычно две), потом на ближайшей тренировке пробуем чуть больше: скорость, время или километры.
const spStep = (l, sp) => (l.step > 0 ? l.step : sp >= 10 ? 1 : 0.5), tenMore = (m) => m + Math.max(2, Math.round(m * 0.1)), close = (a, b, d) => a == null || b == null || Math.abs(a - b) <= d;
const wide = (x, km) => ({ ...x, km: x.km ?? (km && x.speed ? Math.round(x.speed * x.minutes / 6) / 10 : null) });
function runWays(l, b, km) {
  const out = []; if (b.speed) out.push({ id: 'v', speed: r2(b.speed + spStep(l, b.speed)), minutes: b.minutes, label: `+${n1(spStep(l, b.speed))} км/ч` });
  out.push({ id: 'm', speed: b.speed, minutes: tenMore(b.minutes), label: `+${tenMore(b.minutes) - Math.round(b.minutes)} мин` });
  const d = b.km || (b.speed ? b.speed * b.minutes / 60 : 0); if (d) { const more = Math.max(0.5, Math.round(d * 0.2) / 2), to = Math.round((d + more) * 10) / 10; out.push({ id: 'd', speed: b.speed, km: to, minutes: b.speed ? Math.round(to / b.speed * 60) : Math.round(b.minutes * to / d), label: `+${n1(more)} км` }); }
  return out.map((x) => wide(x, km));
}
const mainWay = (l, ways) => ways.find((x) => x.id === { speed: 'v', time: 'm', km: 'd' }[l.grow || 'speed']) || ways[0];
function decideRun(l, ses, on) {
  const good = ses.filter((s) => !s.fail), last = good.at(-1), cur = { minutes: l.work_min || last?.minutes, speed: l.work_speed || last?.speed || null, km: l.work_min ? l.work_km : last?.km || null }; if (!cur.minutes) return null;
  const km = !!(cur.km || last?.km), base = { cardio: true, ...wide(cur, km) }; if (!last) return { ...base, kind: 'start', why: 'Начинаем с твоего обычного' };
  if (l.step === 0) return { ...base, kind: 'hold', why: 'Прибавка выключена' };
  let from = null; for (const s of good.toReversed()) { const same = close(s.speed, cur.speed, 0.3) && close(s.minutes, cur.minutes, Math.max(2, cur.minutes * 0.08)); if (same) from = s.date; else if (from) break; }
  if (!from) return { ...base, kind: 'start', why: 'Новый уровень: сначала привыкни' };
  const bad = ses.findLast((s) => s.fail)?.date, since = bad > from ? bad : from, every = l.every || 2, at = addDays(monday(since), every * 7), weeks = `${every} ${every === 1 ? 'неделю' : every < 5 ? 'недели' : 'недель'}`;
  if (days(last.date, on) > 21) return { ...base, kind: 'hold', why: 'Был перерыв: сначала повтори прежнее' };
  if (monday(on) < at) return { ...base, kind: 'hold', why: `Держи этот уровень. Проба больше: неделя с ${long(at)}`, at };
  const ways = runWays(l, base, km), x = mainWay(l, ways); return { cardio: true, minutes: x.minutes, speed: x.speed, km: x.km, kind: 'up', attempt: true, from: base, ways, why: `Ты держал этот уровень ${weeks}. Пора попробовать больше` };
}

// ---------- свой выбор ----------
const NONE = { aim: null, aim_reps: null, aim_times: null, aim_speed: null, aim_km: null, aim_week: null };
export const hasAim = (l) => l.aim_week != null && l.aim != null;
// Выбор ждёт своей тренировки: если неделя прошла без неё, он не пропадает
const waits = (l, week, ses) => hasAim(l) && (l.aim_week === week || (l.aim_week < week && !ses.some((s) => s.date >= l.aim_week)));
const mine = (l, x) => (!x ? x : x.cardio ? { cardio: true, minutes: l.aim, speed: l.aim_speed ?? x.speed, km: l.aim_km ?? wide({ speed: l.aim_speed ?? x.speed, minutes: l.aim }, x.km).km, kind: 'hand', why: 'Ты выбрал сам' } : { ...x, w: l.aim, reps: l.aim_reps || x.reps, to: l.aim_reps && l.aim_reps !== l.work_reps ? null : l.work_reps_to || null, times: l.aim_times || x.times, kind: 'hand', why: 'Ты выбрал сам' });
export const weekOf = (which, on = today()) => (which === 'now' ? monday(on) : addDays(monday(on), 7));
// Варианты в одно нажатие: от того, что сделано
export function choices(l, p, which = 'next') {
  const src = which === 'next' || !p.past ? p.now : p.past; if (!src) return [];
  if (isCardio(l)) { const b = { minutes: src.minutes, speed: src.speed, km: src.km || null }, km = !!src.km, aim = (x) => ({ ...NONE, aim: x.minutes, aim_speed: x.speed ?? null, aim_km: x.km ?? null }); return [...runWays(l, b, km).map((x) => ({ id: x.id, label: x.label, aim: aim(x) })), { id: 's', label: 'Так же', aim: aim(wide(b, km)) }]; }
  const w = src.w || 0, low = l.work_reps || src.reps, times = Math.max(l.work_times || 1, src.times || 1), st = stepOf(l) || 2.5, a = (x) => ({ ...NONE, aim: w, aim_reps: low, aim_times: times, ...x }), out = [];
  if (w) out.push({ id: 'w', label: `+${n1(st)} кг`, aim: a({ aim: r2(w + st) }) });
  out.push({ id: 'r', label: '+1 повторение', aim: a({ aim_reps: src.reps + 1 }) }, { id: 't', label: '+1 подход', aim: a({ aim_times: times + 1 }) }, { id: 's', label: 'Так же', aim: a({ aim_reps: w ? low : src.reps }) });
  if (which === 'next' && p.past && w > p.past.w && p.past.w) out.push({ id: 'b', label: `Назад к ${n1(p.past.w)} кг`, aim: a({ aim: p.past.w }) });
  return out;
}
export async function setAim(l, which, aim) { const row = await t('lifts').set(l.id, aim ? { ...NONE, ...aim, aim_week: weekOf(which) } : NONE); await refreshNotes(l.id); return row; }

// Главное: прошлая неделя, эта и следующая
export function plan(l, sets, on = today()) {
  const ses = sessions(l, sets).filter((s) => s.date <= on), wk = monday(on), next = addDays(wk, 7), last = ses.at(-1), here = ses.filter((s) => s.date >= wk), past = ses.findLast((s) => s.date < wk) || null;
  const out = { past, count: here.length, done: here.length > 0, last }, after = (x) => (hasAim(l) && l.aim_week === next ? mine(l, x) : x);
  if (isCardio(l)) {
    const d = decideRun(l, ses, on); if (!d) return { ...out, now: null, next: null };
    const now = here.length ? { cardio: true, minutes: last.minutes, speed: last.speed, km: last.km || null, kind: 'done', why: '' } : waits(l, wk, ses) ? mine(l, d) : d;
    const nl = here.length ? l : { ...l, work_min: now.minutes, work_speed: now.speed, work_km: now.km }, ns = here.length ? ses : [...ses, { date: on, minutes: now.minutes, speed: now.speed, km: now.km }];
    return { ...out, now, next: after({ ...decideRun(nl, ns, next), ...(!here.length && { if: true }) }) };
  }
  const d = decide(l, ses, on); if (!d) return { ...out, now: null, next: null };
  if (here.length && d.why !== 'Ты поменял рабочий вес') return { ...out, now: { w: last.w, reps: last.fail ? l.work_reps || last.reps : last.reps, to: null, times: last.times, kind: 'done', why: '' }, next: after(d) };
  const now = waits(l, wk, ses) ? mine(l, d) : d;
  return { ...out, now, next: after({ ...grow(l, now, now.to || now.reps), if: true }) };
}
// Что брать сегодня: если на этой неделе уже делал, то тот же вес
export function target(l, sets, on = today()) { const p = plan(l, sets, on); if (!p.now) return null; return p.now.kind === 'done' && !p.now.cardio ? { ...p.now, reps: l.work_reps || p.now.reps, to: l.work_reps_to || null, times: l.work_times || p.now.times } : p.now; }

export const sayRun = (x) => [x.speed && `${num(x.speed)} км/ч`, `${num(x.minutes)} мин`, x.km && `${num(x.km)} км`].filter(Boolean).join(', ');
export const sayPlan = (x) => (!x ? '' : x.cardio ? sayRun(x) : `${x.w ? `${num(x.w)} кг` : 'свой вес'}${x.reps ? ` ${x.times}×${sayReps(x.reps, x.to)}` : ''}`);
export const saySession = (l, s) => (isCardio(l) ? `${sayRun(s)}${s.fail ? ' (не вышло)' : ''}` : `${s.w ? `${num(s.w)} кг` : 'свой вес'} ${s.times}×${s.reps}${s.fail ? ' (не вышло)' : ''}`);
export const saySet = (s) => (s.minutes ? sayRun({ ...s, speed: speedOf(s) }) : `${s.weight ? `${num(s.weight)} кг × ` : ''}${sayReps(s.reps, s.reps_to)}${s.weight ? '' : ' повт.'}`);
// Кардио сравниваем по расстоянию: 13 км/ч 40 минут больше, чем 12 км/ч 40 минут
export const farOf = (s) => s.km || (s.speed ? Math.round(s.speed * s.minutes / 6) / 10 : 0);
export const topSet = (l, sets) => { const m = sets.filter((s) => s.lift_id === l.id && !s.fail), f = isCardio(l) ? (m.every(farOf) ? farOf : (s) => s.minutes || 0) : m.every((s) => !s.weight) ? (s) => s.reps : (s) => s.weight + s.reps / 1000; return m.length ? m.reduce((a, b) => (f(b) > f(a) ? b : a)) : null; };

// Путь к цели на один раз, например 100 кг
export function road(l, sets, on = today()) {
  if (!l.goal || isCardio(l)) return null;
  const mine = sets.filter((s) => s.lift_id === l.id && !s.fail && s.weight), fresh = mine.filter((s) => s.date >= addDays(on, -42)).map(est), work = l.work && l.work_reps ? est({ weight: l.work, reps: l.work_reps }) : 0;
  const now = Math.max(0, work, ...fresh), record = Math.max(0, ...mine.filter((s) => s.reps === 1).map((s) => s.weight)); if (!now) return { goal: l.goal, by: l.goal_date, now: null };
  const weeks = l.goal_date ? days(on, l.goal_date) / 7 : null, need = weeks > 0 ? (l.goal - now) / weeks : null, pct = need ? need / now * 100 : null;
  const old = mine.filter((s) => s.date >= addDays(on, -84)), first = old.toSorted((a, b) => (a.date < b.date ? -1 : 1))[0], span = first ? days(first.date, on) / 7 : 0, start = first && Math.max(...old.filter((s) => s.date <= addDays(first.date, 7)).map(est)), rate = span >= 3 ? (now - start) / span : null;
  return { goal: l.goal, by: l.goal_date, now, record, weeks, need, rate, won: record >= l.goal, level: record >= l.goal ? 'won' : need == null ? '' : need <= 0 ? 'ok' : pct <= 1 ? 'ok' : pct <= 2 ? 'hard' : 'wild', at: rate > 0.05 ? addDays(on, Math.ceil((l.goal - now) / rate * 7)) : null };
}

// Чем отличается одно от другого: +2,5 кг, +1 подход, +1 км/ч
export function diff(a, b) {
  if (!a || !b) return ''; const one = (n, u) => (Math.abs(n) >= 0.05 ? `${n > 0 ? '+' : '−'}${num(Math.abs(n))} ${u}` : ''), more = (x, y) => (x == null || y == null ? 0 : r2(y - x));
  if (b.cardio) return one(more(a.speed, b.speed), 'км/ч') || one(Math.round(more(a.minutes, b.minutes)), 'мин') || (a.km ? one(more(a.km, b.km), 'км') : '');
  const w = one(more(a.w, b.w), 'кг'); if (w) return w; const n = one((b.times || 0) - (a.times || 0), 'подх.'), k = one((b.to || b.reps || 0) - (a.to || a.reps || 0), 'повт.'); return n && k ? `${n}, ${k}` : n || k;
}

// Больше, меньше или столько же: 1, −1, 0. Вес важнее, потом общее число повторов.
export function trend(a, b) {
  if (!a || !b) return 0; const s = (x, y, d) => (x == null || y == null || Math.abs(y - x) < d ? 0 : Math.sign(y - x));
  if (b.cardio) return s(a.speed, b.speed, 0.05) || s(a.minutes, b.minutes, 0.5) || (a.km && b.km ? s(a.km, b.km, 0.05) : 0);
  return s(a.w, b.w, 0.01) || s((a.to || a.reps) * a.times, (b.to || b.reps) * b.times, 0.5);
}

// ---------- разбор недели ----------
// d: { lifts, sets, used } – used: упражнения из программы. mon: понедельник недели, которую разбираем.
export function weekReport(d, mon) {
  const end = addDays(mon, 7), prev = addDays(mon, -7), inside = (from, to) => d.sets.filter((s) => s.date >= from && s.date < to), now = inside(mon, end), was = inside(prev, mon), rows = [], missed = [];
  for (const l of d.lifts.filter((x) => !x.archived)) {
    const ses = sessions(l, d.sets), b = ses.filter((s) => s.date >= mon && s.date < end).at(-1), a = ses.filter((s) => s.date < mon).at(-1); if (!b) { if (d.used.has(l.id)) missed.push(l); continue; }
    const to = { ...b, cardio: isCardio(l) }, n = a ? trend(a, to) : 0; let held = 1; for (const s of ses.filter((x) => x.date < mon).toReversed()) { if (!s.fail && !trend(s, to)) held++; else break; }
    rows.push({ l, a, b, held, diff: a ? diff(a, to) : '', kind: b.fail ? 'hard' : !a ? 'first' : n > 0 ? 'up' : n < 0 ? 'down' : 'same' });
  }
  const tons = (list) => list.filter((s) => !s.fail).reduce((n, s) => n + (s.weight || 0) * (s.reps || 0) * (s.times || 1), 0), sum = (list, k) => r2(list.reduce((n, s) => n + (s[k] || 0), 0));
  const best = d.lifts.flatMap((l) => { const before = topSet(l, d.sets.filter((s) => s.date < mon)), top = topSet(l, d.sets.filter((s) => s.date < end)); return before && top && top.id !== before.id && top.date >= mon && (isCardio(l) ? trend({ ...run([before]), cardio: true }, { ...run([top]), cardio: true }) > 0 : top.weight > before.weight || (!top.weight && top.reps > before.reps)) ? [{ l, top, before }] : []; });
  return { rows, missed, best, days: new Set(now.map((s) => s.date)).size, daysWas: new Set(was.map((s) => s.date)).size, tons: tons(now), tonsWas: tons(was), minutes: sum(now, 'minutes'), minutesWas: sum(was, 'minutes'), of: (k) => rows.filter((x) => x.kind === k) };
}

// ---------- запись ----------
const KEPT = ['work', 'work_reps', 'work_reps_to', 'work_times', 'work_min', 'work_km', 'work_speed', ...Object.keys(NONE)];
// Рабочий вес меняется вместе с записью, пробы максимума его не трогают. Что было до записи, хранится в ней же: её можно снять.
export async function logSet(l, v, { id, date = today(), remember = true } = {}) {
  const cardio = isCardio(l), was = Object.fromEntries(KEPT.filter((k) => l[k] != null).map((k) => [k, l[k]])), made = await t('sets').add({ ...(id && { id }), lift_id: l.id, date, weight: 0, reps: 1, times: 1, ...v, before: JSON.stringify(was) });
  if (!remember || isTry(l, made)) return made;
  let w;
  if (cardio) { const sp = speedOf(made), up = !l.work_min || (sp || 0) > (l.work_speed || 0) + 0.05 || (made.minutes >= l.work_min && (sp || 0) >= (l.work_speed || 0) - 0.3) || (made.km || 0) > (l.work_km || Infinity); w = made.fail || !up ? {} : { work_min: made.minutes, work_km: made.km ?? l.work_km, work_speed: sp ?? l.work_speed }; if (w.work_speed && w.work_km && made.km == null) w.work_km = Math.round(w.work_speed * w.work_min / 6) / 10; } else w = { work: made.weight, work_reps: l.work_reps || made.reps, work_reps_to: l.work_reps ? l.work_reps_to : made.reps_to, work_times: hasAim(l) && l.aim_times && l.aim_week <= monday(date) && made.times >= l.aim_times && !made.fail ? l.aim_times : l.work_times || made.times };
  if (Object.entries(w).some(([k, x]) => l[k] !== x)) { await t('lifts').set(l.id, w); await refreshNotes(l.id); }
  return made;
}
// Записать сегодняшнее по плану, одной галочкой
export async function logPlan(l, sets, opt = {}) { const x = target(l, sets, opt.date); if (!x) return null; return logSet(l, x.cardio ? { minutes: x.minutes, km: x.km, speed: x.speed } : { weight: x.w || 0, reps: x.reps || 1, reps_to: x.to, times: x.times || 1 }, opt); }
const goBack = async (l, first) => { let was = null; try { was = JSON.parse(first.before); } catch { return; } if (was) { await t('lifts').set(l.id, Object.fromEntries(KEPT.map((k) => [k, was[k] ?? null]))); await refreshNotes(l.id); } };
// «Сделано» → «не сделано»: записи с этого дня убираются, вес и план возвращаются. Ответ: как всё вернуть.
export async function unlog(l, from = monday(today())) {
  const all = await t('sets').list({ lift_id: l.id }), gone = all.filter((s) => s.date >= from && !isTry(l, s)).sort((a, b) => a.id - b.id); if (!gone.length) return null;
  const now = Object.fromEntries(KEPT.map((k) => [k, l[k] ?? null])), off = [];
  for (const s of gone) await t('sets').del(s.id);
  await goBack(l, gone[0]);
  for (const d of new Set(gone.map((s) => s.date))) off.push(...await tickLift(l, d, false));
  return async () => { for (const s of gone) await t('sets').add(s); await t('lifts').set(l.id, now); await refreshNotes(l.id); for (const f of off) await f(); };
}
// Получилось или нет: последняя тренировка упражнения
export async function markFail(l, date, fail) { for (const s of (await t('sets').list({ lift_id: l.id })).filter((x) => x.date === date && !isTry(l, x))) if (!!s.fail !== !!fail) { await t('sets').set(s.id, { fail: fail ? 1 : 0 }); if (isCardio(l)) { if (fail) await goBack(l, s); else await t('lifts').set(l.id, { work_min: s.minutes, work_km: s.km ?? l.work_km, work_speed: speedOf(s) ?? l.work_speed }); } } await refreshNotes(l.id); }
// В календаре рядом с тренировкой стоят упражнения с весами: обновляем их, когда вес поменялся
export async function refreshNotes(lift) { const links = await t('workout_lifts').list(); for (const w of new Set(links.filter((x) => x.lift_id === lift).map((x) => x.workout_id))) await api(`workout-event/${w}`, 'PUT', {}); }
// Галочка в плане этого дня ставится и снимается сама
export async function tickWorkout(w, date, done = true) { const d = await api(`day/${date}`), ev = d.events.find((x) => x.id === w.event_id), it = d.items.find((x) => x.title === w.title); if (ev) { if (!!ev.done === done) return false; await api(`event-done/${ev.id}/${date}`, 'PUT', { done }); return true; } if (it && !!it.done !== done) { await t('plan_items').set(it.id, { done: done ? 1 : 0 }); return true; } return false; }
// Все упражнения тренировки записаны: она сделана. Сняли одно: уже нет. Ответ: что вернуть назад.
export async function tickLift(l, date, done = true) {
  const [ws, links, lifts, sets] = await Promise.all([t('workouts').list(), t('workout_lifts').list(), t('lifts').list(), t('sets').list()]), back = [];
  for (const w of ws.filter((x) => x.weekdays.split(',').includes(String((toDate(date).getDay() + 6) % 7)))) { const own = links.filter((x) => x.workout_id === w.id).map((x) => lifts.find((y) => y.id === x.lift_id)).filter((x) => x && !x.archived); if (!own.some((x) => x.id === l.id)) continue; if (done && !own.every((x) => sets.some((s) => s.lift_id === x.id && s.date === date && !isTry(x, s)))) continue; if (await tickWorkout(w, date, done)) back.push(done ? w : () => tickWorkout(w, date, true)); }
  return back;
}
