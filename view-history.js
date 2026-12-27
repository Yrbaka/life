// История: что было на самом деле. Без оценок.
import { S, h, ib, seg, section, fmt, weekday, WD, areaIcon, areaOf, bar, today, addDays, addMonths, monday, monthEnd, monthName, toDate, short, near, dur, plural } from './ui.js';
import { api } from './api.js';
import { perWeek, stage } from './habits.js';
import { ladder, isRanked, rankDelta } from './ranks.js';
import { sleepSection } from './sleep.js';

let mode = 'week', date = null, area = '';
const tip = h('div', { id: 'tip', hidden: true, role: 'tooltip' });
const hover = (text) => {
  const show = (e) => { document.body.append(tip); tip.textContent = text; tip.hidden = false; const r = e.currentTarget.getBoundingClientRect(); tip.style.left = `${Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2))}px`; tip.style.top = `${Math.max(8, r.top - tip.offsetHeight - 4)}px`; };
  const hide = () => { tip.hidden = true; };
  return { onpointerenter: show, onfocus: show, onpointerleave: hide, onblur: hide };
};
const hours = (m) => (m < 60 ? dur(m) : `${new Intl.NumberFormat('ru', { maximumFractionDigits: 1 }).format(m / 60)} ч`);

// Сколько работал: столбик на день, в году на месяц. Заполняется само из галочек и таймера.
async function workSection(from, to, openDay) {
  const by = await api(`work?from=${from}&to=${to}`), days = Object.keys(by), sum = days.reduce((s, d) => s + by[d], 0), cols = [], one = (m) => new Intl.NumberFormat('ru', { maximumFractionDigits: m < 600 ? 1 : 0 }).format(m / 60);
  if (mode === 'year') for (let i = 0; i < 12; i++) { const s = addMonths(from, i), list = days.filter((d) => d.startsWith(s.slice(0, 7))), m = list.reduce((a, d) => a + by[d], 0), name = fmt(s, { month: 'long' }); cols.push({ v: m, label: fmt(s, { month: 'short' }).slice(0, 3), tip: m ? `${name}: ${dur(m)}, ${plural(list.length, 'рабочий день', 'рабочих дня', 'рабочих дней')}` : `${name}: нет записей`, run: () => { mode = 'month'; date = s; S.refresh(); } }); }
  else for (let d = from; d <= to; d = addDays(d, 1)) { const x = d, k = toDate(d).getDate(); cols.push({ v: by[d] || 0, off: d > today(), label: mode === 'week' ? WD[weekday(d)] : k === 1 || k % 5 === 0 ? k : '', tip: `${short(d)}: ${by[d] ? dur(by[d]) : 'не работал'}`, run: () => openDay(x) }); }
  const peak = Math.max(60, ...cols.map((c) => c.v)) * 1.08;
  return section('Работа', sum > 0 && h('span.muted.num', `в среднем ${dur(Math.round(sum / days.length))} в рабочий день`), h('div.tiles', { style: { marginBottom: '6px' } }, h('div', h('b', dur(sum)), h('span.muted', { week: 'за неделю', month: 'за месяц', year: 'за год' }[mode])), h('div', h('b', days.length), h('span.muted', 'рабочих дней'))),
    h('div.sleepchart.work', { class: `by-${mode}`, style: { '--n': cols.length } }, cols.map((c) => h('button', { type: 'button', disabled: c.off, 'aria-label': c.tip, ...hover(c.tip), onclick: c.run }, h('span.plot', c.v > 0 && h('i.full', { style: { height: `${c.v / peak * 100}%` } }, mode !== 'month' && c.v >= peak * 0.16 && h('span.num', one(c.v)))), h('small', c.label)))),
    h('p.muted.small', 'Отдых сюда не входит. Если включал таймер, берётся его время, иначе время из плана.'));
}

export async function historyView() {
  tip.hidden = true;
  const d = date || today();
  const [from, to] = mode === 'week' ? [monday(d), addDays(monday(d), 6)] : mode === 'month' ? [addMonths(d, 0), monthEnd(d)] : [`${d.slice(0, 4)}-01-01`, `${d.slice(0, 4)}-12-31`];
  const [x, work, sleep] = await Promise.all([api(`stats?from=${from}&to=${to}${area ? `&area=${area}` : ''}`), !area && workSection(from, to, (d) => { location.hash = `#/today/${d}`; }), !area && sleepSection(mode, from, to, hover, (m) => { mode = 'month'; date = m; S.refresh(); })]);
  const total = x.by_area.reduce((a, r) => a + r.minutes, 0), count = x.by_area.reduce((a, r) => a + r.count, 0);
  const move = (n) => { date = mode === 'week' ? addDays(d, 7 * n) : addMonths(d, mode === 'year' ? 12 * n : n); S.refresh(); };
  const rows = (area ? x.by_title : x.by_area).filter((r) => r.minutes), days = mode === 'week' ? 7 : mode === 'year' ? Math.round((toDate(to) - toDate(from)) / 864e5) + 1 : Number(to.slice(8)), top = Math.max(1, ...rows.map((r) => r.minutes)), peak = Math.max(1, ...x.weeks.map((w) => w.minutes));
  const parts = [['Занятия', x.split.work, 'var(--c-blue)'], ['Отдых', x.split.rest, 'var(--c-green)'], ['Без плана', x.split.open, 'var(--press)']];
  const filter = h('select', { 'aria-label': 'Направление', style: { width: 'auto' }, onchange: (e) => { area = e.target.value; S.refresh(); } }, h('option', { value: '' }, 'Все направления'), S.areas.map((a) => h('option', { value: String(a.id), selected: String(a.id) === area }, a.name)));

  return h('div', h('div.head', h('h1', 'История'), h('div.row.wrap', filter, seg([{ value: 'week', label: 'Неделя' }, { value: 'month', label: 'Месяц' }, { value: 'year', label: 'Год' }], mode, (v) => { mode = v; S.refresh(); }))),
    h('div.row', { style: { marginBottom: '18px' } }, h('strong', mode === 'week' ? `${short(from)} – ${short(to)}` : mode === 'year' ? `${from.slice(0, 4)} год` : monthName(from)), ib('chevron-left', 'Раньше', () => move(-1), { 'data-f': 'prev' }), ib('chevron-right', 'Позже', () => move(1), { 'data-f': 'next' })),
    h('div.tiles', h('div', h('b', dur(total)), h('span.muted', 'на занятия и отдых')), h('div', h('b', count), h('span.muted', 'выполнено')), !area && h('div', h('b', dur(x.rest.minutes)), h('span.muted', `отдых, ${plural(x.rest.days, 'день', 'дня', 'дней')}`)), !area && x.rest.empty_days > 0 && h('div', h('b', x.rest.empty_days), h('span.muted', 'дней оставлено пустыми'))),
    !area && h('div.halves.wide', work, sleep),
    h('div.halves',
      section(area ? 'Время по занятиям' : 'Время по направлениям', null, rows.length ? rows.map((r) => { const name = area ? r.title : areaOf(r.area_id)?.name || 'Без направления'; return h('button.hb', { type: 'button', ...hover(`${name}: ${dur(r.minutes)}, ${plural(r.count, 'занятие', 'занятия', 'занятий')}`) }, h('span.n', areaIcon(area || r.area_id), name), h('span.track', h('i', { style: { width: `calc((100% - 76px) * ${r.minutes / top})` } }), h('span.num.small', hours(r.minutes)))); }) : h('p.empty', 'За этот период отметок нет.')),
      section('Последние 8 недель', null, !x.weeks.some((w) => w.minutes) ? h('p.empty', 'График появится после первых отметок.') : h('div.colchart', x.weeks.map((w) => h('button', { type: 'button', 'aria-label': `Неделя с ${short(w.start)}: ${dur(w.minutes)}`, ...hover(`Неделя с ${short(w.start)}: ${dur(w.minutes)}, выполнено ${w.count}`) }, w.minutes === peak && h('span.num', hours(w.minutes)), h('i', { style: { height: `${(w.minutes / peak) * 130}px` } }), h('small.num', w.start.slice(8), '.', w.start.slice(5, 7)))))),
      !area && section('Куда ушло время', null, x.split.total ? [h('div.split', parts.filter((p) => p[1]).map(([n, v, c]) => h('i', { style: { background: c, flex: v }, title: `${n}: ${dur(v)}` }))), h('div.legend', parts.map(([n, v, c]) => h('span', h('i', { style: { background: c } }), `${n}, ${dur(v)}`))), h('p.muted.small', { style: { marginTop: '10px' } }, `Учтены дни, где указано свободное время: ${x.split.days}`)] : h('p.empty', 'Появится, когда укажешь свободное время на экране дня.')),
      section('Привычки', null, x.habits.length ? x.habits.map((r) => { const goal = Math.max(1, Math.round(perWeek(r) * days / 7)); return h('div.goal', h('div.row', h('span.grow', r.title), h('span.num', `${r.count} из ${goal}`)), bar(Math.min(100, Math.round(r.count / goal * 100))), h('p.muted.small', stage(r, r.total).name)); }) : h('p.empty', 'Здесь будет видно, как идут привычки.')),
      section('Цели', null, x.goals.length ? x.goals.map((g) => h('div.goal', h('div.row', h('span.grow', g.title), !isRanked(g) && h('span.num', `${g.progress}%`)), isRanked(g) ? ladder(g) : bar(g.progress), h('p.muted.small', isRanked(g) ? rankDelta(g) : g.delta ? `За период ${g.delta > 0 ? '+' : '−'}${Math.abs(g.delta)} п.п.` : 'За период без изменений', g.minutes ? `, ${dur(g.minutes)}` : ''))) : h('p.empty', 'Активных целей нет.')),
      !area && x.idle.length > 0 && section('Давно не было', null, h('p.muted.small', 'Просто для сведения: больше двух недель без отметок.'), x.idle.map((r) => h('a.li', { href: `#/area/${r.id}`, style: { textDecoration: 'none' } }, areaIcon(r.id), h('span.main', areaOf(r.id)?.name), h('span.muted', near(r.last)))))));
}
