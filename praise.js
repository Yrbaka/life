// Движение к цели: что и когда его дало, награды и похвала. Любой, даже маленький шаг виден.
import { S, h, btn, ib, icon, section, form, dialog, toast, today, addDays, short, near, dur, plural } from './ui.js';
import { api, t, act, removeRow } from './api.js';
import { SCALES, rankOf, isRanked, badge } from './ranks.js';

const num = (n) => new Intl.NumberFormat('ru').format(n), sign = (n) => `${n > 0 ? '+' : '−'}${num(Math.abs(n))}`;
const pathOf = (g) => api(`goal-path/${g.id}`);
export function cheer() { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const box = h('div.cheer', { 'aria-hidden': 'true' }, Array.from({ length: 46 }, (_, i) => h('i', { style: { left: `${Math.random() * 100}%`, '--c': `var(--c-${['blue', 'orange', 'aqua', 'yellow', 'magenta', 'green', 'violet'][i % 7]})`, '--d': `${(Math.random() * 0.7).toFixed(2)}s`, '--x': `${Math.round(Math.random() * 160 - 80)}px` } }))); document.body.append(box); setTimeout(() => box.remove(), 4000); }

// ---------- похвала ----------
function levelUp(g, from, points) {
  const a = rankOf(g.scale, from), b = rankOf(g.scale, points), { unit } = SCALES[g.scale], next = SCALES[g.scale].ranks[SCALES[g.scale].ranks.indexOf(b) + 1];
  const el = dialog(g.scale === 'dota' ? 'Новая медаль!' : 'Новый уровень!', h('div.levelup', badge(g.scale, points), h('h3', b.name), h('p', `${a.name} → ${b.name}, ${sign(points - from)} ${unit}`), h('p.muted', points >= g.rank_to ? 'Это и была твоя цель. Ты дошёл!' : `Ты это заработал. До цели осталось ${num(g.rank_to - points)} ${unit}${next && next.at < g.rank_to ? `, до «${next.name}» ${num(next.at - points)}` : ''}.`), btn('Дальше', () => el.close(), { kind: 'primary' })));
  cheer();
}
const HALF = { 25: 'Четверть пути позади!', 50: 'Половина пути!', 75: 'Три четверти, вершина уже видна!', 100: 'Ты на вершине!' };
// Сравнить цель до и после изменения и сказать, что получилось
export async function praise(a, b) {
  if (!a || !b || a.scale !== b.scale) return;
  if (isRanked(b) && a.rank_now != null) {
    const d = b.rank_now - a.rank_now, { unit, ranks } = SCALES[b.scale]; if (!d) return;
    if (d < 0) { toast(`Записал: ${sign(d)} ${unit}. Просадки бывают у всех`); return; }
    const x = rankOf(b.scale, a.rank_now), y = rankOf(b.scale, b.rank_now), next = ranks[ranks.indexOf(y) + 1];
    if (y.tier > x.tier && b.rank_now > (b.cheered || 0)) { await t('goals').set(b.id, { cheered: b.rank_now }); levelUp(b, a.rank_now, b.rank_now); return; }
    if (y !== x) cheer();
    toast(y !== x ? `Новое звание: ${y.name}! ${sign(d)} ${unit}` : `${sign(d)} ${unit}. ${next ? `До «${next.name}» ещё ${num(next.at - b.rank_now)}` : 'Выше только небо'}`); return;
  }
  const d = b.progress - a.progress; if (d <= 0) return;
  const mark = [100, 75, 50, 25].find((m) => a.progress < m && b.progress >= m); if (mark) cheer();
  toast(mark ? HALF[mark] : `+${d}%. На шаг ближе`);
}
// Медаль, которую взяли раньше, а похвалить не успели
let busy = false;
export async function lateCheer(goals) {
  if (busy || document.querySelector('dialog[open]')) return; busy = true;
  try {
    for (const g of goals.filter((x) => isRanked(x) && x.status !== 'paused')) {
      const log = (await pathOf(g)).rank.sort((a, b) => a.id - b.id), low = g.cheered ?? log[0]?.old; if (low == null || rankOf(g.scale, g.rank_now).tier <= rankOf(g.scale, low).tier) continue;
      const fresh = log.some((x) => x.date >= addDays(today(), -30) && x.new > x.old); await t('goals').set(g.id, { cheered: g.rank_now }); if (fresh) { levelUp(g, low, g.rank_now); break; }
    }
  } finally { busy = false; }
}

// ---------- путь по датам ----------
const byDay = (list) => { const out = new Map(); for (const x of list.toSorted((a, b) => a.id - b.id)) { const w = out.get(x.date); if (w) w.new = x.new; else out.set(x.date, { ...x }); } return [...out.values()].filter((x) => x.new !== x.old); };
export function movesOf(g, d) {
  const out = [];
  if (isRanked(g)) for (const x of byDay(d.rank)) { const a = rankOf(g.scale, x.old), b = rankOf(g.scale, x.new), up = b.tier > a.tier; out.push({ date: x.date, id: x.id, ic: up ? 'medal' : x.new > x.old ? 'arrow-up' : 'arrow-down', top: up, good: x.new > x.old, text: up ? `${g.scale === 'dota' ? 'Новая медаль' : 'Новый уровень'}: ${b.name}` : `${sign(x.new - x.old)} ${SCALES[g.scale].unit}`, sub: up ? `${a.name} → ${b.name}, ${sign(x.new - x.old)} ${SCALES[g.scale].unit}` : a === b ? `стало ${num(x.new)}` : `${a.name} → ${b.name}` }); }
  if (g.scale === 'percent' || !g.scale) for (const x of byDay(d.percent)) out.push({ date: x.date, id: x.id, ic: x.new > x.old ? 'arrow-up' : 'arrow-down', good: x.new > x.old, text: `${sign(x.new - x.old)}%`, sub: `${x.old}% → ${x.new}%` });
  for (const x of d.steps) out.push({ date: x.done_on, id: x.id, ic: 'flag', good: true, text: x.title, sub: 'этап пройден' });
  for (const x of d.tasks) out.push({ date: x.done_on, id: x.id, ic: 'check', good: true, text: x.title.split('\n')[0].slice(0, 140), sub: 'дело сделано' });
  for (const x of d.wins) out.push({ date: x.date, id: x.id, ic: 'sparkles', good: true, text: x.text, win: x });
  const days = {}; for (const x of d.plan) (days[x.date] ||= []).push(x);
  for (const [date, list] of Object.entries(days)) { const m = list.reduce((n, x) => n + x.minutes, 0); out.push({ date, id: list[0].id, ic: 'clock', good: true, text: [...new Set(list.map((x) => x.title))].join(', '), sub: m ? `${dur(m)} на цель` : 'сделано', minutes: m }); }
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
}
const winForm = (g, w) => form({ title: w ? 'Шаг к цели' : 'Маленький шаг', value: w || { date: today() }, action: w ? 'Сохранить' : 'Записать', fields: [{ name: 'text', label: 'Что ты сделал для цели', required: true, placeholder: 'Посмотрел разбор своей игры' }, { name: 'date', label: 'Когда', type: 'date', required: true }], save: async (v) => { if (w) await t('wins').set(w.id, v); else await t('wins').add({ goal_id: g.id, ...v }); await S.refresh(); if (!w) toast('Записал. Из таких шагов всё и складывается'); }, remove: w && (() => removeRow('wins', w.id, 'Шаг удалён')) });
const setTo = (g, v) => act(async () => { const b = await t('goals').set(g.id, v); await praise(g, b); });
function exact(g) {
  const ranked = isRanked(g), unit = ranked ? SCALES[g.scale].unit : '%';
  form({ title: 'Записать прогресс', action: 'Записать', value: { n: ranked ? g.rank_now : g.progress }, fields: [{ name: 'n', label: ranked ? `Сколько ${unit} сейчас` : 'Сколько процентов готово', type: 'number', min: 0, max: ranked ? 20000 : 100, step: 1, required: true }, { name: 'text', label: 'Что помогло (если хочешь)', placeholder: 'Играл только на двух героях' }],
    save: async (v) => { const n = Math.round(Number(v.n)), b = await t('goals').set(g.id, ranked ? { rank_now: n } : { progress: n }); if (v.text?.trim()) await t('wins').add({ goal_id: g.id, date: today(), text: v.text }); await S.refresh(); setTimeout(() => praise(g, b), 50); } });
}
// Кнопки под полосой прогресса
export function quick(g) {
  if (g.status !== 'active') return null; const ranked = isRanked(g), n = 25;
  return h('div.quick', ranked && [btn(`+${n}`, () => setTo(g, { rank_now: Math.min(20000, g.rank_now + n) }), { 'aria-label': `Плюс ${n} ${SCALES[g.scale].unit}` }), btn(`−${n}`, () => setTo(g, { rank_now: Math.max(0, g.rank_now - n) }), { 'aria-label': `Минус ${n} ${SCALES[g.scale].unit}` })], !ranked && g.scale !== 'steps' && btn('+1%', () => setTo(g, { progress: Math.min(100, g.progress + 1) })), g.scale !== 'steps' && btn(ranked ? `Точный ${SCALES[g.scale].unit}` : 'Точный процент', () => exact(g), { ic: 'pencil', kind: 'plain' }), btn('Маленький шаг', () => winForm(g), { ic: 'sparkles' }));
}
let whole = null; // у какой цели раскрыта вся лента
export async function goalPath(g) {
  const d = await pathOf(g), all = movesOf(g, d), good = all.filter((x) => x.good), show = whole === g.id ? all : all.slice(0, 8), from = addDays(today(), -30), month = good.filter((x) => x.date >= from), mins = month.reduce((n, x) => n + (x.minutes || 0), 0);
  const line = (x) => h('li', { class: x.top ? 'top' : '' }, h('time', { datetime: x.date }, near(x.date)), icon(x.ic), h('div', h('span', { class: x.top ? 'big' : '' }, x.text), x.sub && h('small', x.sub)), x.win ? ib('pencil', `Изменить: ${x.text}`, () => winForm(g, x.win)) : h('span'));
  return [awards(g, d, good), section('Движение к цели', month.length > 0 && h('span.muted', `за месяц ${plural(month.length, 'шаг', 'шага', 'шагов')}${mins ? `, ${dur(mins)}` : ''}`), all.length ? h('ol.move', show.map(line)) : h('p.empty', 'Здесь по датам появится всё, что приближает к цели: звания, этапы, дела и маленькие шаги.'), all.length > 8 && btn(whole === g.id ? 'Свернуть' : `Показать всё: ${all.length}`, () => { whole = whole === g.id ? null : g.id; S.refresh(); }, { kind: 'plain' }))];
}
function awards(g, d, good) {
  const out = [], asc = good.toReversed();
  if (isRanked(g)) {
    const log = d.rank.toSorted((a, b) => a.id - b.id), start = log.length ? log[0].old : g.rank_now, { tiers } = SCALES[g.scale], first = rankOf(g.scale, start).tier, last = rankOf(g.scale, g.rank_to).tier;
    tiers.forEach((x, i) => { if (i < first || i > last) return; const got = log.find((y) => y.new >= x.at)?.date, own = i === first; out.push([badge(g.scale, x.at, x.stars ? { class: `${g.scale} plain` } : {}), x.name, own ? 'старт' : got ? short(got) : 'впереди', own || !!got]); });
  } else for (const m of [25, 50, 75, 100]) { const got = d.percent.toSorted((a, b) => a.id - b.id).find((x) => x.new >= m)?.date, yes = !!got || g.progress >= m; out.push([icon(m === 100 ? 'trophy' : 'medal'), `${m}%`, got ? short(got) : yes ? 'есть' : 'впереди', yes]); }
  for (const n of [1, 10, 50]) { const x = asc[n - 1]; if (x || n === 1 || asc.length > n / 5) out.push([icon(n === 1 ? 'feather' : 'footprints'), n === 1 ? 'Первый шаг' : `${n} шагов`, x ? short(x.date) : `${asc.length} из ${n}`, !!x]); }
  return section('Награды', h('span.muted.num', `${out.filter((x) => x[3]).length} из ${out.length}`), h('div.awards', out.map(([pic, name, when, yes]) => h('div', { class: yes ? '' : 'no' }, pic, h('b', name), h('small', when)))));
}
// Последнее хорошее за две недели: строка на карточке цели
export async function goalNews(g) { const list = movesOf(g, await pathOf(g)).filter((y) => y.good && y.date >= addDays(today(), -14)), x = list.find((y) => y.top) || list[0]; return x ? h('span.gnews', icon(x.ic), h('span', `${near(x.date)}: ${x.text.length > 60 ? `${x.text.slice(0, 59)}…` : x.text}`)) : null; }
