// Итог периода: что получилось, насколько ты впереди себя прежнего и какой шаг ближайший.
// Цифры настоящие, вместе с несделанным. Меняется только то, как о них сказано.
import { S, h, btn, icon, section, today, addDays, addMonths, monthEnd, monday, toDate, dm, near, dur, plural, weekday, WD, areaOf, areaIcon, toast } from './ui.js';
import { api, t, act } from './api.js';
import { weekReport, saySet } from './train.js';
import { movesOf } from './praise.js';
import { isRanked, SCALES, rankOf, isNum, sayNum, marks, reached, numWon } from './ranks.js';

const things = (n) => plural(n, 'дело', 'дела', 'дел'), days = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5), num = (n) => new Intl.NumberFormat('ru', { maximumFractionDigits: 1 }).format(n);
const THE = { week: ['неделю', 'неделя', 'на прошлой неделе', 'прошлую неделю'], month: ['месяц', 'месяц', 'в прошлом месяце', 'прошлый месяц'], year: ['год', 'год', 'в прошлом году', 'прошлый год'] };
const before = (mode, from) => (mode === 'week' ? [addDays(from, -7), addDays(from, -1)] : mode === 'month' ? [addMonths(from, -1), monthEnd(addMonths(from, -1))] : [`${from.slice(0, 4) - 1}-01-01`, `${from.slice(0, 4) - 1}-12-31`]);
const tally = (list) => { const n = { full: 0, part: 0, move: 0, miss: 0, free: 0, wait: 0 }; for (const x of list) n[x.state]++; const all = n.full + n.part + n.move + n.miss; return { ...n, done: n.full + n.part, all, share: all ? Math.round((n.full + n.part) / all * 100) : null, took: list.reduce((s, x) => s + (x.took || 0), 0) }; };

// Всё для экрана одним разом
export async function review(mode, from, to, area) {
  const q = area ? `&area=${area}` : '', live = from <= today() && today() <= to, [pf, pe] = before(mode, from), pt = live ? [addDays(pf, days(from, today())), pe].sort()[0] : pe; // начатую неделю сравниваем с такими же днями прошлой
  const [now, was, st, stWas, goals, lifts, sets, links] = await Promise.all([api(`report?from=${from}&to=${to}${q}`), api(`report?from=${pf}&to=${pt}${q}`), api(`stats?from=${from}&to=${to}${q}`), api(`stats?from=${pf}&to=${pt}${q}`), t('goals').list(), t('lifts').list(), t('sets').list(), t('workout_lifts').list()]);
  const a = tally(now), b = tally(was), inside = (d) => d >= from && d <= to, gymDays = new Set(sets.filter((s) => inside(s.date)).map((s) => s.date)).size, gymWas = new Set(sets.filter((s) => s.date >= pf && s.date <= pt).map((s) => s.date)).size, habit = (x) => x.habits.reduce((n, y) => n + y.count, 0);
  const wins = [];
  if (!area) {
    for (const x of periodGym({ lifts, sets, used: new Set(links.map((y) => y.lift_id)) }, from, to)) wins.push(x);
  }
  for (const g of goals.filter((x) => !area || String(x.area_id) === area)) {
    for (const m of movesOf(g, await api(`goal-path/${g.id}`))) if (inside(m.date) && m.good && m.ic !== 'clock' && m.ic !== 'dumbbell') wins.push({ ic: m.ic, top: m.top, text: m.win || m.sub === 'этап пройден' || m.sub === 'дело сделано' ? m.text : `${g.title}: ${m.text[0].toLowerCase() === m.text[0] ? m.text : m.text[0].toLowerCase() + m.text.slice(1)}`, sub: m.sub || g.title, date: m.date, goal: g.id });
    if (g.finished && inside(g.finished)) wins.push({ ic: 'trophy', top: true, text: `Цель достигнута: ${g.title}`, date: g.finished, goal: g.id });
  }
  for (const x of st.habits.filter((y) => y.count > 0)) wins.push({ ic: 'repeat', text: `${x.title}: ${plural(x.count, 'раз', 'раза', 'раз')}`, sub: 'привычка', weight: x.count });
  const byDay = new Map(); for (const x of now) if (x.took || x.state === 'full' || x.state === 'part') { const y = byDay.get(x.date) || { took: 0, n: 0 }; y.took += x.took || 0; y.n++; byDay.set(x.date, y); }
  const star = [...byDay].sort(([, x], [, y]) => y.took - x.took || y.n - x.n)[0]; if (star && byDay.size > 2 && star[1].took >= 60) wins.push({ ic: 'star', text: `Самый сильный день: ${dm(star[0])}`, sub: `${things(star[1].n)}, ${dur(star[1].took)}`, day: star[0] });
  wins.sort((x, y) => !!y.top - !!x.top || (y.weight ? 0 : 1) - (x.weight ? 0 : 1));
  return { mode, from, to, live, area, now, a, b, wins, byDay, goals, gymDays, gymWas, habits: habit(st), habitsWas: habit(stWas), areas: st.by_area.filter((x) => x.minutes), total: st.by_area.reduce((n, x) => n + x.minutes, 0) };
}
// Зал за период: рекорды и рост рабочих весов
function periodGym(d, from, to) {
  const out = [], seen = new Map();
  for (let m = monday(from); m <= to; m = addDays(m, 7)) { const r = weekReport({ ...d, sets: d.sets.filter((s) => s.date <= to) }, m); for (const x of r.best) if (x.top.date >= from) { const y = seen.get(`b${x.l.id}`); seen.set(`b${x.l.id}`, { ...x, before: y?.before || x.before }); } for (const x of r.of('up')) if (x.b.date >= from) { const y = seen.get(`u${x.l.id}`); seen.set(`u${x.l.id}`, { ...x, a: y?.a || x.a }); } }
  const say = (s, l) => saySet({ weight: s.w, reps: s.reps, minutes: s.minutes, km: s.km, speed: s.speed, times: 1, ...(l.kind !== 'cardio' && !s.minutes && { minutes: 0 }) });
  for (const [k, x] of seen) if (k[0] === 'b') out.push({ ic: 'trophy', top: true, text: `${x.l.title}: рекорд ${saySet(x.top)}`, sub: `было ${saySet(x.before)}`, lift: x.l.id, date: x.top.date });
  for (const [k, x] of seen) if (k[0] === 'u' && !seen.has(`b${x.l.id}`)) out.push({ ic: 'arrow-up', text: `${x.l.title}: ${say(x.a, x.l)} → ${say(x.b, x.l)}`, sub: 'рабочий вес растёт', lift: x.l.id, date: x.b.date });
  return out;
}

// ---------- главное одной фразой: только по фактам ----------
function headline(r) {
  const { a, b, wins, mode, live } = r, [the, , inWas, last] = THE[mode], best = wins.find((x) => x.top) || wins.find((x) => x.lift);
  const main = areaOf(r.areas.filter((x) => !areaOf(x.area_id)?.is_rest).sort((x, y) => y.minutes - x.minutes)[0]?.area_id)?.name, sub = [a.done ? `Сделано ${things(a.done)}${a.took ? `, ${dur(a.took)} на своё` : ''}.` : '', r.gymDays ? `${plural(r.gymDays, 'тренировка', 'тренировки', 'тренировок')}.` : '', main && !r.area ? `Больше всего времени: ${main}.` : ''].filter(Boolean).join(' ');
  if (!a.done && !wins.length) return live ? [`${{ week: 'Неделя', month: 'Месяц', year: 'Год' }[mode]} только начинается`, 'Хватит одного дела, чтобы здесь появилась первая отметка.'] : ['Здесь было тихо', 'Такое бывает. Всё, что ты сделал раньше, никуда не делось.'];
  if (best) return [best.text, sub, `Главное за ${the}`];
  if (a.share >= 80 && a.all >= 4) return [`Почти всё, что задумал: ${a.done} из ${a.all}`, sub];
  if (b.done && a.done > b.done) return [`Ты обогнал ${last}: ${a.done} против ${b.done}`, sub];
  const habit = wins.find((x) => x.weight);
  if (habit && !a.done) return ['Привычки держатся', sub];
  if (!a.done && wins.length) return [wins[0].text, sub, `Главное за ${the}`];
  return [`${things(a.done)} уже сделано`, `${sub}${live && b.done > a.done ? ` Ещё ${things(b.done - a.done + 1)}, и ты обгонишь ${last}.` : ''}`];
}
// Насколько закрашен день
const level = (x, peak) => (!x ? 0 : Math.max(1, Math.min(4, Math.ceil(x.took / peak * 4) || 1)));
function heat(r, openDay, hover) {
  const peak = Math.max(60, ...[...r.byDay.values()].map((x) => x.took)), out = [], count = new Map(); for (const x of r.now) { const y = count.get(x.date) || { done: 0, all: 0 }; if (x.state !== 'free') y.all++; if (x.state === 'full' || x.state === 'part') y.done++; count.set(x.date, y); }
  const first = r.mode === 'week' ? 0 : weekday(r.from); for (let i = 0; i < first; i++) out.push(h('span'));
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) { const x = d, y = r.byDay.get(d), c = count.get(d), text = `${dm(d)}: ${y ? `сделано ${c.done} из ${c.all}${y.took ? `, ${dur(y.took)}` : ''}` : d > today() ? 'впереди' : d === today() ? 'день ещё идёт' : 'спокойный день'}`; out.push(h('button', { type: 'button', class: `l${level(y, peak)}${d === today() ? ' now' : ''}`, disabled: d > today(), 'aria-label': text, ...hover(text), onclick: () => openDay(x) }, r.mode === 'week' ? [h('b', WD[weekday(d)]), h('small.num', y ? `${c.done} из ${c.all}` : '')] : r.mode === 'month' ? h('small.num', toDate(d).getDate()) : '')); }
  return h('div.heat', { class: `h-${r.mode}` }, out);
}
export function hero(r, openDay, hover) { const [title, sub, kicker] = headline(r); return h('div.hhero', kicker && h('p.muted.small', kicker), h('h2', title), sub && h('p.muted', sub), heat(r, openDay, hover), r.byDay.size > 0 && h('p.muted.small', `Закрашен день, когда было сделано хоть что-то: ${plural(r.byDay.size, 'день', 'дня', 'дней')}. Чем ярче, тем больше времени.`)); }

// ---------- победы ----------
let more = '';
export function winsBox(r) {
  const key = r.mode + r.from, all = r.wins, show = more === key ? all : all.slice(0, 7), go = (x) => (x.goal ? `#/goal/${x.goal}` : x.lift ? `#/gym/lift/${x.lift}` : x.day ? `#/today/${x.day}` : '#/habits');
  return section('Победы', all.length > 0 && h('span.muted.num', all.length), all.length ? h('div', show.map((x) => h('a.li.win', { href: go(x), class: x.top ? 'top' : '' }, icon(x.ic), h('span.main', h('span.t', x.text), h('span.s', [x.sub, x.date && dm(x.date)].filter(Boolean).join(', ')))))) : h('p.empty', 'Здесь сами соберутся рекорды, новые медали, этапы, привычки и маленькие шаги.'), all.length > 7 && btn(more === key ? 'Свернуть' : `Показать все: ${all.length}`, () => { more = more === key ? '' : key; S.refresh(); }, { kind: 'plain' }));
}
export function versus(r) {
  const { a, b } = r, rows = [['Сделано дел', b.done, a.done, num], ['Времени на своё', b.took, a.took, (n) => (n ? dur(n) : '0')], ['Выполнено из задуманного', b.share, a.share, (n) => (n == null ? '–' : `${n}%`)], !r.area && ['Тренировок', r.gymWas, r.gymDays, num], ['Отметок привычек', r.habitsWas, r.habits, num]].filter((x) => x && (x[1] || x[2])), up = rows.filter((x) => x[2] > x[1]).length, down = rows.filter((x) => x[2] < x[1]).length;
  const line = !b.all && !r.gymWas && !r.habitsWas ? '' : !b.all ? 'Раньше план почти не вёлся, так что это твоя точка отсчёта.' : up && !down ? 'Ты впереди себя прежнего по всем строкам.' : up >= down && up ? 'Вперёд больше, чем назад. Так и растут.' : down ? `${r.live ? 'Пока чуть тише, и время ещё есть.' : 'Было тише, чем раньше. Это не шаг назад: вернуться всегда легче, чем начать.'}` : 'Ты держишь свой уровень. Это тоже работа.';
  return section('Ты и ты раньше', h('span.muted', r.live ? `те же дни ${THE[r.mode][2]}` : THE[r.mode][2]), line ? [h('div', rows.map(([name, x, y, f]) => h('div.li.vs', h('span.grow', name), h('span.num.muted', f(x)), icon('arrow-right'), h('b.num', { class: y > x ? 'resttext' : '' }, f(y))))), h('p.muted', { style: { marginTop: '10px' } }, line)] : h('p.empty', `Сравнить пока не с чем: ${THE[r.mode][2]} записей нет.`));
}
// ---------- ближайший шаг ----------
export function nextStep(r) {
  if (!r.live) return null; const out = [], need = r.b.done - r.a.done + 1;
  if (r.b.done && need > 0 && need <= 6) out.push({ text: `Ещё ${things(need)}, и ты обгонишь те же дни ${THE[r.mode][2]}`, sub: `Тогда было ${r.b.done}, сейчас ${r.a.done}` });
  for (const g of r.goals.filter((x) => x.status === 'active' && (!r.area || String(x.area_id) === r.area))) {
    if (isRanked(g)) { const { ranks, unit } = SCALES[g.scale], n = ranks[ranks.indexOf(rankOf(g.scale, g.rank_now)) + 1]; if (n && n.at - g.rank_now > 0 && n.at - g.rank_now <= 100) out.push({ text: `До «${n.name}» осталось ${n.at - g.rank_now} ${unit}`, sub: g.title, goal: g, near: (n.at - g.rank_now) / 100 }); } else if (isNum(g) && !numWon(g) && g.num_now != null) { const m = marks(g).find((x) => !reached(g, g.num_now, x)), left = Math.abs(m - g.num_now), step = Math.abs((g.num_to - (g.num_from || 0)) / 10) || 1; if (m != null && left <= step * 0.6) out.push({ text: `До отметки ${sayNum(g, m)} осталось ${sayNum(g, left)}`, sub: g.title, goal: g, near: left / step }); }
  }
  const x = out.sort((p, q) => (p.near ?? 0.5) - (q.near ?? 0.5))[0]; if (!x) return null;
  return h('div.nextstep', icon('flag'), h('div.grow', h('b', x.text), h('span.muted', x.sub)), x.goal ? btn('В план на сегодня', () => act(async () => { const p = await t('plan_items').add({ title: x.goal.title, goal_id: x.goal.id, area_id: x.goal.area_id, minutes: 30, date: today() }); toast('Добавлено в план на сегодня', () => act(() => t('plan_items').del(p.id))); }), { kind: 'primary', ic: 'plus' }) : h('a.btn.primary', { href: '#/today' }, 'К плану дня'));
}

// ---------- что ещё можно забрать ----------
let open = '';
// Забрать: дело встаёт на сегодня. Повторяющееся событие остаётся на месте, сегодня появляется его копия.
const take = (x, minutes) => act(async () => {
  let back; if (x.eid) { const p = await t('plan_items').add({ title: x.title, area_id: x.area_id, minutes, date: today() }), r = await t('released').add({ event_id: x.eid, date: x.date, to: today() }); back = async () => { await t('plan_items').del(p.id); await t('released').del(r.id); }; } else { const old = (await t('plan_items').list()).find((p) => p.id === x.pid); await t('plan_items').set(x.pid, { date: today(), minutes, at: null }); back = () => t('plan_items').set(x.pid, { date: old.date, minutes: old.minutes, at: old.at }); }
  toast(`«${x.title}» ждёт тебя сегодня, ${dur(minutes)}`, () => act(back));
});
const letGo = (list) => act(async () => { const made = []; for (const x of list) made.push(await t('released').add(x.eid ? { event_id: x.eid, date: x.date } : { item_id: x.pid, date: x.date })); toast('Отпустил. Больше не висит', () => act(async () => { for (const r of made) await t('released').del(r.id); })); });
const short_ = (m) => Math.max(5, Math.min(15, Math.round(m / 2 / 5) * 5));
export function takeBox(r) {
  const miss = r.now.filter((x) => x.state === 'miss'), { a } = r; if (!miss.length) return a.all ? section('Ещё можно забрать', null, h('p.empty', a.free ? `Ничего не ждёт. Отпущено: ${a.free}.` : 'Ничего не ждёт. Всё, что задумал, либо сделано, либо перенесено.')) : null;
  const groups = [...miss.reduce((m, x) => m.set(`${x.title}|${x.area_id}`, [...(m.get(`${x.title}|${x.area_id}`) || []), x]), new Map()).values()].map((l) => l.sort((x, y) => (x.date < y.date ? 1 : -1))).sort((x, y) => (x[0].date < y[0].date ? 1 : -1)), key = r.mode + r.from, show = open === key ? groups : groups.slice(0, 5);
  const k = Math.min(miss.length, Math.max(1, Math.ceil(a.all * 0.1))), then = Math.round((a.done + k) / a.all * 100);
  return section('Ещё можно забрать', h('span.muted.num', miss.length), h('p.takelead', `Не сделано ${things(miss.length)}. Чтобы вместо ${a.share}% выходило ${then}%, хватит всего ${plural(k, 'дела', 'дел', 'дел')}. Забери одно сегодня, начни с самого лёгкого.`),
    h('div', show.map((l) => { const x = l[0], m = x.minutes || 30, s = short_(m); return h('div.li.take', areaIcon(x.area_id), h('span.main', h('span.t', x.title), h('span.s', l.length > 2 ? `${plural(l.length, 'раз', 'раза', 'раз')} не сложилось. Может, дело не в тебе, а в размере: попробуй ${dur(s)}` : `${l.map((y) => `${WD[weekday(y.date)]}, ${dm(y.date)}`).join(' и ')}${x.minutes ? `, ${dur(x.minutes)}` : ''}`)), h('span.row.wrap.takebtns', l.length > 2 || m <= s ? btn(`Сегодня, ${dur(s)}`, () => take(x, s), { ic: 'plus' }) : [btn('Сегодня', () => take(x, m), { ic: 'plus' }), btn(`Короче: ${dur(s)}`, () => take(x, s), { kind: 'plain' })], btn('Отпустить', () => letGo(l), { kind: 'plain' }))); })),
    groups.length > 5 && btn(open === key ? 'Свернуть' : `Показать все: ${groups.length}`, () => { open = open === key ? '' : key; S.refresh(); }, { kind: 'plain' }), a.free > 0 && h('p.muted.small', `Отпущено: ${a.free}. В проценты это не входит.`));
}
