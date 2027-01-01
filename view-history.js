// История: сначала то, что получилось, потом вся статистика целиком. Несделанное видно, но не давит.
import { S, h, icon, ib, seg, section, fmt, weekday, WD, areaIcon, areaOf, bar, today, addDays, addMonths, monday, monthEnd, monthName, toDate, dm, near, dur, plural } from './ui.js';
import { api, t } from './api.js';
import { perWeek, stage } from './habits.js';
import { ladder, isRanked, rankDelta, isNum, numLine } from './ranks.js';
import { sleepSection } from './sleep.js';
import { stepsSection } from './steps.js';
import { yearCard, thoughtRows } from './view-thoughts.js';
import { review, hero, winsBox, versus, nextStep, takeBox } from './review.js';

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
  else for (let d = from; d <= to; d = addDays(d, 1)) { const x = d, k = toDate(d).getDate(); cols.push({ v: by[d] || 0, off: d > today(), label: mode === 'week' ? WD[weekday(d)] : k === 1 || k % 5 === 0 ? k : '', tip: `${dm(d)}: ${by[d] ? dur(by[d]) : 'спокойный день'}`, run: () => openDay(x) }); }
  const peak = Math.max(60, ...cols.map((c) => c.v)) * 1.08;
  return section('Работа', sum > 0 && h('span.muted.num', `в среднем ${dur(Math.round(sum / days.length))} в рабочий день`), h('div.tiles', { style: { marginBottom: '6px' } }, h('div', h('b', dur(sum)), h('span.muted', { week: 'за неделю', month: 'за месяц', year: 'за год' }[mode])), h('div', h('b', days.length), h('span.muted', 'рабочих дней'))),
    h('div.sleepchart.work', { class: `by-${mode}`, style: { '--n': cols.length } }, cols.map((c) => h('button', { type: 'button', disabled: c.off, 'aria-label': c.tip, ...hover(c.tip), onclick: c.run }, h('span.plot', c.v > 0 && h('i.full', { style: { height: `${c.v / peak * 100}%` } }, mode !== 'month' && c.v >= peak * 0.16 && h('span.num', one(c.v)))), h('small', c.label)))),
    h('p.muted.small', 'Отдых сюда не входит. Время берётся с таймера или то, что ты указал после галочки, иначе из плана.'));
}

// ---------- план и факт ----------
const STATE = { full: ['Сделано', 'var(--c-green)', 'check'], part: ['Частично', 'color-mix(in srgb, var(--c-green) 50%, var(--raised))', 'circle'], move: ['Перенесено', 'color-mix(in srgb, var(--c-blue) 62%, var(--raised))', 'arrow-right'], miss: ['Не сделано', 'var(--gap)', 'circle'] }, KEYS = Object.keys(STATE);
const things = (n) => plural(n, 'занятие', 'занятия', 'занятий');
let openDays = new Set(), allDays = false;
function factSection(from, to, openDay, all, was) {
  const list = all.filter((x) => x.state !== 'wait' && x.state !== 'free'), wait = all.filter((x) => x.state === 'wait').length;
  if (!list.length) return section('Вся статистика', null, h('p.empty', wait ? `Сегодня в плане ещё ${things(wait)}. Отметишь, и появится сравнение.` : 'За этот период в плане ничего не было.'));
  const count = (l) => Object.fromEntries(KEYS.map((k) => [k, l.filter((x) => x.state === k).length])), sum = (l, f) => l.reduce((s, x) => s + (x[f] || 0), 0), c = count(list), share = Math.round((c.full + c.part) / list.length * 100);
  const words = (n) => KEYS.filter((k) => n[k]).map((k) => `${STATE[k][0].toLowerCase()} ${n[k]}`).join(', '), stack = (n, total) => h('span.stack', { 'aria-hidden': 'true' }, KEYS.filter((k) => n[k]).map((k) => h('i', { style: { flex: n[k], background: STATE[k][1] } })), total > 0 && h('i.none', { style: { flex: total } }));
  const keys = mode === 'year' ? Array.from({ length: 12 }, (_, i) => addMonths(from, i)) : (() => { const o = []; for (let d = from; d <= to; d = addDays(d, 1)) o.push(d); return o; })();
  const cols = keys.map((d) => { const l = list.filter((x) => (mode === 'year' ? x.date.startsWith(d.slice(0, 7)) : x.date === d)), n = count(l), k = toDate(d).getDate(), name = mode === 'year' ? fmt(d, { month: 'long' }) : dm(d); return { l, n, label: mode === 'year' ? fmt(d, { month: 'short' }).slice(0, 3) : mode === 'week' ? WD[weekday(d)] : k === 1 || k % 5 === 0 ? k : '', tip: l.length ? `${name}: ${words(n)}` : `${name}: ничего не планировал`, off: d > today(), run: () => { if (mode === 'year') { mode = 'month'; date = d; S.refresh(); } else openDay(d); } }; });
  const peak = Math.max(1, ...cols.map((x) => x.l.length));
  const areas = [...new Set(list.map((x) => x.area_id))].map((id) => { const l = list.filter((x) => x.area_id === id); return { id, l, n: count(l) }; }).sort((a, b) => b.l.length - a.l.length), wide = Math.max(...areas.map((a) => a.l.length));
  const groups = [...new Set(list.map((x) => x.date))].reverse();
  const line = (x) => h('div.li.fact', h('span.mark', { style: { '--c': STATE[x.state][1] } }, icon(STATE[x.state][2])), areaIcon(x.area_id), h('span.main', h('span.t', x.title), h('span.s', x.state === 'move' ? (x.to ? `Перенесено: ${near(x.to)}` : 'Отложено без даты') : STATE[x.state][0])), h('span.num.muted', x.state === 'full' || x.state === 'part' ? [dur(x.took), x.minutes > 0 && x.took !== x.minutes && ` из ${dur(x.minutes)}`] : x.minutes > 0 && dur(x.minutes)));
  const dayRow = (d, i) => { const l = list.filter((x) => x.date === d), n = count(l); return h('details', { open: mode === 'week' ? i < 2 && !openDays.has(`-${d}`) || openDays.has(d) : openDays.has(d), ontoggle: (e) => { if (e.currentTarget.open) { openDays.add(d); openDays.delete(`-${d}`); } else { openDays.delete(d); openDays.add(`-${d}`); } } }, h('summary', h('span.grow', h('b', `${WD[weekday(d)]}, ${dm(d)}`), h('span.muted.small', `  ${words(n)}`)), stack(n, 0)), l.map(line)); };
  return h('div.facts', section('Вся статистика', null,
    h('div.bigshare', h('div.row.wrap', h('b.num', `${share}%`), h('span', h('span', `Сделано ${c.full + c.part} из ${list.length}`), h('small.muted', was.share == null ? 'Первая точка отсчёта' : share > was.share ? `Раньше было ${was.share}%. Ты прибавил ${share - was.share}` : share === was.share ? 'Ровно как раньше: держишь уровень' : `Раньше было ${was.share}%. Вернуть можно: это ${plural(Math.max(1, Math.ceil((was.share - share) / 100 * list.length)), 'дело', 'дела', 'дел')}`))), h('div.sharebar', stack(c, 0))),
    h('div.tiles', { style: { marginBottom: '14px' } }, h('div', h('b.num', list.length), h('span.muted', 'было в плане')), KEYS.map((k) => h('div', h('b.num', c[k]), h('span.muted.key', { style: { '--c': STATE[k][1] } }, STATE[k][0].toLowerCase()))), h('div', h('b.num', dur(sum(list, 'took'))), h('span.muted', `сделано из ${dur(sum(list.filter((x) => x.state !== 'move'), 'minutes'))}`))),
    h('div.halves.wide', h('div', h('div.stackchart', { class: `by-${mode}`, style: { '--n': cols.length } }, cols.map((x) => h('button', { type: 'button', disabled: x.off, 'aria-label': x.tip, ...hover(x.tip), onclick: x.run }, h('span.plot', x.l.length > 0 && h('span.pile', { style: { height: `${x.l.length / peak * 100}%` } }, KEYS.filter((k) => x.n[k]).map((k) => h('i', { style: { flex: x.n[k], background: STATE[k][1] } })))), h('small', x.label), mode !== 'month' && h('small.q.num', x.l.length ? `${x.n.full + x.n.part}/${x.l.length}` : '')))), wait > 0 && h('p.muted.small', `Сегодня ещё не отмечено: ${wait}.`)),
      h('div', areas.map((a) => { const name = areaOf(a.id)?.name || 'Без направления'; return h('div.arow', { title: `${name}: ${words(a.n)}` }, h('span.n', areaIcon(a.id), h('span.nm', name)), h('span.fill', h('span', { style: { width: `${a.l.length / wide * 100}%` } }, stack(a.n, 0))), h('span.num.small', `${a.n.full + a.n.part} из ${a.l.length}`)); })))),
    mode !== 'year' && section('По дням', null, h('div.dayfacts', groups.slice(0, 7).map(dayRow)), groups.length > 7 && h('details', { open: allDays, ontoggle: (e) => { if (e.target === e.currentTarget) allDays = e.target.open; } }, h('summary.muted', `Остальные дни: ${groups.length - 7}`), h('div.dayfacts', groups.slice(7).map(dayRow)))));
}
async function thoughtSection(from, to) {
  const all = (await t('thoughts').list()).filter((x) => x.date), y = from.slice(0, 4), list = all.filter((x) => x.date >= from && x.date <= to && (!area || String(x.area_id) === area));
  if (mode === 'year') return section('Мысли', null, list.length ? yearCard(y, list) : h('p.empty', 'За этот год мыслей нет.'));
  const best = [...list.filter((x) => x.star), ...list.filter((x) => !x.star)].slice(0, 4);
  return section('Мысли', list.length > 0 && h('span.muted', plural(list.length, 'мысль', 'мысли', 'мыслей')), best.length ? thoughtRows(best) : h('p.empty', 'За этот период мыслей нет.'), h('a.btn.plain', { href: `#/thoughts/${y}` }, icon('folder'), `Все за ${y}`));
}

export async function historyView([start] = []) {
  tip.hidden = true; if (/^\d{4}-\d\d-\d\d$/.test(start || '')) { mode = 'week'; date = start; area = ''; history.replaceState(null, '', '#/history'); }
  const d = date || today();
  const [from, to] = mode === 'week' ? [monday(d), addDays(monday(d), 6)] : mode === 'month' ? [addMonths(d, 0), monthEnd(d)] : [`${d.slice(0, 4)}-01-01`, `${d.slice(0, 4)}-12-31`];
  const openMonth = (m) => { mode = 'month'; date = m; S.refresh(); };
  const toDay = (d) => { location.hash = `#/today/${d}`; }, [x, r, steps, ideas, work, sleep] = await Promise.all([api(`stats?from=${from}&to=${to}${area ? `&area=${area}` : ''}`), review(mode, from, to, area), !area && stepsSection(mode, from, to, hover, openMonth), thoughtSection(from, to), !area && workSection(from, to, (d) => { location.hash = `#/today/${d}`; }), !area && sleepSection(mode, from, to, hover, openMonth)]);
  const total = x.by_area.reduce((a, r) => a + r.minutes, 0), count = x.by_area.reduce((a, r) => a + r.count, 0);
  const move = (n) => { date = mode === 'week' ? addDays(d, 7 * n) : addMonths(d, mode === 'year' ? 12 * n : n); S.refresh(); };
  const rows = (area ? x.by_title : x.by_area).filter((r) => r.minutes), days = mode === 'week' ? 7 : mode === 'year' ? Math.round((toDate(to) - toDate(from)) / 864e5) + 1 : Number(to.slice(8)), top = Math.max(1, ...rows.map((r) => r.minutes)), peak = Math.max(1, ...x.weeks.map((w) => w.minutes));
  const parts = [['Занятия', x.split.work, 'var(--c-blue)'], ['Отдых', x.split.rest, 'var(--c-green)'], ['Без плана', x.split.open, 'var(--press)']];
  const filter = h('select', { 'aria-label': 'Направление', style: { width: 'auto' }, onchange: (e) => { area = e.target.value; S.refresh(); } }, h('option', { value: '' }, 'Все направления'), S.areas.map((a) => h('option', { value: String(a.id), selected: String(a.id) === area }, a.name)));

  return h('div', h('div.head', h('h1', 'История'), h('div.row.wrap', filter, seg([{ value: 'week', label: 'Неделя' }, { value: 'month', label: 'Месяц' }, { value: 'year', label: 'Год' }], mode, (v) => { mode = v; S.refresh(); }))),
    h('div.row', { style: { marginBottom: '18px' } }, h('strong', mode === 'week' ? `${dm(from)} – ${dm(to)}` : mode === 'year' ? `${from.slice(0, 4)} год` : monthName(from)), ib('chevron-left', 'Раньше', () => move(-1), { 'data-f': 'prev' }), ib('chevron-right', 'Позже', () => move(1), { 'data-f': 'next' })),
    hero(r, toDay, hover), nextStep(r), h('div.halves', winsBox(r), versus(r)), takeBox(r),
    factSection(from, to, toDay, r.now, r.b),
    h('div.tiles', h('div', h('b', dur(total)), h('span.muted', 'на занятия и отдых')), h('div', h('b', count), h('span.muted', 'сделано, вместе с отдыхом')), !area && h('div', h('b', dur(x.rest.minutes)), h('span.muted', `отдых, ${plural(x.rest.days, 'день', 'дня', 'дней')}`)), !area && x.rest.empty_days > 0 && h('div', h('b', x.rest.empty_days), h('span.muted', 'дней оставлено пустыми'))),
    !area && h('div.halves.wide', work, sleep, steps, ideas),
    h('div.halves',
      area && ideas,
      section(area ? 'Время по занятиям' : 'Время по направлениям', null, rows.length ? rows.map((r) => { const name = area ? r.title : areaOf(r.area_id)?.name || 'Без направления'; return h('button.hb', { type: 'button', ...hover(`${name}: ${dur(r.minutes)}, ${plural(r.count, 'занятие', 'занятия', 'занятий')}`) }, h('span.n', areaIcon(area || r.area_id), name), h('span.track', h('i', { style: { width: `calc((100% - 76px) * ${r.minutes / top})` } }), h('span.num.small', hours(r.minutes)))); }) : h('p.empty', 'За этот период отметок нет.')),
      section('Последние 8 недель', null, !x.weeks.some((w) => w.minutes) ? h('p.empty', 'График появится после первых отметок.') : h('div.colchart', x.weeks.map((w) => h('button', { type: 'button', 'aria-label': `Неделя с ${dm(w.start)}: ${dur(w.minutes)}`, ...hover(`Неделя с ${dm(w.start)}: ${dur(w.minutes)}, выполнено ${w.count}`) }, w.minutes === peak && h('span.num', hours(w.minutes)), h('i', { style: { height: `${(w.minutes / peak) * 130}px` } }), h('small.num', w.start.slice(8), '.', w.start.slice(5, 7)))))),
      !area && section('Куда ушло время', null, x.split.total ? [h('div.split', parts.filter((p) => p[1]).map(([n, v, c]) => h('i', { style: { background: c, flex: v }, title: `${n}: ${dur(v)}` }))), h('div.legend', parts.map(([n, v, c]) => h('span', h('i', { style: { background: c } }), `${n}, ${dur(v)}`))), h('p.muted.small', { style: { marginTop: '10px' } }, `Учтены дни, где указано свободное время: ${x.split.days}`)] : h('p.empty', 'Появится, когда укажешь свободное время на экране дня.')),
      section('Привычки', null, x.habits.length ? x.habits.map((r) => { const goal = Math.max(1, Math.round(perWeek(r) * days / 7)); return h('div.goal', h('div.row', h('span.grow', r.title), h('span.num', `${r.count} из ${goal}`)), bar(Math.min(100, Math.round(r.count / goal * 100))), h('p.muted.small', stage(r, r.total).name)); }) : h('p.empty', 'Здесь будет видно, как идут привычки.')),
      section('Цели', null, x.goals.length ? x.goals.map((g) => h('div.goal', h('div.row', h('span.grow', g.title), !isRanked(g) && !isNum(g) && h('span.num', `${g.progress}%`)), isRanked(g) ? ladder(g) : isNum(g) ? numLine(g) : bar(g.progress), h('p.muted.small', isRanked(g) ? rankDelta(g) : g.delta ? `За период ${g.delta > 0 ? '+' : '−'}${Math.abs(g.delta)} п.п.` : 'За период без изменений', g.minutes ? `, ${dur(g.minutes)}` : ''))) : h('p.empty', 'Активных целей нет.')),
      !area && x.idle.length > 0 && section('Можно вернуться', null, h('p.muted.small', 'Сюда ты давно не заглядывал. Хватит и пяти минут.'), x.idle.map((r) => h('a.li', { href: `#/area/${r.id}`, style: { textDecoration: 'none' } }, areaIcon(r.id), h('span.main', areaOf(r.id)?.name), h('span.muted', near(r.last)))))));
}
