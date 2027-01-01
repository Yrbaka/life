// Личный бот в Telegram. Сервера нет: ботом работает само открытое LIFE, а между ними только Telegram.
// Уходит зал (упражнения, веса, повторы) и питание, если оно включено в настройках. Отвечает бот одному человеку.
import { S, h, btn, icon, form, dialog, toast, today, addDays, weekday, WD, monday, dayName, long, near } from './ui.js';
import { t, api } from './api.js';
import { table, write, sync, status, onChange, touched, device } from './store.js';
import { isCardio, kcalOf } from './backend.js';
import { target, plan, sayPlan, saySession, saySet, topSet, logSet, logPlan, unlog, markFail, tickLift, isTry, stepOf, speedOf, refreshNotes, choices, setAim, hasAim, diff, weekReport, road } from './train.js';

const get = (k) => table('settings').get(k)?.value || '', put = (o) => write(Object.entries(o).map(([id, value]) => (value == null ? { table: 'settings', id, del: true } : { table: 'settings', id, set: { value: String(value) } })));
const state = () => { try { return JSON.parse(get('tg_state')) || {}; } catch { return {}; } }, keep = (o) => put({ tg_state: JSON.stringify({ ...state(), ...o }) });
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
export const live = { on: false, text: '' };

async function call(method, data = {}, token = get('tg_token'), limit = 15000) {
  let res; const stop = new AbortController(), timer = setTimeout(() => stop.abort(), limit);
  const body = new URLSearchParams(Object.entries(data).filter(([, v]) => v != null).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : String(v)]));
  try { res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token).replace('%3A', ':')}/${method}`, { method: 'POST', body, signal: stop.signal, cache: 'no-store', referrerPolicy: 'no-referrer', credentials: 'omit' }); } catch { throw Object.assign(new Error('Нет связи с Telegram'), { soft: true }); } finally { clearTimeout(timer); }
  const x = await res.json().catch(() => ({}));
  if (!x.ok) throw Object.assign(new Error(res.status === 401 || res.status === 404 ? 'Telegram не узнал ключ бота' : x.description || `Telegram ответил ошибкой ${res.status}`), { code: res.status, after: x.parameters?.retry_after, dead: res.status === 401 || res.status === 404 });
  return x.result;
}
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
// Склеить части, пока влезают в одно сообщение: резать посередине нельзя, сломается оформление
const fit = (parts, gap = '\n\n') => { let out = ''; for (const x of parts.filter(Boolean)) { if (out.length + x.length > 3900) return `${out}${gap}…`; out += (out ? gap : '') + x; } return out; };

// ---------- что показывает ----------
const foodOn = () => get('tg_food') !== 'off';
async function load() { const [workouts, links, lifts, sets, diet, foods, meals] = await Promise.all([t('workouts').list(), t('workout_lifts').list(), t('lifts').list(), t('sets').list(), ...(foodOn() ? [t('diet').list(), t('foods').list(), t('meals').list()] : [[], [], []])]); return { workouts, lifts, sets, diet, foods, meals, of: (w) => links.filter((x) => x.workout_id === w.id).map((x) => lifts.find((l) => l.id === x.lift_id)).filter((l) => l && !l.archived) }; }
const on = (d, date) => d.workouts.filter((w) => w.weekdays.split(',').includes(String(weekday(date)))), doneOn = (d, l, date) => d.sets.filter((s) => s.lift_id === l.id && s.date === date && !isTry(l, s));
const kgs = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
// 🔼 +2,5 кг, 🔼 +1 подх.
const jump = (p, x) => { const n = p.past && x && x.kind !== 'done' ? diff(p.past, x) : ''; return n ? ` ${n.startsWith('−') ? '🔽' : '🔼'} ${n}` : ''; };
const fold = (lines) => `<blockquote expandable>${lines.join('\n')}</blockquote>`;
// Сверху только то, что делать сегодня. Прошлая неделя и рекорды свёрнуты.
function dayText(d, date) {
  const list = on(d, date), head = `${dayName(date)}, ${long(date)}`; if (!list.length) return `😌 <b>${head}</b>\nТренировки нет, отдыхай.`;
  return fit(list.flatMap((w) => {
    const own = d.of(w), did = own.filter((l) => doneOn(d, l, date).length).length;
    const rows = own.map((l, i) => { const p = plan(l, d.sets, date), now = target(l, d.sets, date), made = doneOn(d, l, date); return made.length ? `✅ ${esc(l.title)}\n      ${made.some((s) => s.fail) ? 'не вышло, ' : ''}${madeText(made)}` : `${i + 1}. <b>${esc(l.title)}</b>${p.past ? `\n      на прошлой неделе ${saySession(l, p.past)}` : ''}\n      ${now ? `${p.past ? (jump(p, now) ? 'сегодня пробуй ' : 'сегодня так же: ') : ''}<b>${sayPlan(now)}</b>${jump(p, now)}` : 'вес не указан'}`; });
    const more = own.map((l) => { const top = topSet(l, d.sets); return top ? `${esc(l.title)}: ${saySet(top)}` : ''; }).filter(Boolean);
    return [`🏋️ <b>${esc(w.title)}</b>\n${head}${w.start ? `, ${w.start}` : ''}${own.length ? `\n${did === own.length ? '🏁 Всё сделано' : `Сделано ${did} из ${own.length}`}` : ''}`, rows.join('\n\n'), more.length && fold(['<b>Рекорды</b>', ...more])];
  }));
}
const madeText = (made) => made.map((m) => (m.times > 1 && !m.minutes ? `${m.weight ? `${kgs(m.weight)} кг ` : ''}${m.times}×${m.reps_to ? `${m.reps}–${m.reps_to}` : m.reps}` : saySet(m))).join(', ');
// Вся неделя: каждая тренировка свёрнута, разворачивается нажатием
function weekText(d) {
  const first = (w) => Math.min(...w.weekdays.split(',').filter(Boolean).map(Number), 9), list = d.workouts.toSorted((a, b) => first(a) - first(b));
  return fit([`📌 <b>Программа</b>\nНеделя с ${long(monday(today()))}. Стрелка: вес на следующую.`, ...list.map((w) => `<b>${w.weekdays.split(',').filter(Boolean).map((x) => WD[x]).join(', ').toUpperCase() || 'БЕЗ ДНЯ'} · ${esc(w.title)}</b>\n${fold(d.of(w).map((l) => { const p = plan(l, d.sets), a = p.now, b = p.next, same = !b || !a || !diff(a, b); return `${p.done ? '✅' : '▫️'} ${esc(l.title)}: ${a ? `<b>${sayPlan(a)}</b>` : 'не указан'}${same ? '' : ` → ${sayPlan(b)}`}`; }).concat(d.of(w).length ? [] : ['упражнений пока нет']))}`)]);
}

// ---------- настройка весов кнопками ----------
const COLD = '\n\n<i>Кнопки здесь срабатывают, пока LIFE где-то открыт.</i>';
function pickView(d) {
  const now = on(d, today()).flatMap((w) => d.of(w)), list = [...now, ...d.lifts.filter((l) => !l.archived)].filter((l, i, a) => a.indexOf(l) === i).slice(0, 60), rows = [];
  for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2).map((l) => ({ text: l.title, callback_data: `l:${l.id}` })));
  return { text: `⚙️ <b>Веса</b>\nВыбери упражнение.${now.length ? ' Сегодняшние сверху.' : ''}${COLD}`, markup: { inline_keyboard: [...rows, [{ text: 'Закрыть', callback_data: 'x' }]] } };
}
// Что именно крутим: эту неделю, а если она уже сделана, то следующую
const knob = (l, sets) => { const p = plan(l, sets); return { p, which: p.done ? 'next' : 'now', x: p.done ? p.next : p.now, week: p.done ? addDays(monday(today()), 7) : monday(today()) }; };
const two = (list) => list.reduce((a, x, i) => { if (i % 2) a.at(-1).push(x); else a.push([x]); return a; }, []);
const back = (l) => [{ text: '‹ Другое', callback_data: 'L' }, { text: '✅ Готово', callback_data: `ok:${l.id}` }];
const ways = (l, p, which, but = '') => two(choices(l, p, which).filter((c) => sayPlan(isCardio(l) ? { cardio: true, minutes: c.aim.aim, speed: c.aim.aim_speed, km: c.aim.aim_km } : { w: c.aim.aim, reps: c.aim.aim_reps, times: c.aim.aim_times }) !== but).map((c) => ({ text: c.label, callback_data: `c:${l.id}:${c.id}` })));
// Упражнение ещё не сделано: что пробовать на этой неделе. Уже сделано: получилось ли и что дальше.
function cardView(d, l) {
  const { p, which, x } = knob(l, d.sets), run = isCardio(l), b = (text, act) => ({ text, callback_data: `s:${l.id}:${act}` }), st = stepOf(l) || 2.5; if (p.done) return askView(d, l);
  const text = [`⚙️ <b>${esc(l.title)}</b>`, p.past ? `На прошлой неделе: ${saySession(l, p.past)}` : '', `Эта неделя: <b>${x ? sayPlan(x) : 'не указано'}</b>${x?.why ? `\n${esc(x.why)}` : ''}`].filter(Boolean).join('\n') + COLD;
  const rows = run ? [[b('−1 км/ч', 'v:-1'), b('−0,5', 'v:-0.5'), b('+0,5', 'v:0.5'), b('+1 км/ч', 'v:1')], [b('−5 мин', 'w:-5'), b('−1', 'w:-1'), b('+1', 'w:1'), b('+5 мин', 'w:5')]] : [[b(`−${kgs(st)} кг`, `w:${-st}`), b('−1', 'w:-1'), b('+1', 'w:1'), b(`+${kgs(st)} кг`, `w:${st}`)], [b('− повтор', 'r:-1'), b('+ повтор', 'r:1')], [b('− подход', 't:-1'), b('+ подход', 't:1')]];
  if (x?.kind === 'hand') rows.push([b('↩️ Как предлагает LIFE', 'o:0')]);
  return { text, markup: { inline_keyboard: [...(p.past ? ways(l, p, which) : []), ...rows, ...(x ? [[{ text: '🏋️ Сделал', callback_data: `g:${l.id}` }]] : []), back(l)] } };
}
const doneText = (l, p) => `${p.last.fail ? '📝' : '✅'} <b>${esc(l.title)}</b>\n${saySession(l, p.last)}`;
function askView(d, l, extra = '') {
  const p = plan(l, d.sets), yes = p.next?.kind === 'hand' ? null : p.next;
  return { text: `${doneText(l, p)}${extra}\n\n${p.last.fail ? 'Бывает. Что на следующей неделе?' : '<b>Получилось?</b> Что на следующей неделе?'}${p.next?.kind === 'hand' ? `\nСейчас твой выбор: <b>${sayPlan(p.next)}</b>` : ''}`, markup: { inline_keyboard: [...(yes ? [[{ text: `${p.last.fail ? '🔁 Ещё раз' : '👍 Да, дальше'} ${sayPlan(yes)}`, callback_data: `y:${l.id}` }]] : []), ...ways(l, p, 'next', yes ? sayPlan(yes) : ''), [p.last.fail ? { text: '✅ Всё-таки вышло', callback_data: `f:${l.id}:0` } : { text: '❌ Не вышло', callback_data: `f:${l.id}:1` }, { text: '✏️ Исправить', callback_data: `e:${l.id}` }], [{ text: '↩️ Не сделано, убрать', callback_data: `u:${l.id}` }]] } };
}
const settled = (d, l) => { const p = plan(l, d.sets); return { text: `${p.done ? doneText(l, p) : `⚙️ <b>${esc(l.title)}</b>`}\n${p.done ? 'Следующая неделя' : 'Эта неделя'}: <b>${sayPlan(p.done ? p.next : p.now)}</b>${p.done && diff(p.now, p.next) ? ` ${diff(p.now, p.next).startsWith('−') ? '🔽' : '🔼'} ${diff(p.now, p.next)}` : ''}\nНапомню в день тренировки.`, markup: { inline_keyboard: [[{ text: 'Изменить', callback_data: `l:${l.id}` }]] } }; };
// Поправить уже записанное: последний подход последнего дня
const lastSet = (d, l) => { const own = d.sets.filter((s) => s.lift_id === l.id && !isTry(l, s)), day = own.reduce((a, s) => (s.date > a ? s.date : a), ''), list = own.filter((s) => s.date === day), top = Math.max(...list.map((s) => s.weight || 0)); return list.findLast((s) => (s.weight || 0) === top) || null; };
function editView(d, l) {
  const s = lastSet(d, l), b = (text, act) => ({ text, callback_data: `e:${l.id}:${act}` }), st = stepOf(l) || 2.5; if (!s) return cardView(d, l);
  const rows = isCardio(l) ? [[b('−1 км/ч', 'v:-1'), b('−0,5', 'v:-0.5'), b('+0,5', 'v:0.5'), b('+1 км/ч', 'v:1')], [b('−5 мин', 'm:-5'), b('−1', 'm:-1'), b('+1', 'm:1'), b('+5 мин', 'm:5')]] : [[b(`−${kgs(st)} кг`, `w:${-st}`), b('−1', 'w:-1'), b('+1', 'w:1'), b(`+${kgs(st)} кг`, `w:${st}`)], [b('− повтор', 'r:-1'), b('+ повтор', 'r:1')], [b('− подход', 't:-1'), b('+ подход', 't:1')]];
  return { text: `✏️ <b>${esc(l.title)}</b>, ${near(s.date)}\nЗаписано: <b>${madeText(d.sets.filter((x) => x.lift_id === l.id && x.date === s.date && !isTry(l, x)))}</b>`, markup: { inline_keyboard: [...rows, [{ text: '✅ Готово', callback_data: `q:${l.id}` }]] } };
}
async function amend(d, l, act, by) {
  const s = lastSet(d, l), up = (n, lo, hi) => Math.min(hi, Math.max(lo, Math.round((n + by) * 100) / 100)); if (!s) return;
  const v = { w: { weight: up(s.weight || 0, 0, 600) }, r: { reps: up(s.reps, 1, 1000), reps_to: null }, t: { times: up(s.times, 1, 50) }, m: { minutes: up(s.minutes || 0, 1, 600) }, v: { speed: up(speedOf(s) || 8, 1, 40), km: s.km ? Math.round(up(speedOf(s) || 8, 1, 40) * s.minutes / 6) / 10 : null } }[act]; if (!v) return;
  await t('sets').set(s.id, v); if (act === 'w' && l.work === s.weight) await t('lifts').set(l.id, { work: v.weight }); if (act === 'm' && l.work_min === s.minutes) await t('lifts').set(l.id, { work_min: v.minutes }); if (act === 'v' && !s.fail) await t('lifts').set(l.id, { work_speed: v.speed, work_km: v.km });
}
async function turn(d, l, act, by) {
  const { x, which } = knob(l, d.sets), up = (n, lo, hi) => Math.min(hi, Math.max(lo, Math.round((n + by) * 100) / 100));
  if (act === 'o') return setAim(l, which, null);
  if (isCardio(l)) return !x ? t('lifts').set(l.id, { work_min: up(20, 1, 600) }) : setAim(l, which, { aim: act === 'w' ? up(x.minutes, 1, 600) : x.minutes, aim_speed: act === 'v' ? up(x.speed || 8, 1, 40) : x.speed });
  if (!x) return t('lifts').set(l.id, { work: act === 'w' ? up(0, 0, 600) : 0, work_reps: l.work_reps || 8, work_times: l.work_times || 3 });
  return setAim(l, which, { aim: act === 'w' ? up(x.w, 0, 600) : x.w, aim_reps: act === 'r' ? up(x.reps, 1, 1000) : x.reps, aim_times: act === 't' ? up(x.times, 1, 50) : x.times });
}
// Что делает нажатая кнопка: ответ – новый вид сообщения
async function press(d, l, [kind, id, act, by], mid) {
  const again = async (view) => { const f = await load(); return view(f, f.lifts.find((x) => x.id === l.id)); }, p = l && plan(l, d.sets), which = p?.done ? 'next' : 'now';
  if (kind === 'L') return pickView(d); if (kind === 'x') return { gone: true };
  if (kind === 'n') return addFresh(mid);
  // Список упражнений дня: из него же задаём вопрос и в него возвращаемся
  if (kind === 'o') { await keep({ list: { mid, w: Number(id) || 0, date: dc(act) } }); return listView(d, dc(act), Number(id) || 0); }
  if (kind === 'ow') { await keep({ list: { mid, w: 0, date: dc(id) } }); return workoutsView(d, dc(id)); }
  if (kind === 'ka') { const date = dc(act); for (const l0 of ownOf(d, date, id).flatMap((w) => d.of(w))) { const f = await load(), x = f.lifts.find((y) => y.id === l0.id); if (!doneOn(f, x, date).length && target(x, f.sets, date) && await logPlan(x, f.sets, { date })) await tickLift(x, date); } return listView(await load(), date, Number(id) || 0); }
  if (['fd', 'm', 'b', 'bl', 'bh', 'bx'].includes(kind)) {
    if (!foodOn()) return { text: 'Питание в боте выключено.' }; const date = dc(['fd', 'bl', 'bh'].includes(kind) ? id : act), num_ = Number(id);
    if (kind === 'bl') return quickView(d, date); if (kind === 'bh') return { list: true, text: HOWEAT, markup: { inline_keyboard: [[{ text: '‹ К питанию', callback_data: `fd:${cd(date)}` }]] } };
    let note = ''; if (kind === 'm' && d.diet.some((x) => x.id === num_)) await api(`eat/${num_}/${date}`, 'PUT', { done: by === '1' });
    if (kind === 'b') { const f = d.foods.find((x) => x.id === num_); if (f) { const m = await addFood(f, f.grams, date); await keep({ last: { meals: [m.id] } }); note = `✅ ${esc(f.title)}, ${f.grams} г`; } }
    if (kind === 'bx' && d.meals.some((m) => m.id === num_)) await t('meals').del(num_);
    return foodView(await load(), date, note);
  }
  if (!l) return null;
  if (kind === 'k') {
    const date = dc(act), w = Number(by) || 0; await keep({ list: { mid, w, date } });
    if (!doneOn(d, l, date).length) { if (!target(l, d.sets, date)) return cardView(d, l); await logPlan(l, d.sets, { date }); await tickLift(l, date); }
    return again(askView);
  }
  const home = state().list?.mid === mid ? state().list : null, home_ = async (note) => listView(await load(), home.date, home.w, note);
  if (kind === 'l' || kind === 'q') return cardView(d, l);
  if (kind === 's' && 'wrtov'.includes(act) && Number.isFinite(Number(by))) { await turn(d, l, act, Number(by)); await refreshNotes(l.id); return again(cardView); }
  if (kind === 'c') { const c = choices(l, p, which).find((x) => x.id === act); if (!c) return cardView(d, l); if (p.done && p.last.fail && act !== 's' && act !== 'b') await markFail(l, p.last.date, false); await setAim((await t('lifts').list()).find((x) => x.id === l.id), which, c.aim); if (home) { const f = await load(), y = f.lifts.find((x) => x.id === l.id), q = plan(y, f.sets); return home_(`${q.done ? '✅' : '⚙️'} ${esc(y.title)}: ${q.done ? 'следующая неделя' : 'сегодня'} <b>${sayPlan(q.done ? q.next : q.now)}</b>`); } return again(settled); }
  if (kind === 'y') return home ? home_(`✅ ${esc(l.title)}: следующая неделя <b>${sayPlan(p.next)}</b>`) : settled(d, l);
  if (kind === 'f' && p.done) { await markFail(l, p.last.date, act === '1'); if (act === '1' && hasAim(l)) await setAim(l, 'next', null); return again(askView); }
  if (kind === 'u') { if (p.done) await unlog(l, home && doneOn(d, l, home.date).length ? home.date : undefined); if (home) return home_(`↩️ ${esc(l.title)}: снова не сделано`); return { ...(await again(cardView)), fresh: `↩️ ${esc(l.title)}: снова не сделано.` }; }
  if (kind === 'g') { if (!p.done) { await logPlan(l, d.sets, {}); await tickLift(l, today()); } return { ...(await again(askView)), ...(!home && { fresh: 'next' }) }; }
  if (kind === 'e') { if (act && Number.isFinite(Number(by))) { await amend(d, l, act, Number(by)); await refreshNotes(l.id); return again(editView); } return editView(d, l); }
  if (kind === 'a') { const w = d.workouts.find((x) => x.id === Number(act)); if (w && !d.of(w).some((x) => x.id === l.id)) await t('workout_lifts').add({ workout_id: w.id, lift_id: l.id, sort: d.of(w).length }); await refreshNotes(l.id); return { text: `➕ «${esc(l.title)}» теперь в тренировке «${esc(w?.title || '')}».`, fresh: 'next' }; }
  if (kind === 'ok' && home) return home_(''); if (kind === 'ok') return { ...settled(d, l), fresh: 'next' };
  return null;
}
// Нажатия на кнопки под сообщением
async function taps(list) {
  const views = new Map(), chat = get('tg_chat'); let news_ = null;
  for (const { update_id, callback_query: q } of list) {
    if (!chat || String(q.from?.id) !== chat || String(q.message?.chat?.id) !== chat) continue; // чужие нажатия не считаются
    if ((state().tap || 0) >= update_id && update_id > (state().tap || 0) - 1000) continue; // это нажатие уже обработало другое устройство
    const parts = String(q.data || '').split(':'), d = await load(), mid = q.message.message_id, v = await press(d, d.lifts.find((x) => x.id === Number(parts[1])), parts, mid).catch((e) => ({ text: `Не получилось: ${esc(e.message)}` }));
    if (v?.markup && !v.list && state().list?.mid === mid) v.markup = { inline_keyboard: [...v.markup.inline_keyboard, [{ text: '‹ К списку', callback_data: `o:${state().list.w}:${cd(state().list.date)}` }]] };
    if (v) { views.set(mid, v); if (v.fresh) news_ = v.fresh; }
    await keep({ tap: update_id });
    call('answerCallbackQuery', { callback_query_id: q.id }).catch(() => {});
  }
  if (!views.size) return; touched();
  for (const [message_id, v] of views) if (v.gone) await call('deleteMessage', { chat_id: chat, message_id }).catch(() => {}); else await call('editMessageText', { chat_id: chat, message_id, text: v.text, parse_mode: 'HTML', reply_markup: v.markup }).catch((e) => { if (e.soft || e.after) throw e; });
  if (news_) { const d = await load(); await say(news_ === 'next' ? ahead(d, today()) : news_, keys(d, today()), true); }
}
// Кнопки под полем ввода всегда одни и те же
const keys = () => ({ keyboard: [[{ text: '🏋️ Отметить' }, ...(foodOn() ? [{ text: '🍽 Питание' }] : [])], [{ text: 'Сегодня' }, { text: 'Программа' }, { text: '📊 Итоги' }], [{ text: '⚙️ Веса' }, { text: '➕ Новое' }, { text: 'Отмена' }]], resize_keyboard: true, is_persistent: true, input_field_placeholder: 'жим лёжа 72,5 на 1' });
const cd = (date) => date.replaceAll('-', ''), dc = (x) => (/^\d{8}$/.test(x || '') ? `${x.slice(0, 4)}-${x.slice(4, 6)}-${x.slice(6)}` : today());
const dayButtons = (d, date) => ({ inline_keyboard: [[{ text: '🏋️ Отметить упражнения', callback_data: `o:0:${cd(date)}` }], ...(foodOn() ? [[{ text: '🍽 Питание', callback_data: `fd:${cd(date)}` }]] : [])] });

// ---------- разбор недели ----------
// Честные цифры и поддержка: просевший вес не провал, а повод понять, что делать дальше
const pickOne = (list, seed) => list[[...seed].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % list.length];
function reportText(d, mon) {
  const used = new Set(d.workouts.flatMap((w) => d.of(w)).map((l) => l.id)), r = weekReport({ ...d, used }, mon), up = r.of('up'), same = r.of('same'), down = [...r.of('down'), ...r.of('hard')], first = r.of('first'), thisWeek = monday(today()) === mon, goal = (l) => { const p = plan(l, d.sets); return thisWeek || p.done ? p.next : p.now; };
  const s = (x, y) => saySession(x.l, y).replace(' (не вышло)', ''), more = (a, b, f, unit) => { const n = Math.round((a - b) * 10) / 10; return !b || !n ? '' : n > 0 ? ` (+${f(n)} ${unit})` : ` (было ${f(b)})`; }, tons = (n) => kgs(Math.round(n / 100) / 10);
  const head = `📊 <b>Разбор недели</b>\n${long(mon)} – ${long(addDays(mon, 6))}`;
  if (!r.rows.length) return `${head}\n\nТренировок не было. Такое бывает, сила за неделю никуда не уходит.\n\n<b>Вернуться легко:</b> возьми прежние веса и сделай хотя бы одну тренировку. Напиши <b>Программа</b>, там всё готово.`;
  const total = [`<b>Тренировок: ${r.days}</b>${r.daysWas ? r.days > r.daysWas ? `, на ${r.days - r.daysWas} больше, чем неделей раньше` : r.days === r.daysWas ? ', столько же, сколько неделей раньше' : `, неделей раньше ${r.daysWas}` : ''}`, r.tons ? `Поднял за неделю ${tons(r.tons)} т${more(Math.round(r.tons / 100) / 10, Math.round(r.tonsWas / 100) / 10, kgs, 'т')}` : '', r.minutes ? `Кардио ${kgs(r.minutes)} мин${more(r.minutes, r.minutesWas, kgs, 'мин')}` : ''].filter(Boolean).join('\n');
  const grew = up.length ? `💪 <b>Выросло: ${up.length}</b>\n${up.map((x) => `${esc(x.l.title)}: ${s(x, x.a)} → <b>${s(x, x.b)}</b> (${x.diff})`).join('\n')}` : '', records = r.best.length ? `🏆 <b>Новые рекорды</b>\n${r.best.map((x) => `${esc(x.l.title)}: <b>${saySet(x.top)}</b>, было ${saySet(x.before)}`).join('\n')}` : '';
  const keep_ = same.length ? `➡️ <b>На том же уровне: ${same.length}</b>\n${same.map((x) => { const g = goal(x.l); return `${esc(x.l.title)}: ${s(x, x.b)}${g && diff({ ...x.b, cardio: isCardio(x.l) }, g) && !diff({ ...x.b, cardio: isCardio(x.l) }, g).startsWith('−') ? `, теперь пробуй <b>${sayPlan(g)}</b>` : ''}`; }).join('\n')}\n<i>${pickOne(['Удержать вес тоже работа: тело к нему привыкает, и следующий шаг даётся легче.', 'Ровная неделя – это фундамент. С него и растут.', 'Ты не потерял ни килограмма. Теперь можно добавить повтор или подход.'], `${mon}s`)}${same.some((x) => x.held >= 3) ? `\n${esc(same.find((x) => x.held >= 3).l.title)} стоит уже ${same.find((x) => x.held >= 3).held}-ю тренировку. Попробуй +1 повторение, так сдвинуть проще, чем весом.` : ''}</i>` : '';
  const hard = down.length ? `🔁 <b>Далось тяжело: ${down.length}</b>\n${down.map((x) => { const g = goal(x.l); return `${esc(x.l.title)}: ${x.kind === 'hard' ? `${s(x, x.b)} пока не вышло` : `${s(x, x.a)} → ${s(x, x.b)}`}${g ? `. Дальше <b>${sayPlan(g)}</b>` : ''}`; }).join('\n')}\n<i>${pickOne(['Одна слабая неделя не забирает силу. Чаще всего дело в сне, еде или усталости.', 'Это не шаг назад. Ты нашёл свой предел, а растут как раз возле него.', 'Бывает у всех, кто берёт серьёзные веса. Отдохни, поешь и попробуй снова.'], `${mon}d`)}</i>` : '';
  const fresh = first.length ? `✨ <b>Первый раз</b>\n${first.map((x) => `${esc(x.l.title)}: ${s(x, x.b)}`).join('\n')}` : '', wait_ = r.missed.length && !thisWeek ? `⏳ <b>Ждут на этой неделе</b>\n${r.missed.slice(0, 12).map((l) => esc(l.title)).join(', ')}` : '';
  const way = d.lifts.filter((l) => !l.archived && l.goal).map((l) => { const x = road(l, d.sets); return x?.now ? `🎯 ${esc(l.title)}: цель ${kgs(x.goal)} кг. ${x.record ? `Уже поднято ${kgs(x.record)}, ` : ''}по расчёту сейчас примерно ${Math.round(x.now)} кг на раз${x.won ? '. Цель взята!' : `, осталось ${Math.max(0, Math.round(x.goal - Math.max(x.now, x.record)))} кг`}` : ''; }).filter(Boolean).join('\n');
  const end = up.length && !down.length ? 'Сильная неделя: есть рост, и ничего не просело. Так держать!' : up.length > down.length ? 'Вперёд больше, чем назад. Именно так и растут.' : up.length ? 'Рост есть даже в непростую неделю. Продолжай.' : down.length ? `Неделя была непростая, но ты пришёл${r.days > 1 ? ` ${r.days} раза`.replace(/(\d+) раза/, (_, n) => `${n} ${n < 5 ? 'раза' : 'раз'}`) : ''}. Это главное, веса догонят.` : 'Ты держишь уровень. Один маленький плюс на этой неделе, и будет рост.';
  return fit([head, total, records, grew, keep_, hard, fresh, wait_, way, `<b>${end}</b>`]);
}

// ---------- отметить упражнения ----------
const ownOf = (d, date, wid) => (Number(wid) ? d.workouts.filter((w) => w.id === Number(wid)) : on(d, date));
function listView(d, date, wid = 0, note = '') {
  const ws = ownOf(d, date, wid), own = ws.flatMap((w) => d.of(w)).filter((l, i, a) => a.indexOf(l) === i), is = (l) => doneOn(d, l, date).length > 0, left = own.filter((l) => !is(l)), did = own.filter(is), D = cd(date);
  const others = [{ text: 'Другая тренировка', callback_data: `ow:${D}` }];
  if (!own.length) return { list: true, text: `${note ? `${note}\n\n` : ''}😌 <b>${dayName(date)}, ${long(date)}</b>\nПо программе ничего нет.`, markup: { inline_keyboard: [others] } };
  const row = (l) => { const x = is(l) ? null : target(l, d.sets, date), made = doneOn(d, l, date); return [{ text: `${is(l) ? (made.some((s) => s.fail) ? '📝' : '✅') : '⬜'} ${l.title}: ${is(l) ? madeText(made) : x ? sayPlan(x) : 'вес не указан'}`, callback_data: `k:${l.id}:${D}:${wid}` }]; };
  return { list: true, text: `${note ? `${note}\n\n` : ''}🏋️ <b>${esc(ws.map((w) => w.title).join(', '))}</b>\n${dayName(date)}, ${long(date)}\n${left.length ? `Сделано ${did.length} из ${own.length}. Нажми на то, что сделал.` : '🏁 Всё сделано. Отличная работа!'}`, markup: { inline_keyboard: [...left.map(row), ...did.map(row), ...(left.length > 1 ? [[{ text: '✅ Отметить всё по плану', callback_data: `ka:${wid}:${D}` }]] : []), others] } };
}
const workoutsView = (d, date) => ({ list: true, text: '🏋️ <b>Какую тренировку отметить?</b>', markup: { inline_keyboard: [...two(d.workouts.map((w) => ({ text: w.title, callback_data: `o:${w.id}:${cd(date)}` }))), [{ text: '‹ Назад', callback_data: `o:0:${cd(date)}` }]] } });

// ---------- питание ----------
const whole_ = (n) => new Intl.NumberFormat('ru').format(Math.round(n));
const eatenOf = (list) => list.reduce((a, m) => { const k = m.grams / 100; a.kcal += kcalOf(m) * k; for (const x of 'pfc') a[x] += (m[x] || 0) * k; return a; }, { kcal: 0, p: 0, f: 0, c: 0 });
function foodView(d, date, note = '') {
  const mine = d.meals.filter((m) => m.date === date), sum = eatenOf(mine), aim = (k) => Number(S.settings[`b_${k}`]) || 0, D = cd(date), got = (x) => mine.find((m) => m.diet_id === x.id), extra = mine.filter((m) => !d.diet.some((x) => x.id === m.diet_id)), diet = d.diet.toSorted((a, b) => a.sort - b.sort || a.id - b.id);
  const part = aim('kcal') ? Math.min(10, Math.round(sum.kcal / aim('kcal') * 10)) : 0, macro = [['p', 'Белки'], ['f', 'Жиры'], ['c', 'Углеводы']].filter(([k]) => aim(k) || sum[k]).map(([k, n]) => `${n} ${whole_(sum[k])}${aim(k) ? ` из ${whole_(aim(k))}` : ''} г`).join('\n');
  const text = fit([note, `🍽 <b>Питание, ${near(date)}</b>\n<b>${whole_(sum.kcal)}</b>${aim('kcal') ? ` из ${whole_(aim('kcal'))}` : ''} ккал${aim('kcal') ? `\n${'🟩'.repeat(part)}${'⬜'.repeat(10 - part)}` : ''}${macro ? `\n${macro}` : ''}`,
    ...diet.map((x) => { const m = got(x); return `${m ? '✅' : '⬜'} <b>${esc(x.title)}</b>${x.hint ? ` ${esc(x.hint)}` : ''}, ${whole_(kcalOf(m || x))} ккал${m ? '' : x.text ? `\n${esc(x.text.length > 400 ? `${x.text.slice(0, 399)}…` : x.text)}` : ''}`; }),
    extra.length ? `<b>${diet.length ? 'Кроме рациона' : 'Съедено'}</b>\n${extra.map((m) => `${esc(m.title)}${m.whole ? '' : `, ${whole_(m.grams)} г`}: ${whole_(eatenOf([m]).kcal)} ккал`).join('\n')}` : '', !diet.length && !extra.length ? 'Рацион пока пуст. Добавь приёмы пищи в LIFE: Зал, Питание.' : '']);
  return { list: true, text, markup: { inline_keyboard: [...two(diet.map((x) => ({ text: `${got(x) ? '✅' : '⬜'} ${x.title}`, callback_data: `m:${x.id}:${D}:${got(x) ? 0 : 1}` }))), ...extra.slice(-6).map((m) => [{ text: `✖️ Убрать: ${m.title}`, callback_data: `bx:${m.id}:${D}` }]), [...(d.foods.length ? [{ text: '➕ Быстрые блюда', callback_data: `bl:${D}` }] : []), { text: '✏️ Другое', callback_data: `bh:${D}` }], [{ text: `‹ ${near(addDays(date, -1))}`, callback_data: `fd:${cd(addDays(date, -1))}` }, ...(date < today() ? [{ text: `${near(addDays(date, 1))} ›`, callback_data: `fd:${cd(addDays(date, 1))}` }] : [])]] } };
}
const HOWEAT = 'Просто напиши мне, что съел:\n<b>съел творог 200 г</b> – если блюдо есть в быстрых\n<b>съел шаурма 650 ккал 30 белка</b> – любое другое';
const quickView = (d, date) => ({ list: true, text: `➕ <b>Быстрые блюда, ${near(date)}</b>\nНажми, чтобы записать обычную порцию. Другой вес напиши словами: <b>съел творог 200 г</b>`, markup: { inline_keyboard: [...two(d.foods.toSorted((a, b) => a.title.localeCompare(b.title, 'ru')).slice(0, 60).map((f) => ({ text: `${f.title}, ${f.grams} г`, callback_data: `b:${f.id}:${cd(date)}` }))), [{ text: '‹ К питанию', callback_data: `fd:${cd(date)}` }]] } });
const addFood = (f, grams, date, id) => t('meals').add({ ...(id && { id }), date, title: f.title, grams, kcal: f.kcal || 0, p: f.p, f: f.f, c: f.c, whole: 0 });
// «съел творог 200 г», «съел шаурма 650 ккал 30 белка», «съел завтрак»
async function eat(d, msg, upd) {
  if (!foodOn()) return 'Питание в боте выключено. Включить можно в LIFE: Настройки, Бот в Telegram.';
  const id = msg.date * 1e6 + (upd * 10) % 1e6, date = dateOf(msg), raw = norm(msg.text).replace(/^\p{L}+\s*/u, ''); if (!raw) return HOWEAT; if (d.meals.some((m) => m.id === id)) return null;
  let left = raw; const cutOut = (re) => { const m = re.exec(left); if (!m) return null; left = left.replace(m[0], ' '); return Number(m[1]); };
  const kcal = cutOut(/(\d+(?:\.\d+)?)\s*к?кал\p{L}*/u), p = cutOut(/(\d+(?:\.\d+)?)\s*(?:г\p{L}*\s*)?(?:белк\p{L}*|б)(?!\p{L})/u), grams = cutOut(/(\d+(?:\.\d+)?)\s*(?:г|гр|грам\p{L}*|мл)(?!\p{L})/u) ?? (kcal == null ? cutOut(/(\d+(?:\.\d+)?)\s*$/) : null), name = left.replace(/\s+/g, ' ').trim();
  if (name.length < 2 || grams > 5000 || kcal > 10000) return HOWEAT;
  const own = kcal == null && grams == null ? findLift(name, d.diet) : {}, food = kcal == null ? findLift(name, d.foods) : {};
  if (own.lift) { await api(`eat/${own.lift.id}/${date}`, 'PUT', { done: true }); return { food: date, note: `✅ ${esc(own.lift.title)}` }; }
  if (food.lift) { const m = await addFood(food.lift, Math.round(grams || food.lift.grams), date, id); await keep({ last: { meals: [m.id] } }); return { food: date, note: `✅ ${esc(m.title)}, ${m.grams} г: ${whole_(eatenOf([m]).kcal)} ккал` }; }
  if (food.many || own.many) return `Какое именно? ${(food.many || own.many).slice(0, 6).map((x) => `«${esc(x)}»`).join(', ')}`;
  if (kcal == null) return `«${esc(name)}» нет в быстрых блюдах. Напиши, сколько это калорий, например: <b>съел ${esc(name)} 400 ккал</b>`;
  const m = await t('meals').add({ id, date, title: name[0].toUpperCase() + name.slice(1), grams: 100, whole: 1, kcal, p: p || 0 }); await keep({ last: { meals: [m.id] } }); return { food: date, note: `✅ ${esc(m.title)}: ${whole_(kcal)} ккал` };
}
const HELP = ['Я показываю веса и записываю подходы. Можно нажимать кнопки или писать:', '• <b>жим лёжа 65</b> – сделал по плану с весом 65\n• <b>жим лёжа 65 3×6</b> – три подхода по 6\n• <b>жим лёжа 65 6 6 5</b> – повторы по подходам\n• <b>жим лёжа 72,5 на 1</b> – рекорд\n• <b>жим лёжа не вышло</b> – вес не прибавлю\n• <b>бег 13 км/ч 30 мин</b> или <b>бег 30 мин 4 км</b>', '<b>Новое упражнение</b>: <b>новое присед 60 3×10</b>', '<b>🏋️ Отметить</b>: список на сегодня, нажимаешь на то, что сделал. Потом спрошу, получилось ли, и что делать на следующей неделе.', '<b>🍽 Питание</b>: галочки рациона и калории за день. Или напиши: <b>съел творог 200 г</b>, <b>съел шаурма 650 ккал</b>', '<b>📊 Итоги</b>: разбор прошлой недели. По понедельникам присылаю его сам.', '<b>Поменять вес</b>, ничего не записывая: кнопка <b>⚙️ Веса</b> или <b>план жим лёжа 67,5 3×6</b>', '<b>Сегодня</b>, <b>Завтра</b>, день недели (<b>среда</b>), <b>Программа</b>, <b>Отмена</b>', 'Я отвечаю, пока LIFE где-то открыт: на ноутбуке или телефоне. Если закрыт, просто пиши: запишу, когда откроешь. Нажатия на кнопки тоже дождутся. Главное, открой его в течение суток, дольше Telegram сообщения не хранит.'].join('\n\n');

// ---------- разбор сообщений ----------
const norm = (s) => s.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\d.,×x*\/\s–—-]/gu, ' ').replace(/(\d)\s*[хx*×]\s*(?=\d)/g, '$1×').replace(/(\d),(?=\d)/g, '$1.').replace(/\s+/g, ' ').trim();
const words = (s) => s.split(/[^\p{L}]+/u).filter((w) => w.length > 2);
export function findLift(text, lifts, near_ = []) {
  const full = lifts.map((l) => [l, norm(l.title)]).filter(([, n]) => text === n || text.startsWith(`${n} `)).sort((a, b) => b[1].length - a[1].length)[0];
  if (full) return { lift: full[0], rest: text.slice(full[1].length).trim() };
  const at = text.search(/\d/), head = at < 0 ? text : text.slice(0, at), rest = at < 0 ? '' : text.slice(at), ask = words(head); if (!ask.length) return { rest };
  const same = (a, b) => { const n = Math.min(5, a.length, b.length); return n >= 3 && a.slice(0, n) === b.slice(0, n); };
  const list = lifts.map((l) => { const own = words(norm(l.title)), hit = ask.filter((a) => own.some((b) => same(a, b))).length; return { l, all: hit === ask.length, share: hit / Math.max(1, own.length), near: near_.includes(l.id) }; }).filter((x) => x.all).sort((a, b) => b.share - a.share || b.near - a.near);
  if (!list.length) return { rest, none: true };
  // Одно общее слово вроде «жим» подходит многим: угадывать нельзя, спрашиваем
  const best = ask.length === 1 ? list : list.filter((x) => x.share === list[0].share), here = best.filter((x) => x.near);
  if (best.length === 1 || here.length === 1) return { lift: (here.length === 1 ? here : best)[0].l, rest };
  return { rest, many: best.map((x) => x.l.title) };
}
// Возвращает подходы [{weight, reps, times} | {minutes, km}] или null, если не понял
export function readNumbers(raw, l, now) {
  const s = raw.replace(/свой вес/g, ' ').replace(/повтор\p{L}*|подход\p{L}*|раза?(?=\s|$)|рекорд/gu, ' ').replace(/\s+/g, ' ').trim();
  if (isCardio(l)) {
    if (!s) return now?.minutes ? [{ minutes: now.minutes, speed: now.speed || null, km: now.km || null }] : null;
    const N = '(\\d+(?:\\.\\d+)?)\\s*', one = (tail) => { const m = new RegExp(N + tail, 'u').exec(s); return m ? Number(m[1]) : null; }, speed = one('км\\s*\\/?\\s*ч'), km = one('км(?!\\s*\\/?\\s*ч)'), min = one('(?:м(?!\\p{L})|мин)') ?? (speed == null && km == null && /^\d+(\.\d+)?$/.test(s) ? Number(s) : null);
    if (min == null && speed == null && km == null) return null; const v = { minutes: min ?? (km && speed ? Math.round(km / speed * 60) : now?.minutes), speed, km }; return v.minutes > 0 && v.minutes <= 600 && (km ?? 0) <= 200 && (speed ?? 0) <= 60 ? [v] : null;
  }
  const heavy = /кг|kg/.test(s) || !!now?.w || !now, x = s.replace(/кг|kg/g, ' ').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim(), times = now?.times || 1;
  const tail = (q, weight) => { let m; if (!q) return now?.reps || !weight ? [{ weight, reps: now?.reps || 1, reps_to: now?.to || null, times }] : null; if ((m = /^(\d+)×(\d+)(?:-(\d+))?$/.exec(q))) return [{ weight, times: Number(m[1]), reps: Number(m[2]), reps_to: m[3] ? Number(m[3]) : null }]; if (/^\d+(?:[\s/,]+\d+)*$/.test(q)) { const by = new Map(); for (const n of q.split(/[\s/,]+/).map(Number)) by.set(n, (by.get(n) || 0) + 1); return [...by].map(([reps, n]) => ({ weight, reps, times: n })); } return null; };
  let out;
  if (!x) out = now ? tail('', now.w || 0) : null;
  else if (heavy) { const m = /^(\d+(?:\.\d+)?)\s*(×|на|по)?\s*(.*)$/.exec(x); if (!m || (m[2] === '×' && m[3].includes('×'))) return null; out = tail(m[3], Number(m[1])); } else out = tail(x, 0);
  return out?.length && out.every((v) => v.weight <= 600 && v.reps > 0 && v.reps <= 1000 && v.times > 0 && v.times <= 50) ? out : null;
}
const dateOf = (msg) => { const d = new Date(msg.date * 1000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const COMMAND = { сегодня: 'today', today: 'today', завтра: 'tomorrow', программа: 'week', неделя: 'week', week: 'week', отмена: 'undo', undo: 'undo', веса: 'tune', новое: 'fresh', отметить: 'mark', тренировка: 'mark', питание: 'food', еда: 'food', итоги: 'report', итог: 'report', разбор: 'report', анализ: 'report', рацион: 'food', помощь: 'help', help: 'help', start: 'help' };

const DAYS = ['понедельник', 'вторник', 'сред', 'четверг', 'пятниц', 'суббот', 'воскресень'];
// «план жим лёжа 67,5 3×6»: поставить вес, а не записать подход
async function setPlan(d, raw) {
  const { lift: l, rest, many } = findLift(raw, d.lifts.filter((x) => !x.archived), on(d, today()).flatMap((w) => d.of(w)).map((x) => x.id));
  if (!l) return many ? `Какое именно? ${many.slice(0, 5).map((x) => `«${esc(x)}»`).join(', ')}` : 'Не нашёл такое упражнение. Напиши, например: план жим лёжа 67,5 3×6';
  const { x, which } = knob(l, d.sets), v = rest && readNumbers(rest, l, x)?.[0]; if (!v || (!isCardio(l) && x?.w && v.weight > x.w * 2)) return `${esc(l.title)}: не понял вес. Напиши, например: план ${esc(l.title.toLowerCase())} ${isCardio(l) ? '30 мин' : '67,5 3×6'}`;
  if (!x) await t('lifts').set(l.id, isCardio(l) ? { work_min: v.minutes, work_speed: v.speed, work_km: v.km } : { work: v.weight, work_reps: v.reps, work_reps_to: v.reps_to, work_times: v.times }); else await setAim(l, which, isCardio(l) ? { aim: v.minutes, aim_speed: v.speed, aim_km: v.km } : { aim: v.weight, aim_reps: v.reps, aim_times: v.times });
  await refreshNotes(l.id); const f = await load(), k = knob(f.lifts.find((y) => y.id === l.id), f.sets); return `⚙️ ${esc(l.title)}\n${which === 'now' ? 'Эта неделя' : 'Следующая неделя'}: <b>${sayPlan(k.x)}</b>`;
}
async function entry(d, msg, upd) {
  const raw = norm(msg.text), date = dateOf(msg), fail = /не (выш|смог|получ|дотян|сдел)/.test(raw) || msg.text.includes('❌'), rec = /(^|\s)рекорд/.test(raw), text = raw.replace(/скорость\p{L}*\s*(\d+(?:\.\d+)?)(?!\s*км)/u, '$1 км/ч').replace(/не (выш|смог|получ|дотян|сдел)\p{L}*/gu, ' ').replace(/(^|\s)рекорд\p{L}*/gu, ' ').replace(/\s+/g, ' ').trim();
  const live_ = d.lifts.filter((l) => !l.archived), { lift, rest, many } = findLift(text, live_, on(d, date).flatMap((w) => d.of(w)).map((l) => l.id));
  if (!lift) return many ? `Какое именно? ${many.slice(0, 5).map((x) => `«${esc(x)}»`).join(', ')}. Напиши название целиком.` : notFound(msg, upd);
  // Номер записи зависит от сообщения: два устройства не запишут одно и то же дважды
  const base = msg.date * 1e6 + (upd * 10) % 1e6; if (d.sets.some((s) => s.id === base)) return null;
  const now = target(lift, d.sets, date), list = readNumbers(rest, lift, now);
  if (!list) return `${esc(lift.title)}: не понял цифры. Напиши, например: ${esc(lift.title.toLowerCase())} ${isCardio(lift) ? '30 мин' : '65 3×6'}`;
  const old = topSet(lift, d.sets), known = Math.max(old?.weight || 0, now?.w || 0);
  if (known && list.some((v) => v.weight > known * 2)) return `${esc(lift.title)}: ${list[0].weight} кг? Это вдвое больше обычного. Проверь и напиши ещё раз.`;
  const made = [];
  for (const [i, v] of list.entries()) { const one = !isCardio(lift) && list.length === 1 && v.times === 1 && (rec || (v.reps <= 2 && v.weight > (now?.w || 0))); const cur = (await t('lifts').list()).find((l) => l.id === lift.id); made.push(await logSet(cur, { ...v, ...(one && { record: 1 }), ...(fail && { fail: 1 }) }, { id: base + i, date })); }
  await keep({ last: { ids: made.map((m) => m.id), lift: lift.id, date } });
  const fresh = await load(), top = topSet(lift, fresh.sets), best = !fail && old && top && top.id !== old.id && made.some((m) => m.id === top.id), l2 = fresh.lifts.find((l) => l.id === lift.id), nxt = plan(l2, fresh.sets, date).next;
  if (!made[0].record) await tickLift(lift, date);
  const less = !fail && !made[0].record && !isCardio(lift) && now && made.some((m) => m.reps < now.reps);
  const won = best ? `\n🏆 Новый рекорд! Было ${saySet(old)}` : '', rec_ = !!made[0].record;
  return { ask: rec_ || date !== today() ? null : lift.id, won, text: `${fail ? '📝' : '✅'} ${esc(lift.title)}\n<b>${fail && !rest ? `${saySet(made[0]).split(' ×')[0]}, не вышло` : madeText(made)}</b>${fail || less ? '\nНичего страшного, бывает.' : ''}${won}${nxt && !rec_ ? `\nСледующая неделя: ${sayPlan(nxt)}${nxt.kind === 'up' ? ' 🔼' : nxt.why ? `\n<i>${esc(nxt.why)}</i>` : ''}` : ''}` };
}
// Что дальше по сегодняшней тренировке
function ahead(d, date) {
  const own = on(d, date).flatMap((w) => d.of(w)).filter((l, i, a) => a.indexOf(l) === i), left = own.filter((l) => !doneOn(d, l, date).length), next = left[0], x = next && target(next, d.sets, date); if (!own.length) return 'Записал.';
  return next ? `Дальше: <b>${esc(next.title)}</b>${x ? ` ${sayPlan(x)}${jump(plan(next, d.sets, date), x)}` : ''}${left.length > 1 ? `\nОсталось: ${left.length}` : '\nЭто последнее.'}` : '🏁 Тренировка записана целиком. Отличная работа!';
}
// ---------- новое упражнение ----------
const HOWNEW = 'Напиши название и что сделал, например:\n<b>новое присед 60 3×10</b>\n<b>новое велосипед 20 мин</b>';
const notFound = async (msg, upd) => { const name = msg.text.replace(/[^\p{L}\d\s.,:×x*\/–—()-]/gu, ' ').trim(); if (!/^\p{L}{3}/u.test(name) || !/\d/.test(name)) return `Не нашёл упражнение: «${esc(msg.text.slice(0, 80))}». Напиши, например: жим лёжа 65 3×6`; await keep({ fresh: { text: name.slice(0, 200), date: msg.date, upd } }); return { card: { text: `Не нашёл такое упражнение: «${esc(name.slice(0, 80))}».\nДобавить его как новое и записать?`, markup: { inline_keyboard: [[{ text: '➕ Да, добавить', callback_data: 'n' }, { text: 'Нет', callback_data: 'x' }]] } } }; };
async function createLift(text, date, upd) {
  text = text.replace(/скорость\p{L}*\s*(\d+(?:[.,]\d+)?)(?!\s*км)/iu, '$1 км/ч');
  const d = await load(), at = text.search(/\d/), title = (at < 0 ? text : text.slice(0, at)).replace(/скорость\p{L}*\s*$/iu, '').replace(/[\s,.:–—-]+$/u, '').trim(), run = /\d\s*(мин|м(?!\p{L})|км)|скорость/iu.test(text); if (title.length < 2) return { text: HOWNEW };
  const name = title[0].toUpperCase() + title.slice(1), had = d.lifts.find((l) => norm(l.title) === norm(name)), id = date * 1e6 + (upd * 10) % 1e6, l = had ? (had.archived ? await t('lifts').set(had.id, { archived: 0 }) : had) : await t('lifts').add({ id: id + 5, title: name.slice(0, 200), kind: run ? 'cardio' : 'weight' });
  const raw = at < 0 ? '' : norm(text.slice(at)), v = raw ? readNumbers(raw, l, null) : null, msg = { date }; let i = 0;
  if (v && !d.sets.some((s) => s.id === id)) for (const x of v) { const cur = (await t('lifts').list()).find((y) => y.id === l.id); await logSet(cur, x, { id: id + i++, date: dateOf(msg) }); }
  if (v) await keep({ last: { ids: v.map((_, n) => id + n), lift: l.id, date: dateOf(msg) } });
  const f = await load(), l2 = f.lifts.find((y) => y.id === l.id), now = on(f, today()), list = [...now, ...f.workouts].filter((w, n, a) => a.indexOf(w) === n && !f.of(w).some((y) => y.id === l.id)).slice(0, 8);
  return { text: `➕ <b>${esc(l2.title)}</b>${v ? `\nЗаписал: <b>${madeText(f.sets.filter((s) => s.lift_id === l.id && s.date === dateOf(msg)))}</b>` : '\nВес пока не указан. Напиши его, например: ' + esc(l2.title.toLowerCase()) + ' 40 3×10'}${list.length ? '\n\nДобавить в программу? Тогда буду напоминать каждую неделю.' : ''}`, markup: { inline_keyboard: [...two(list.map((w) => ({ text: `${now.includes(w) ? '📍 ' : ''}${w.title}`, callback_data: `a:${l.id}:${w.id}` }))), [{ text: list.length ? 'Нет, разово' : 'Понятно', callback_data: v ? `y:${l.id}` : 'x' }]] } };
}
async function addFresh() { const { fresh } = state(); if (!fresh) return { gone: true }; await keep({ fresh: null }); return { ...(await createLift(fresh.text, fresh.date, fresh.upd)), fresh: 'next' }; }
async function undo() {
  const { last } = state(); if (!last) return 'Отменять нечего.'; if (last.meals) { await keep({ last: null }); let n = 0; for (const id of last.meals) if (table('meals').has(id)) { await t('meals').del(id); n++; } return n ? 'Последняя запись еды убрана.' : 'Отменять нечего.'; } const own = last.ids.map((id) => table('sets').get(id)).filter(Boolean), l = table('lifts').get(last.lift); await keep({ last: null }); if (!own.length) return 'Отменять нечего.';
  for (const id of last.ids) if (table('sets').has(id)) await t('sets').del(id);
  if (l) { let was = null; try { was = JSON.parse(own[0].before); } catch { /* старая запись */ } if (was) { const keys_ = ['work', 'work_reps', 'work_reps_to', 'work_times', 'work_min', 'work_km', 'work_speed', 'aim', 'aim_reps', 'aim_times', 'aim_speed', 'aim_km', 'aim_week']; await t('lifts').set(last.lift, Object.fromEntries(keys_.map((k) => [k, was[k] ?? null]))); await refreshNotes(last.lift); } const row = (await t('lifts').list()).find((x) => x.id === last.lift), rest = (await load()).sets.some((s) => s.lift_id === last.lift && s.date === last.date && !isTry(row, s)); if (!rest) await tickLift(row, last.date, false); }
  return 'Последняя запись убрана.';
}

const say = (text, markup, quiet) => call('sendMessage', { chat_id: get('tg_chat'), text, parse_mode: 'HTML', reply_markup: markup, disable_notification: quiet || null });
async function answer(updates) {
  await taps(updates.filter((u) => u.callback_query));
  const lines = [], cards = [], logs = []; let changed = false, date = today(), tune = false;
  for (const u of updates) {
    const m = u.message; if (!m?.text || m.chat?.type !== 'private') continue;
    if (!get('tg_chat')) { // знакомство: принимаем только того, у кого код из настроек LIFE
      if (get('tg_code') && m.text.trim() === `/start ${get('tg_code')}`) { await put({ tg_chat: m.from.id, tg_code: null }); touched(); toast('Бот подключён'); await say(`Привет! Теперь я отвечаю только тебе.\n\n${HELP}`, keys(await load(), today())); }
      continue;
    }
    if (String(m.from.id) !== get('tg_chat')) continue; // чужим не отвечаем вообще
    if (m.text.startsWith('/start')) { lines.push(HELP); continue; }
    const cmd = COMMAND[norm(m.text).replace(/^\//, '').split(' ')[0]], single = norm(m.text).split(' ').length === 1;
    const wd = single ? DAYS.findIndex((x) => norm(m.text).startsWith(x)) : -1; if (wd >= 0) { lines.push(dayText(await load(), addDays(today(), (wd - weekday(today()) + 7) % 7))); continue; }
    if (cmd === 'tune' && single) { tune = true; continue; }
    if (cmd === 'report' && single) { const d = await load(), mon = monday(today()), last = addDays(mon, -7); lines.push(reportText(d, d.sets.some((s) => s.date >= last && s.date < mon) ? last : mon)); continue; }
    if (cmd === 'mark' && single) { cards.push({ ...listView(await load(), today()), open: { w: 0, date: today() } }); continue; }
    if (cmd === 'food' && single) { if (foodOn()) cards.push(foodView(await load(), today())); else lines.push('Питание в боте выключено. Включить можно в LIFE: Настройки, Бот в Telegram.'); continue; }
    if (/^(съел|сьел|поел|выпил)\p{L}*(\s|$)/u.test(norm(m.text))) { const x = await eat(await load(), m, u.update_id).catch((e) => `Не записал: ${esc(e.message)}`); if (typeof x === 'string') lines.push(x); else if (x) { cards.push(foodView(await load(), x.food, x.note)); touched(); } continue; }
    if (cmd === 'today' && single) { const d = await load(); cards.push({ text: dayText(d, today()), markup: dayButtons(d, today()) }); continue; }
    if (cmd === 'fresh') { const rest = m.text.replace(/^\P{L}*/u, '').replace(/^\p{L}+[\s:]*(упражнение[\s:]*)?/iu, '').trim(); if (!rest) lines.push(HOWNEW); else { cards.push(await createLift(rest, m.date, u.update_id)); changed = true; } continue; }
    if (/^план\s/.test(norm(m.text))) { lines.push(await setPlan(await load(), norm(m.text).slice(5))); changed = true; continue; }
    if (cmd && single) { const d = await load(); if (cmd === 'today' || cmd === 'tomorrow') { date = cmd === 'today' ? today() : addDays(today(), 1); lines.push(dayText(d, date)); date = today(); } else if (cmd === 'week') lines.push(weekText(d)); else if (cmd === 'undo') { lines.push(await undo()); changed = true; } else lines.push(HELP); } else { const x = await entry(await load(), m, u.update_id).catch((e) => `Не записал: ${esc(e.message)}`); if (typeof x === 'string') lines.push(x); else if (x?.card) cards.push(x.card); else if (x) { logs.push(x); changed = true; } }
  }
  // Одна-две записи: спрашиваю про каждую. Накопилось больше, пока LIFE был закрыт: одним списком.
  if (logs.length > 2 || logs.some((x) => !x.ask)) lines.push(...logs.map((x) => x.text)); else for (const x of logs) { const d = await load(); cards.push(askView(d, d.lifts.find((l) => l.id === x.ask), x.won)); }
  if (logs.length || (cards.length && changed)) lines.push(ahead(await load(), today()));
  if (changed) touched();
  if (tune) { const v = pickView(await load()); await say(v.text, v.markup, true); }
  for (const v of cards) { const m = await say(v.text, v.markup); if (v.open) await keep({ list: { mid: m.message_id, ...v.open } }); }
  if (!lines.length) return;
  const d = await load(); let part = '';
  for (const [i, x] of lines.entries()) { if (part && (part.length + x.length > 3900)) { await say(part, keys(d, today())); part = ''; } part += (part ? '\n\n' : '') + x; if (i === lines.length - 1) await say(part, keys(d, today())); }
}

// ---------- сообщения, которые бот шлёт сам ----------
const hash = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join('');
// Одно и то же сообщение: сначала отправляется, потом правится на месте
async function post(key, text, { markup, pin, quiet } = {}) {
  const all = state().sent || {}, was = all[key], sum = await hash(text); if (was?.hash === sum) return;
  if (was?.id) { await call('editMessageText', { chat_id: get('tg_chat'), message_id: was.id, text, parse_mode: 'HTML', reply_markup: markup?.inline_keyboard ? markup : null }).catch((e) => { if (e.soft || e.after) throw e; }); await keep({ sent: { ...(state().sent || {}), [key]: { ...was, hash: sum } } }); return; }
  // Несколько устройств: отправит то, чья отметка победила после обмена
  const me = `${(await device('LIFE')).id}-${Math.random().toString(36).slice(2, 7)}`;
  if (was?.by && Date.now() - was.at < 120000) return;
  await keep({ sent: { ...all, [key]: { by: me, at: Date.now() } } }); await sync(); await wait(1200);
  if (state().sent?.[key]?.by !== me) return;
  const m = await say(text, markup, quiet); if (pin) await call('pinChatMessage', { chat_id: get('tg_chat'), message_id: m.message_id, disable_notification: true }).catch(() => {});
  const sent = Object.fromEntries(Object.entries(state().sent || {}).filter(([k]) => k === 'week' || k === 'kb4' || k === `report-${monday(today())}` || (/^\d/.test(k) && k >= addDays(today(), -3)))); await keep({ sent: { ...sent, [key]: { id: m.message_id, hash: sum } } });
}
async function news() {
  if (!get('tg_chat') || status.state !== 'ok') return;
  const d = await load(); if (!d.workouts.length) return;
  const now = today(), hour = new Date().getHours(), next = addDays(now, 1), quiet = hour < 8 || hour >= 21, list = on(d, now), ready = list.every((w) => d.of(w).every((l) => doneOn(d, l, now).length));
  await post('kb4', 'Обновил кнопки внизу: <b>📊 Итоги</b> показывают разбор прошлой недели. По понедельникам пришлю его сам.', { markup: keys(), quiet: true });
  await post('week', weekText(d), { pin: true, quiet: true });
  // Разбор прошлой недели: в понедельник. Если LIFE тогда был закрыт, то до среды.
  const mon = monday(now), last = addDays(mon, -7); if (weekday(now) < 3 && hour >= 7 && !state().sent?.[`report-${mon}`]?.id && d.sets.some((s) => s.date >= addDays(last, -21) && s.date < mon)) await post(`report-${mon}`, reportText(d, last), { quiet });
  if (list.length) await post(now, dayText(d, now), { markup: dayButtons(d, now), quiet });
  // Кардио: уровень держался достаточно, сегодня пробуем больше
  for (const l of list.flatMap((w) => d.of(w)).filter((x, i, a) => isCardio(x) && a.indexOf(x) === i)) { const p = plan(l, d.sets, now); if (p.now?.attempt && !p.done) await post(`${now}-try-${l.id}`, `🏃 <b>${esc(l.title)}</b>\nТы держал ${sayPlan(p.now.from)}. Сегодня пора попробовать больше.\n\nПо умолчанию: <b>${sayPlan(p.now)}</b>. Или выбери сам:`, { markup: { inline_keyboard: [...two(p.now.ways.map((x) => ({ text: `${x.label}: ${sayPlan({ ...x, cardio: true })}`, callback_data: `c:${l.id}:${x.id}` }))), [{ text: 'Пока так же', callback_data: `c:${l.id}:s` }]] }, quiet }); }
  if (on(d, next).length && (hour >= 20 || (ready && hour >= 12))) await post(next, dayText(d, next), { quiet: true });
}

// ---------- работа ----------
let kick = null, started = false;
const nap = (ms) => new Promise((ok) => { const id = setTimeout(ok, ms); kick = () => { clearTimeout(id); ok(); }; });
async function work() {
  let offset = null, checked = 0;
  for (;;) {
    if (!get('tg_token')) { live.on = false; await nap(60000); continue; }
    try {
      for (let i = 0; i < 8 && offset == null && status.state !== 'ok'; i++) await wait(700); // при запуске сначала обмен, потом сообщения
      if (Date.now() - checked > 20000) { checked = Date.now(); await news(); }
      const list = await call('getUpdates', { offset, timeout: 20, allowed_updates: ['message', 'callback_query'] }, get('tg_token'), 35000);
      live.on = true; live.text = '';
      if (list.length) { await answer(list); offset = list.at(-1).update_id + 1; checked = 0; }
    } catch (e) {
      live.on = false; live.text = e.code === 409 ? 'Сейчас отвечает другое твоё устройство' : e.message;
      await nap(e.after ? e.after * 1000 : e.code === 409 ? 20000 + Math.random() * 25000 : e.dead ? 300000 : e.soft ? 15000 : 30000);
    }
  }
}
export function startBot() { if (started) return; started = true; navigator.locks.request('life-telegram', work); onChange((x) => { if (x === 'data') kick?.(); }); }

// ---------- настройки ----------
const code = () => [...crypto.getRandomValues(new Uint8Array(9))].map((x) => x.toString(36).padStart(2, '0')).join('').slice(0, 14);
function guide() {
  const step = (a, ...b) => h('li', h('b', a), ...b);
  const el = form({ title: 'Бот в Telegram', action: 'Подключить', fields: [
    { name: '_g', type: 'custom', spread: true, make: () => ({ get: () => ({}), el: h('div.guide', h('ol', step('Открой ', h('a', { href: 'https://t.me/BotFather', target: '_blank', rel: 'noopener noreferrer' }, '@BotFather'), ' в Telegram и напиши ', h('code', '/newbot'), '.'), step('Название ', 'любое, например LIFE. Потом имя латиницей, которое заканчивается на bot.'), step('BotFather пришлёт ключ: ', 'длинную строку с двоеточием. Скопируй её и вставь ниже. Больше никому его не показывай.')), h('p.muted.small', 'Второй аккаунт не нужен. Боту уходят зал и питание: упражнения, веса, повторы, приёмы пищи и калории. Их видит Telegram, сквозного шифрования в чатах с ботами нет.')) }) },
    { name: 'token', label: 'Ключ бота', type: 'password', required: true }],
  save: async (v) => { const token = v.token.trim(); if (!/^\d{5,15}:[\w-]{30,60}$/.test(token)) throw new Error('Ключ выглядит иначе: цифры, двоеточие и длинная строка'); const me = await call('getMe', {}, token); await call('deleteWebhook', {}, token); await put({ tg_token: token, tg_name: me.username, tg_chat: null, tg_state: null, tg_code: code() }); kick?.(); await S.refresh(); setTimeout(pair, 300); } });
  el.classList.add('wide');
}
function pair() {
  const link = `https://t.me/${get('tg_name')}?start=${get('tg_code')}`; if (!get('tg_code')) return;
  dialog('Познакомься с ботом', h('div.guide', h('p', 'Открой бота с того аккаунта, с которого будешь писать, и нажми «Запустить». После этого он будет отвечать только этому аккаунту.'), h('p', { style: { margin: '16px 0' } }, h('a.btn.primary', { href: link, target: '_blank', rel: 'noopener noreferrer' }, icon('external-link'), 'Открыть бота')), h('p.muted.small', 'Если Telegram только на телефоне, отправь боту оттуда это сообщение:'), h('code.code', `/start ${get('tg_code')}`)));
}
export function botSettings() {
  const name = get('tg_name'), chat = get('tg_chat');
  if (!get('tg_token')) return h('div', h('p.muted', { style: { marginBottom: '12px' } }, 'Тренировка на сегодня с весами прошлой недели, и запись подходов прямо из зала.'), btn('Подключить бота', guide, { ic: 'dumbbell' }));
  return h('div', h('p', h('b', `@${name} `), chat ? h('span', { class: live.on ? 'resttext' : 'muted' }, live.on ? 'работает, отвечает только тебе' : live.text || 'подключаюсь') : h('span.muted', 'ждёт, когда ты с ним познакомишься')),
    h('p.muted.small', { style: { margin: '8px 0 12px' } }, 'Отвечает сразу, пока LIFE где-то открыт. Если закрыт, записи дождутся, но не дольше суток.'),
    chat && h('label.row.botfood', h('input', { type: 'checkbox', checked: foodOn(), onchange: async (e) => { await put({ tg_food: e.target.checked ? null : 'off' }); toast(e.target.checked ? 'Питание в боте включено' : 'Питание больше не уходит в Telegram'); } }), h('span', 'Показывать питание в боте')),
    h('div.row.wrap', chat ? btn('Прислать тренировку', async () => { try { const d = await load(); await say(dayText(d, today()), dayButtons(d, today())); toast('Отправлено'); } catch (e) { toast(e.message); } }, { ic: 'dumbbell' }) : btn('Познакомиться', pair, { kind: 'primary' }),
      btn('Отключить', async () => { await put({ tg_token: null, tg_name: null, tg_chat: null, tg_state: null, tg_code: null }); kick?.(); S.refresh(); }, { kind: 'plain' })));
}
