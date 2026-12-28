// Личный бот в Telegram. Сервера нет: ботом работает само открытое LIFE, а между ними только Telegram.
// Уходит только зал: названия упражнений, веса и повторы. Отвечает бот одному человеку.
import { S, h, btn, icon, form, dialog, toast, today, addDays, weekday, WD, monday, dayName, long, near } from './ui.js';
import { t, api } from './api.js';
import { table, write, sync, status, onChange, touched, device } from './store.js';
import { isCardio } from './backend.js';
import { target, plan, sayPlan, saySession, saySet, topSet, logSet, tickWorkout, isTry } from './train.js';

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
const cut = (s) => (s.length > 4000 ? `${s.slice(0, s.lastIndexOf('\n', 3950))}\n…` : s);

// ---------- что показывает ----------
async function load() { const [workouts, links, lifts, sets] = await Promise.all([t('workouts').list(), t('workout_lifts').list(), t('lifts').list(), t('sets').list()]); return { workouts, lifts, sets, of: (w) => links.filter((x) => x.workout_id === w.id).map((x) => lifts.find((l) => l.id === x.lift_id)).filter((l) => l && !l.archived) }; }
const on = (d, date) => d.workouts.filter((w) => w.weekdays.split(',').includes(String(weekday(date)))), doneOn = (d, l, date) => d.sets.filter((s) => s.lift_id === l.id && s.date === date && !isTry(l, s));
function liftLines(d, l, date) {
  const p = plan(l, d.sets, date), now = target(l, d.sets, date), did = doneOn(d, l, date), top = topSet(l, d.sets), up = now && !now.cardio && p.past && now.w > p.past.w, out = [`${did.length ? '✅ ' : ''}<b>${esc(l.title)}</b>`];
  if (p.past) out.push(`прошлая неделя: ${saySession(l, p.past)}`);
  out.push(did.length ? `сделано: <b>${did.map(saySet).join(', ')}</b>` : now ? `сегодня: <b>${sayPlan(now)}</b>${up ? ' ⬆️' : now.kind === 'down' ? ' ⬇️' : ''}` : 'вес не указан');
  if (top) out.push(`рекорд: ${saySet(top)}`);
  return out.join('\n');
}
const dayText = (d, date) => { const list = on(d, date); return list.length ? cut([`<b>${dayName(date)}, ${long(date)}</b>`, ...list.flatMap((w) => [`🏋️ <b>${esc(w.title)}</b>${w.start ? `, ${w.start}` : ''}`, ...d.of(w).map((l) => liftLines(d, l, date))])].join('\n\n')) : `<b>${dayName(date)}, ${long(date)}</b>\n\nТренировки нет, отдыхай.`; };
function weekText(d) {
  const first = (w) => Math.min(...w.weekdays.split(',').filter(Boolean).map(Number), 9), list = d.workouts.toSorted((a, b) => first(a) - first(b)), mon = monday(today());
  return cut(['📌 <b>Программа</b>: прошлая неделя → эта → следующая', ...list.map((w) => [`<b>${esc(w.title)}</b> (${w.weekdays.split(',').filter(Boolean).map((x) => WD[x]).join(', ') || 'без дня'})`, ...d.of(w).map((l) => { const p = plan(l, d.sets); return `${p.done ? '✅' : '•'} ${esc(l.title)}: ${[p.past ? (isCardio(l) ? `${p.past.minutes} мин` : p.past.w ? String(p.past.w).replace('.', ',') : `${p.past.reps} раз`) : '–', p.now ? `<b>${sayPlan(p.now)}</b>` : 'не указан', p.next ? sayPlan(p.next) : '–'].join(' → ')}`; })].join('\n')), `Неделя с ${long(mon)}`].join('\n\n'));
}
// Кнопки под полем ввода: нажал – отправил сообщение, поэтому запись не потеряется, даже если LIFE закрыт
function keys(d, date) { const left = on(d, date).flatMap((w) => d.of(w)).filter((l, i, a) => a.indexOf(l) === i && !doneOn(d, l, date).length).map((l) => [l, target(l, d.sets, date)]).filter(([, x]) => x); return { keyboard: [...left.map(([l, x]) => [{ text: `✅ ${l.title} ${sayPlan(x)}` }]), [{ text: 'Сегодня' }, { text: 'Программа' }, { text: 'Отмена' }]], resize_keyboard: true, is_persistent: true, input_field_placeholder: 'жим лёжа 72,5 на 1' }; }
const HELP = ['Я показываю веса и записываю подходы. Можно нажимать кнопки или писать:', '• <b>жим лёжа 65</b> – сделал по плану с весом 65\n• <b>жим лёжа 65 3×6</b> – три подхода по 6\n• <b>жим лёжа 65 6 6 5</b> – повторы по подходам\n• <b>жим лёжа 72,5 на 1</b> – рекорд\n• <b>жим лёжа не вышло</b> – вес не прибавлю\n• <b>бег 30 мин 4 км</b>', '<b>Сегодня</b>, <b>Завтра</b>, <b>Программа</b>, <b>Отмена</b>', 'Я отвечаю, пока LIFE где-то открыт: на ноутбуке или телефоне. Если закрыт, просто пиши: запишу, когда откроешь. Главное, открой его в течение суток, дольше Telegram сообщения не хранит.'].join('\n\n');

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
  if (isCardio(l)) { const km = /(\d+(?:\.\d+)?)\s*км/.exec(s), m = /(\d+(?:\.\d+)?)\s*(?:м(?!\p{L})|мин)/u.exec(s) || (!km && /^(\d+(?:\.\d+)?)$/.exec(s)); if (!s) return now?.minutes ? [{ minutes: now.minutes }] : null; if (!m && !(km && now?.minutes)) return null; const v = { minutes: m ? Number(m[1]) : now.minutes, km: km ? Number(km[1]) : null }; return v.minutes > 0 && v.minutes <= 600 && (v.km ?? 0) <= 200 ? [v] : null; }
  const heavy = /кг|kg/.test(s) || !!now?.w || !now, x = s.replace(/кг|kg/g, ' ').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim(), times = now?.times || 1;
  const tail = (q, weight) => { let m; if (!q) return now?.reps || !weight ? [{ weight, reps: now?.reps || 1, reps_to: now?.to || null, times }] : null; if ((m = /^(\d+)×(\d+)(?:-(\d+))?$/.exec(q))) return [{ weight, times: Number(m[1]), reps: Number(m[2]), reps_to: m[3] ? Number(m[3]) : null }]; if (/^\d+(?:[\s/,]+\d+)*$/.test(q)) { const by = new Map(); for (const n of q.split(/[\s/,]+/).map(Number)) by.set(n, (by.get(n) || 0) + 1); return [...by].map(([reps, n]) => ({ weight, reps, times: n })); } return null; };
  let out;
  if (!x) out = now ? tail('', now.w || 0) : null;
  else if (heavy) { const m = /^(\d+(?:\.\d+)?)\s*(×|на|по)?\s*(.*)$/.exec(x); if (!m || (m[2] === '×' && m[3].includes('×'))) return null; out = tail(m[3], Number(m[1])); } else out = tail(x, 0);
  return out?.length && out.every((v) => v.weight <= 600 && v.reps > 0 && v.reps <= 1000 && v.times > 0 && v.times <= 50) ? out : null;
}
const dateOf = (msg) => { const d = new Date(msg.date * 1000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const COMMAND = { сегодня: 'today', today: 'today', завтра: 'tomorrow', программа: 'week', неделя: 'week', week: 'week', отмена: 'undo', undo: 'undo', помощь: 'help', help: 'help', start: 'help' };

async function entry(d, msg, upd) {
  const raw = norm(msg.text), date = dateOf(msg), fail = /не (выш|смог|получ|дотян|сдел)/.test(raw) || msg.text.includes('❌'), rec = /(^|\s)рекорд/.test(raw), text = raw.replace(/не (выш|смог|получ|дотян|сдел)\p{L}*/gu, ' ').replace(/(^|\s)рекорд\p{L}*/gu, ' ').replace(/\s+/g, ' ').trim();
  const live_ = d.lifts.filter((l) => !l.archived), { lift, rest, many } = findLift(text, live_, on(d, date).flatMap((w) => d.of(w)).map((l) => l.id));
  if (!lift) return many ? `Какое именно? ${many.slice(0, 5).map((x) => `«${esc(x)}»`).join(', ')}. Напиши название целиком.` : `Не нашёл упражнение: «${esc(msg.text.slice(0, 80))}». Напиши, например: жим лёжа 65 3×6`;
  // Номер записи зависит от сообщения: два устройства не запишут одно и то же дважды
  const base = msg.date * 1e6 + (upd * 10) % 1e6; if (d.sets.some((s) => s.id === base)) return null;
  const now = target(lift, d.sets, date), list = readNumbers(rest, lift, now);
  if (!list) return `${esc(lift.title)}: не понял цифры. Напиши, например: ${esc(lift.title.toLowerCase())} ${isCardio(lift) ? '30 мин' : '65 3×6'}`;
  const old = topSet(lift, d.sets), known = Math.max(old?.weight || 0, now?.w || 0);
  if (known && list.some((v) => v.weight > known * 2)) return `${esc(lift.title)}: ${list[0].weight} кг? Это вдвое больше обычного. Проверь и напиши ещё раз.`;
  const keepOld = Object.fromEntries(['work', 'work_reps', 'work_reps_to', 'work_times', 'work_min', 'work_km'].map((k) => [k, lift[k]])), made = [];
  for (const [i, v] of list.entries()) { const one = !isCardio(lift) && list.length === 1 && v.times === 1 && (rec || (v.reps <= 2 && v.weight > (now?.w || 0))); const cur = (await t('lifts').list()).find((l) => l.id === lift.id); made.push(await logSet(cur, { ...v, ...(one && { record: 1 }), ...(fail && { fail: 1 }) }, { id: base + i, date })); }
  await keep({ last: { ids: made.map((m) => m.id), lift: lift.id, was: keepOld } });
  const fresh = await load(), top = topSet(lift, fresh.sets), best = !fail && old && top && top.id !== old.id && made.some((m) => m.id === top.id), l2 = fresh.lifts.find((l) => l.id === lift.id), nxt = plan(l2, fresh.sets, date).next;
  // Все упражнения дня записаны: тренировка в плане отмечается сделанной
  let all = ''; for (const w of on(fresh, date)) if (fresh.of(w).some((l) => l.id === lift.id) && fresh.of(w).every((l) => doneOn(fresh, l, date).length)) { await tickWorkout(w, date); all = `\n🏁 «${esc(w.title)}» записана целиком. Отличная работа!`; }
  const less = !fail && !made[0].record && !isCardio(lift) && now && made.some((m) => m.reps < now.reps);
  return `${fail ? '📝' : '✅'} ${esc(lift.title)}: <b>${fail && !rest ? `${saySet(made[0]).split(' ×')[0]}, не вышло` : made.map((m) => (m.times > 1 ? `${saySet(m)} (${m.times} подх.)` : saySet(m))).join(', ')}</b>${fail || less ? '\nНичего страшного, бывает.' : ''}${best ? `\n🏆 Новый рекорд! Было ${saySet(old)}` : ''}${nxt && !made[0].record ? `\nСледующая неделя: <b>${sayPlan(nxt)}</b>${nxt.why ? `\n${esc(nxt.why)}` : ''}` : ''}${all}`;
}
async function undo() { const { last } = state(); if (!last) return 'Отменять нечего.'; let n = 0; for (const id of last.ids) if (table('sets').has(id)) { await t('sets').del(id); n++; } if (table('lifts').has(last.lift)) await t('lifts').set(last.lift, last.was); await keep({ last: null }); return n ? 'Последняя запись убрана.' : 'Отменять нечего.'; }

const say = (text, markup, quiet) => call('sendMessage', { chat_id: get('tg_chat'), text, parse_mode: 'HTML', reply_markup: markup, disable_notification: quiet || null });
async function answer(updates) {
  const lines = []; let changed = false, date = today();
  for (const u of updates) {
    const m = u.message; if (!m?.text || m.chat?.type !== 'private') continue;
    if (!get('tg_chat')) { // знакомство: принимаем только того, у кого код из настроек LIFE
      if (get('tg_code') && m.text.trim() === `/start ${get('tg_code')}`) { await put({ tg_chat: m.from.id, tg_code: null }); touched(); toast('Бот подключён'); await say(`Привет! Теперь я отвечаю только тебе.\n\n${HELP}`, keys(await load(), today())); }
      continue;
    }
    if (String(m.from.id) !== get('tg_chat')) continue; // чужим не отвечаем вообще
    if (m.text.startsWith('/start')) { lines.push(HELP); continue; }
    const cmd = COMMAND[norm(m.text).replace(/^\//, '').split(' ')[0]], single = norm(m.text).split(' ').length === 1;
    if (cmd && single) { const d = await load(); if (cmd === 'today' || cmd === 'tomorrow') { date = cmd === 'today' ? today() : addDays(today(), 1); lines.push(dayText(d, date)); date = today(); } else if (cmd === 'week') lines.push(weekText(d)); else if (cmd === 'undo') { lines.push(await undo()); changed = true; } else lines.push(HELP); } else { const x = await entry(await load(), m, u.update_id).catch((e) => `Не записал: ${esc(e.message)}`); if (x) { lines.push(x); changed = true; } }
  }
  if (changed) touched();
  if (!lines.length) return;
  const d = await load(); let part = '';
  for (const [i, x] of lines.entries()) { if (part && (part.length + x.length > 3900)) { await say(part, keys(d, today())); part = ''; } part += (part ? '\n\n' : '') + x; if (i === lines.length - 1) await say(part, keys(d, today())); }
}

// ---------- сообщения, которые бот шлёт сам ----------
const hash = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join('');
// Одно и то же сообщение: сначала отправляется, потом правится на месте
async function post(key, text, { markup, pin, quiet } = {}) {
  const all = state().sent || {}, was = all[key], sum = await hash(text); if (was?.hash === sum) return;
  if (was?.id) { await call('editMessageText', { chat_id: get('tg_chat'), message_id: was.id, text, parse_mode: 'HTML' }).catch((e) => { if (e.soft || e.after) throw e; }); await keep({ sent: { ...(state().sent || {}), [key]: { ...was, hash: sum } } }); return; }
  // Несколько устройств: отправит то, чья отметка победила после обмена
  const me = `${(await device('LIFE')).id}-${Math.random().toString(36).slice(2, 7)}`;
  if (was?.by && Date.now() - was.at < 120000) return;
  await keep({ sent: { ...all, [key]: { by: me, at: Date.now() } } }); await sync(); await wait(1200);
  if (state().sent?.[key]?.by !== me) return;
  const m = await say(text, markup, quiet); if (pin) await call('pinChatMessage', { chat_id: get('tg_chat'), message_id: m.message_id, disable_notification: true }).catch(() => {});
  const sent = Object.fromEntries(Object.entries(state().sent || {}).filter(([k]) => k === 'week' || k >= addDays(today(), -3))); await keep({ sent: { ...sent, [key]: { id: m.message_id, hash: sum } } });
}
async function news() {
  if (!get('tg_chat') || status.state !== 'ok') return;
  const d = await load(); if (!d.workouts.length) return;
  const now = today(), hour = new Date().getHours(), next = addDays(now, 1), quiet = hour < 8 || hour >= 21, list = on(d, now), ready = list.every((w) => d.of(w).every((l) => doneOn(d, l, now).length));
  await post('week', weekText(d), { pin: true, quiet: true });
  if (list.length) await post(now, dayText(d, now), { markup: keys(d, now), quiet });
  if (on(d, next).length && (hour >= 20 || (ready && hour >= 12))) await post(next, dayText(d, next), { markup: keys(d, next), quiet: true });
}

// ---------- работа ----------
let kick = null, started = false;
const nap = (ms) => new Promise((ok) => { const id = setTimeout(ok, ms); kick = () => { clearTimeout(id); ok(); }; });
async function work() {
  let offset = null, checked = 0;
  for (;;) {
    if (!get('tg_token')) { live.on = false; await nap(60000); continue; }
    try {
      if (Date.now() - checked > 20000) { checked = Date.now(); await news(); }
      const list = await call('getUpdates', { offset, timeout: 20, allowed_updates: ['message'] }, get('tg_token'), 35000);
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
    { name: '_g', type: 'custom', spread: true, make: () => ({ get: () => ({}), el: h('div.guide', h('ol', step('Открой ', h('a', { href: 'https://t.me/BotFather', target: '_blank', rel: 'noopener noreferrer' }, '@BotFather'), ' в Telegram и напиши ', h('code', '/newbot'), '.'), step('Название ', 'любое, например LIFE. Потом имя латиницей, которое заканчивается на bot.'), step('BotFather пришлёт ключ: ', 'длинную строку с двоеточием. Скопируй её и вставь ниже. Больше никому его не показывай.')), h('p.muted.small', 'Второй аккаунт не нужен. Боту уходит только зал: упражнения, веса и повторы. Их видит Telegram, сквозного шифрования в чатах с ботами нет.')) }) },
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
    h('div.row.wrap', chat ? btn('Прислать тренировку', async () => { try { const d = await load(); await say(dayText(d, today()), keys(d, today())); toast('Отправлено'); } catch (e) { toast(e.message); } }, { ic: 'dumbbell' }) : btn('Познакомиться', pair, { kind: 'primary' }),
      btn('Отключить', async () => { await put({ tg_token: null, tg_name: null, tg_chat: null, tg_state: null, tg_code: null }); kick?.(); S.refresh(); }, { kind: 'plain' })));
}
