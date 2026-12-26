// Привычки: неделя целиком, без серий и обнулений.
import { h, btn, ib, tick, section, dialog, today, addDays, addMonths, monday, monthEnd, monthName, weekday, WD, toDate, long } from '../ui.js';
import { api, t, act } from '../api.js';
import { habitForm } from '../forms.js';
import { perWeek, stage } from '../habits.js';

const planned = (x, d) => x.period !== 'days' || x.weekdays.split(',').includes(String(weekday(d)));
const EXAMPLES = [['Немецкий', {}], ['Английский', {}], ['Креатин', {}], ['Уход за кожей', {}], ['Вечерний душ', {}], ['Тренировка', { period: 'week', target: 3 }], ['Гитара', { period: 'week', target: 4 }]];

const stageLine = (x, total) => { const s = stage(x, total); return h('span.stage.small', h('span.dots', { 'aria-hidden': 'true' }, [0, 1, 2, 3].map((i) => h('i', { class: i <= s.level ? 'on' : '' }))), s.name, s.next && h('span.muted', `, ещё ${s.left} до «${s.next}»`)); };

async function history(x) {
  let month = addMonths(today(), 0);
  const body = h('div');
  const draw = async () => {
    const end = monthEnd(month), done = new Set((await api(`habit-logs?from=${month}&to=${end}`)).filter((l) => l.habit_id === x.id).map((l) => l.date));
    const days = []; for (let d = month; d <= end; d = addDays(d, 1)) days.push(d);
    body.replaceChildren(h('div.row', h('strong.grow', monthName(month)), ib('chevron-left', 'Предыдущий месяц', () => { month = addMonths(month, -1); draw(); }), ib('chevron-right', 'Следующий месяц', () => { month = addMonths(month, 1); draw(); })),
      h('p.muted', { style: { margin: '2px 0 12px' } }, `Отмечено дней: ${done.size} из ${days.length}`),
      h('div.month', WD.map((w) => h('small', w)), Array.from({ length: weekday(month) }, () => h('span')), days.map((d) => h('button.num', { type: 'button', 'aria-pressed': String(done.has(d)), 'aria-label': long(d), onclick: async () => { await act(() => api(`habit-logs/${x.id}/${d}`, 'PUT', { done: !done.has(d) })); draw(); } }, toDate(d).getDate()))));
  };
  await draw();
  const el = dialog(x.title, [body, h('footer', btn('Изменить привычку', () => { el.close(); habitForm(x); }, { ic: 'pencil' }))]);
}

export async function habitsView([week = today()]) {
  const start = monday(week), days = Array.from({ length: 7 }, (_, i) => addDays(start, i)), m0 = addMonths(week, 0);
  const from = start < m0 ? start : m0, to = days[6] > monthEnd(week) ? days[6] : monthEnd(week);
  const [all, totals, logs] = await Promise.all([t('habits').list(), api('habit-totals'), api(`habit-logs?from=${from}&to=${to}`)]);
  const list = all.filter((x) => !x.archived), old = all.filter((x) => x.archived), has = new Set(logs.map((l) => `${l.habit_id} ${l.date}`));
  const inMonth = (x) => logs.filter((l) => l.habit_id === x.id && l.date >= m0 && l.date <= monthEnd(week)).length;
  const go = (n) => { location.hash = `#/habits/${addDays(start, n)}`; };
  return h('div', h('div.head', h('h1', 'Привычки'), h('div.row', { style: { gap: 0 } }, ib('chevron-left', 'Предыдущая неделя', () => go(-7)), ib('chevron-right', 'Следующая неделя', () => go(7))), btn('Привычка', () => habitForm(), { ic: 'plus', kind: 'primary' })),
    list.length ? h('table.habits', h('thead', h('tr', h('th', `Неделя с ${long(start)}`), days.map((d) => h('th', { class: d === today() ? 'now' : '', scope: 'col' }, `${WD[weekday(d)]} ${toDate(d).getDate()}`)))),
      h('tbody', list.map((x) => { const n = days.filter((d) => has.has(`${x.id} ${d}`)).length; return h('tr', h('td', h('button.main', { type: 'button', onclick: () => history(x) }, h('span.t', x.title), h('span.s.muted.small', { style: { display: 'block' } }, `${n} из ${perWeek(x)} за неделю, ${inMonth(x)} за месяц`), stageLine(x, totals[x.id] || 0))),
        days.map((d) => { const on = has.has(`${x.id} ${d}`); return h('td', tick(on, `${x.title}, ${long(d)}`, () => act(() => api(`habit-logs/${x.id}/${d}`, 'PUT', { done: !on })), { class: planned(x, d) ? '' : 'rest', 'data-f': `${x.id}-${d}` })); })); })))
      : h('div.empty', h('p', 'Выбери пример или создай свою привычку. Пропущенный день ничего не обнуляет.'), h('div.chips', { style: { marginTop: '14px' } }, EXAMPLES.map(([title, x]) => h('button.chip', { type: 'button', onclick: () => habitForm(null, { title, ...x }) }, title)))),
    list.length > 0 && h('p.muted.small', { style: { marginTop: '22px', maxWidth: '640px' } }, 'Ступень растёт с каждой отметкой: через неделю, четыре и десять недель в своём ритме. Пропуск её не снижает.'),
    old.length > 0 && h('div', { style: { marginTop: '34px' } }, section('Архив', null, old.map((x) => h('div.li', h('button.main', { type: 'button', onclick: () => habitForm(x) }, x.title), btn('Вернуть', () => act(() => t('habits').set(x.id, { archived: 0 })), { kind: 'plain' }))))));
}
