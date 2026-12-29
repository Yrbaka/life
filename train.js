// Прибавка веса от недели к неделе. Смотрит на записанные тренировки и решает, сколько брать дальше.
// Правило: всё сделал – прибавляем не больше 10%, не дотянул – повторяем, дважды не дотянул – немного назад.
import { t, api } from './api.js';
import { isCardio, sayReps } from './backend.js';
import { today, addDays, monday, toDate } from './ui.js';

const r2 = (n) => Math.round(n * 100) / 100;
export const est = (s) => (s.reps === 1 ? s.weight : s.weight * (1 + Math.min(s.reps, 12) / 30));
const days = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const stepOf = (l) => l.step ?? 2.5;
export const isTry = (l, s) => !!s.record || (!isCardio(l) && s.times === 1 && s.reps <= 2 && (l.work_reps || 8) >= 4); // проба максимума, а не рабочий подход

// Тренировки упражнения по дням: рабочий вес дня, худший по повторам подход (записал «8–10», значит до верха дошёл), сколько подходов
export function sessions(l, sets) {
  const by = {}; for (const s of sets) if (s.lift_id === l.id && !isTry(l, s)) (by[s.date] ||= []).push(s);
  return Object.entries(by).sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, list]) => { const w = Math.max(...list.map((s) => s.weight || 0)), top = list.filter((s) => (s.weight || 0) === w); return { date, w, reps: Math.min(...top.map((s) => s.reps_to || s.reps)), times: top.reduce((n, s) => n + s.times, 0), fail: list.some((s) => s.fail), minutes: list.reduce((n, s) => n + (s.minutes || 0), 0), km: list.reduce((n, s) => n + (s.km || 0), 0) }; });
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
function runPlan(l, ses, on) {
  const last = ses.at(-1), was = l.work_min || last?.minutes; if (!was) return null;
  const more = (m) => (stepOf(l) === 0 || m >= 45 ? m : Math.min(45, m + Math.max(1, Math.round(m * 0.1)))), here = last && monday(last.date) === monday(on), base = { cardio: true, km: null };
  const now = here || !last ? { ...base, minutes: here ? last.minutes : was, kind: 'start' } : { ...base, minutes: days(last.date, on) > 14 ? was : more(last.minutes), kind: 'up', why: 'Чуть дольше, чем в прошлый раз' };
  const next = more(now.minutes); return { now, next: { ...base, minutes: next, kind: next > now.minutes ? 'up' : 'hold', why: next > now.minutes ? 'Чуть дольше' : 'Этого достаточно, дольше не нужно' } };
}
const byHand = (l, week, x) => (x && l.aim_week === week && l.aim != null ? (x.cardio ? { ...x, minutes: l.aim, kind: 'hand', why: 'Ты выбрал сам' } : { ...x, w: l.aim, reps: l.aim_reps || x.reps, to: l.aim_reps ? null : x.to, kind: 'hand', why: 'Ты выбрал сам' }) : x);

// Главное: прошлая неделя, эта и следующая
export function plan(l, sets, on = today()) {
  const ses = sessions(l, sets).filter((s) => s.date <= on), wk = monday(on), next = addDays(wk, 7), last = ses.at(-1), here = ses.filter((s) => s.date >= wk), past = ses.findLast((s) => s.date < wk) || null;
  const out = { past, count: here.length, done: here.length > 0, last };
  if (isCardio(l)) { const p = runPlan(l, ses, on); if (!p) return { ...out, now: null, next: null }; const now = here.length ? p.now : byHand(l, wk, p.now), more = now === p.now ? p.next : stepOf(l) === 0 || now.minutes >= 45 ? { ...p.next, minutes: now.minutes, kind: 'hold' } : { ...p.next, minutes: Math.min(45, now.minutes + Math.max(1, Math.round(now.minutes * 0.1))), kind: 'up' }; return { ...out, now, next: byHand(l, next, more) }; }
  const d = decide(l, ses, on);
  if (!d) return { ...out, now: null, next: null };
  if (here.length && d.why !== 'Ты поменял рабочий вес') return { ...out, now: { w: last.w, reps: last.fail ? l.work_reps || last.reps : last.reps, to: null, times: last.times, kind: 'done', why: '' }, next: byHand(l, next, d) };
  const now = byHand(l, wk, d);
  return { ...out, now, next: byHand(l, next, { ...grow(l, now, now.to || now.reps), if: true }) };
}
// Что брать сегодня: если на этой неделе уже делал, то тот же вес
export function target(l, sets, on = today()) { const p = plan(l, sets, on); if (!p.now) return null; return p.now.kind === 'done' ? { ...p.now, reps: l.work_reps || p.now.reps, to: l.work_reps_to || null, times: l.work_times || p.now.times } : p.now; }

const num = (n) => String(r2(n)).replace('.', ',');
export const sayPlan = (x) => (!x ? '' : x.cardio ? `${num(x.minutes)} мин` : `${x.w ? `${num(x.w)} кг` : 'свой вес'}${x.reps ? ` ${x.times}×${sayReps(x.reps, x.to)}` : ''}`);
export const saySession = (l, s) => (isCardio(l) ? `${num(s.minutes)} мин${s.km ? `, ${num(s.km)} км` : ''}` : `${s.w ? `${num(s.w)} кг` : 'свой вес'} ${s.times}×${s.reps}${s.fail ? ' (не вышло)' : ''}`);
export const saySet = (s) => (s.minutes ? `${num(s.minutes)} мин${s.km ? `, ${num(s.km)} км` : ''}` : `${s.weight ? `${num(s.weight)} кг × ` : ''}${sayReps(s.reps, s.reps_to)}${s.weight ? '' : ' повт.'}`);
export const topSet = (l, sets) => { const m = sets.filter((s) => s.lift_id === l.id && !s.fail), f = isCardio(l) ? (s) => s.minutes || 0 : m.every((s) => !s.weight) ? (s) => s.reps : (s) => s.weight + s.reps / 1000; return m.length ? m.reduce((a, b) => (f(b) > f(a) ? b : a)) : null; };

// Путь к цели на один раз, например 100 кг
export function road(l, sets, on = today()) {
  if (!l.goal || isCardio(l)) return null;
  const mine = sets.filter((s) => s.lift_id === l.id && !s.fail && s.weight), fresh = mine.filter((s) => s.date >= addDays(on, -42)).map(est), work = l.work && l.work_reps ? est({ weight: l.work, reps: l.work_reps }) : 0;
  const now = Math.max(0, work, ...fresh), record = Math.max(0, ...mine.filter((s) => s.reps === 1).map((s) => s.weight)); if (!now) return { goal: l.goal, by: l.goal_date, now: null };
  const weeks = l.goal_date ? days(on, l.goal_date) / 7 : null, need = weeks > 0 ? (l.goal - now) / weeks : null, pct = need ? need / now * 100 : null;
  const old = mine.filter((s) => s.date >= addDays(on, -84)), first = old.toSorted((a, b) => (a.date < b.date ? -1 : 1))[0], span = first ? days(first.date, on) / 7 : 0, start = first && Math.max(...old.filter((s) => s.date <= addDays(first.date, 7)).map(est)), rate = span >= 3 ? (now - start) / span : null;
  return { goal: l.goal, by: l.goal_date, now, record, weeks, need, rate, won: record >= l.goal, level: record >= l.goal ? 'won' : need == null ? '' : need <= 0 ? 'ok' : pct <= 1 ? 'ok' : pct <= 2 ? 'hard' : 'wild', at: rate > 0.05 ? addDays(on, Math.ceil((l.goal - now) / rate * 7)) : null };
}

// Записать подход. Рабочий вес меняется вместе с ним, пробы максимума его не трогают.
export async function logSet(l, v, { id, date = today(), remember = true } = {}) {
  const run = isCardio(l), made = await t('sets').add({ ...(id && { id }), lift_id: l.id, date, weight: 0, reps: 1, times: 1, ...v });
  if (remember && !isTry(l, made)) { const w = run ? { work_min: made.minutes, work_km: made.km ?? l.work_km } : { work: made.weight, work_reps: l.work_reps || made.reps, work_reps_to: l.work_reps ? l.work_reps_to : made.reps_to, work_times: l.work_times || made.times }; if (Object.entries(w).some(([k, x]) => l[k] !== x)) { await t('lifts').set(l.id, w); await refreshNotes(l.id); } }
  return made;
}
// В календаре рядом с тренировкой стоят упражнения с весами: обновляем их, когда вес поменялся
export async function refreshNotes(lift) { const links = await t('workout_lifts').list(); for (const w of new Set(links.filter((x) => x.lift_id === lift).map((x) => x.workout_id))) await api(`workout-event/${w}`, 'PUT', {}); }
// Галочка в плане этого дня ставится сама
export async function tickWorkout(w, date) { const d = await api(`day/${date}`), ev = d.events.find((x) => x.id === w.event_id), it = d.items.find((x) => x.title === w.title); if (ev && !ev.done) await api(`event-done/${ev.id}/${date}`, 'PUT', { done: true }); else if (it && !it.done) await t('plan_items').set(it.id, { done: 1 }); }
