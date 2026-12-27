// Календарь: день, неделя, месяц.
import { S, h, btn, ib, icon, seg, colorFor, areaOf, today, addDays, addMonths, monday, monthEnd, monthName, weekday, WD, dayName, long, short, mins, toDate, dur } from './ui.js';
import { api, t, act } from './api.js';
import { eventForm, openEvent, moveEvent, taskForm, planForm, clock } from './forms.js';

const PX = 48; // высота одного часа
const wide = () => matchMedia('(min-width: 761px)').matches;
let drag = null; // что сейчас тащат: {event} или {item}, и за какое место схватили
const draggable = (what) => ({ draggable: 'true',
  ondragstart: (e) => { drag = { ...what, grab: e.currentTarget.closest('.col') ? e.offsetY : 0 }; S.busy = true; e.dataTransfer.setData('text/plain', ''); e.dataTransfer.effectAllowed = 'move'; },
  ondragend: () => { drag = null; S.busy = false; document.querySelectorAll('.slot').forEach((s) => s.remove()); } });
const press = (fn) => ({ role: 'button', tabindex: 0, onclick: fn, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } } });
// Карточка события или занятия из плана. Без времени: крупная, в верхнем ряду
const card = (x, { style = {}, plan = false, slim = false } = {}) => { const from = plan ? x.at : x.start; const time = from && (plan ? `${from}, ${dur(x.minutes)}` : x.end ? `${from} – ${x.end}` : from);
  return h('div.ev', { class: `${from ? '' : 'big'} ${slim ? 'slim' : ''} ${plan ? 'plan' : ''} ${x.done ? 'done' : ''}`, title: [x.title, time, x.note].filter(Boolean).join(', '), style: { '--c': colorFor(x), ...style }, ...press(() => (plan ? planForm(x) : openEvent(x))), ...draggable(plan ? { item: x } : { event: x }) },
    h('b', x.done ? icon('check') : !from && areaOf(x.area_id) && icon(areaOf(x.area_id).icon), h('span', x.title)), time && h('span.num', time)); };
const eventBox = (e, style, slim) => card(e, { style, slim });

// Столбец принимает карточки и показывает, на какое время она встанет
function dropZone(d, first, last) {
  const at = (e, col) => Math.max(first * 60, Math.min(last * 60 - 15, Math.round(((e.clientY - col.getBoundingClientRect().top - drag.grab) / PX * 60 + first * 60) / 15) * 15));
  return {
    ondragover: (e) => { if (!drag) return; e.preventDefault(); const col = e.currentTarget, m = at(e, col); let slot = col.querySelector('.slot'); if (!slot) { document.querySelectorAll('.slot').forEach((s) => s.remove()); slot = h('div.slot.num'); col.append(slot); } slot.style.top = `${(m / 60 - first) * PX}px`; slot.textContent = clock(m); },
    ondrop: (e) => { if (!drag) return; e.preventDefault(); const { event, item } = drag, start = clock(at(e, e.currentTarget)); S.busy = false; drag = null; document.querySelectorAll('.slot').forEach((s) => s.remove());
      if (item) act(() => t('plan_items').set(item.id, { at: start, date: d })); else moveEvent(event, d, start); },
  };
}
const shelfDrop = (d) => ({ ondragover: (e) => { if (drag?.event) e.preventDefault(); }, ondrop: (e) => { if (!drag?.event) return; e.preventDefault(); const { event } = drag; S.busy = false; drag = null; moveEvent(event, d, null); } });
const marks = (data, d) => [
  ...data.deadlines.filter((x) => x.due_date === d).map((x) => h('button.ev.big', { type: 'button', title: `Срок: ${x.title.slice(0, 200)}`, style: { '--c': 'var(--soft)' }, onclick: () => taskForm(x) }, h('b', icon('flag'), h('span', `Срок: ${x.title}`)))),
  ...data.goals.filter((x) => x.due_date === d).map((x) => h('a.ev.big', { href: '#/goals', style: { '--c': 'var(--soft)', textDecoration: 'none' } }, h('b', icon('target'), h('span', `Цель: ${x.title}`)))),
];

// Пересекающиеся события делят ширину столбца
function lanes(list) {
  const out = []; let group = [], end = -1;
  const flush = () => { const n = Math.max(0, ...group.map((g) => g.lane + 1)); group.forEach((g) => { g.of = n; }); out.push(...group); group = []; };
  for (const e of [...list].sort((a, b) => mins(a.start) - mins(b.start))) {
    const from = mins(e.start), to = Math.max(from + 30, e.end ? mins(e.end) : from + 60);
    if (from >= end) flush();
    let lane = 0; while (group.some((g) => g.lane === lane && g.to > from)) lane += 1;
    group.push({ e, from, to, lane }); end = Math.max(end, to);
  }
  flush();
  return out;
}

function timeline(dates, data) {
  // На сетке стоят события и те занятия плана, у которых указано время
  const timed = [...data.events.filter((e) => e.start), ...data.items.filter((i) => i.at).map((i) => ({ plan: i, on: i.date, start: i.at, end: clock(Math.min(1439, mins(i.at) + i.minutes)) }))];
  const loose = data.events.some((e) => !e.start);
  const first = Math.min(8, ...timed.map((e) => Math.floor(mins(e.start) / 60)));
  const last = Math.max(22, ...timed.map((e) => Math.min(24, Math.ceil((e.end ? mins(e.end) : mins(e.start) + 60) / 60))));
  const height = (last - first) * PX;
  return h('div', loose && wide() && h('p.muted.small', { style: { margin: '-12px 0 14px' } }, 'Перетащи карточку на нужный час, чтобы задать время.'), h('div.wk', { style: { '--n': dates.length } },
    dates.length > 1 && [h('span'), dates.map((d) => h('a.hd', { href: `#/calendar/day/${d}`, class: d === today() ? 'now' : '', style: { textDecoration: 'none' } }, `${WD[weekday(d)]} ${toDate(d).getDate()}`))],
    h('span.muted.small', { style: { paddingTop: '6px' } }, 'весь день'), dates.map((d) => h('div.all', shelfDrop(d), data.events.filter((e) => e.on === d && !e.start).map((e) => eventBox(e)), marks(data, d))),
    h('div.hours', { style: { height: `${height}px` } }, Array.from({ length: last - first }, (_, i) => i > 0 && h('span', { style: { top: `${i * PX}px` } }, `${first + i}:00`))),
    dates.map((d) => h('div.col', { ...dropZone(d, first, last), style: { height: `${height}px` }, onclick: (ev) => {
      if (ev.target !== ev.currentTarget) return;
      const hour = String(first + Math.floor(ev.offsetY / PX)).padStart(2, '0');
      eventForm(null, { date: d, start: `${hour}:00`, end: hour === '23' ? '23:59' : `${String(Number(hour) + 1).padStart(2, '0')}:00` });
    } }, lanes(timed.filter((e) => e.on === d)).map(({ e, from, to, lane, of }) => ((style, slim = to - from < 55) => (e.plan ? card(e.plan, { plan: true, style, slim }) : eventBox(e, style, slim)))({ top: `${(from / 60 - first) * PX}px`, height: `${((Math.min(to, last * 60) - from) / 60) * PX - 2}px`, left: `calc(${(lane / of) * 100}% + 2px)`, width: `calc(${100 / of}% - 4px)` }))))));
}

const agenda = (dates, data) => h('div.agenda', dates.map((d) => {
  const evs = data.events.filter((e) => e.on === d), m = marks(data, d), at = data.items.filter((i) => i.at && i.date === d).sort((a, b) => a.at.localeCompare(b.at));
  return h('div', h('h3', h('a', { href: `#/calendar/day/${d}`, style: { textDecoration: 'none' } }, `${dayName(d)}, ${long(d)}`)),
    evs.length + m.length + at.length ? h('div', { style: { display: 'grid', gap: '6px', marginTop: '6px' } }, evs.map((e) => eventBox(e))) : h('p.muted.small', 'Событий нет'),
    m.length > 0 && h('div', { style: { display: 'grid', gap: '4px', marginTop: '6px' } }, m), at.length > 0 && h('div', { style: { display: 'grid', gap: '6px', marginTop: '6px' } }, at.map((i) => card(i, { plan: true }))));
}));

export async function calendarView([mode = 'week', date = today()]) {
  const start = mode === 'day' ? date : mode === 'week' ? monday(date) : monday(addMonths(date, 0));
  const end = mode === 'day' ? date : mode === 'week' ? addDays(start, 6) : addDays(monday(monthEnd(date)), 6);
  const data = await api(`calendar?from=${start}&to=${end}`);
  const dates = []; for (let d = start; d <= end; d = addDays(d, 1)) dates.push(d);
  const move = (n) => { location.hash = `#/calendar/${mode}/${mode === 'month' ? addMonths(date, n) : addDays(date, mode === 'week' ? n * 7 : n)}`; };
  const title = mode === 'day' ? `${dayName(date)}, ${long(date)}` : mode === 'week' ? `${short(start)} – ${short(end)}` : monthName(date);

  let content;
  if (mode === 'day') {
    content = h('div.cols', timeline([date], data), h('div', h('h2', 'План на день'), h('p.muted.small', wide() ? 'Перетащи занятие на сетку, чтобы поставить его на время.' : 'Нажми на занятие, чтобы указать время.'),
      data.events.filter((e) => e.in_plan && !e.start).length + data.items.length ? data.items.map((i) => h('div.li.take', { class: i.done ? 'off' : '', ...draggable({ item: i }) }, h('button.main', { type: 'button', onclick: () => planForm(i) }, h('span.t', i.title), i.at && h('span.s', i.at)), h('span.muted.num', dur(i.minutes)))) : h('p.empty', 'План пуст.'), h('a.btn', { href: `#/today/${date}`, style: { marginTop: '14px' } }, 'Открыть день')));
  } else if (mode === 'week') content = wide() ? timeline(dates, data) : agenda(dates, data);
  else {
    content = h('div.cal', WD.map((w) => h('small', w)), dates.map((d) => {
      const list = [...data.events.filter((e) => e.on === d).map((e) => h('span.ev', { style: { '--c': colorFor(e) } }, e.start && `${e.start} `, e.title)), ...data.deadlines.filter((x) => x.due_date === d).map((x) => h('span.ev', { style: { '--c': 'var(--soft)' } }, `Срок: ${x.title}`)), ...data.goals.filter((x) => x.due_date === d).map((x) => h('span.ev', { style: { '--c': 'var(--soft)' } }, `Цель: ${x.title}`))];
      return h('button.d', { type: 'button', class: `${d.slice(0, 7) !== date.slice(0, 7) ? 'out' : ''} ${d === today() ? 'now' : ''}`, 'aria-label': `${long(d)}, событий: ${list.length}`, onclick: () => { location.hash = `#/calendar/day/${d}`; } }, h('b.num', toDate(d).getDate()), list.slice(0, 3), list.length > 3 && h('small.muted', `ещё ${list.length - 3}`));
    }));
  }
  return h('div', h('div.head', h('h1', title), h('div.row.wrap',
    h('div.row', { style: { gap: 0 } }, ib('chevron-left', 'Назад', () => move(-1), { 'data-f': 'prev' }), ib('chevron-right', 'Вперёд', () => move(1), { 'data-f': 'next' })),
    !(start <= today() && today() <= end) && h('a.btn', { href: `#/calendar/${mode}` }, 'Сегодня'),
    seg([{ value: 'day', label: 'День' }, { value: 'week', label: 'Неделя' }, { value: 'month', label: 'Месяц' }], mode, (m) => { location.hash = `#/calendar/${m}/${date}`; }),
    btn('Событие', () => eventForm(null, { date: mode === 'day' ? date : dates.includes(today()) ? today() : date }), { ic: 'plus', kind: 'primary' }))), content);
}
