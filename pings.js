// Свои напоминания и вес.
import { S, h, btn, ib, icon, tick, section, form, menu, toast, today, addDays, near, short, WD, weekday, mins } from './ui.js';
import { api, t, act, removeRow } from './api.js';

export const weightForm = (date = today(), value) => form({ title: `Вес, ${near(date)}`, value: { value, date }, action: 'Записать', fields: [{ name: 'value', label: 'Сколько, кг', type: 'number', min: 20, max: 400, step: 0.1, required: true, half: true }, { name: 'date', label: 'День', type: 'date', required: true, half: true }],
  save: async (v) => { await api(`weights/${v.date}`, 'PUT', { value: v.value }); await S.refresh(); toast('Вес записан'); }, remove: value != null && (() => act(() => api(`weights/${date}`, 'PUT', { value: null }))) });

const when = (x) => (x.period === 'daily' || (x.period === 'days' && x.weekdays.length === 13) ? 'каждый день' : x.period === 'days' ? x.weekdays.split(',').filter(Boolean).map((d) => WD[d]).join(', ') : x.date ? near(x.date) : '');
export const pingForm = (row, value = {}) => form({ title: row ? 'Напоминание' : 'Новое напоминание', value: row || { time: '09:00', period: 'daily', date: today(), ...value }, fields: [
  { name: 'title', label: 'О чём напомнить', required: true, placeholder: 'Выпить витамины' }, { name: 'time', label: 'Во сколько', type: 'time', half: true },
  { name: 'period', label: 'Как часто', type: 'select', half: true, options: [['daily', 'Каждый день'], ['days', 'По дням недели'], ['once', 'Один раз']] },
  { name: 'weekdays', label: 'Дни', type: 'weekdays', show: (v) => v.period === 'days' }, { name: 'date', label: 'День', type: 'date', show: (v) => v.period === 'once' },
  { name: 'weight', label: 'Это взвешивание: по нажатию записать вес', type: 'check', value: (row || value).kind === 'weight' ? 1 : 0 }, row && { name: 'off', label: 'Временно выключить', type: 'check' },
].filter(Boolean), save: async ({ weight, ...v }) => { if (v.period === 'days' && !v.weekdays) throw new Error('Выбери хотя бы один день'); if (v.period === 'once' && !v.date) throw new Error('Выбери день'); v.kind = weight ? 'weight' : ''; if (row) await t('pings').set(row.id, v); else await t('pings').add(v); await S.refresh(); }, remove: row && (() => removeRow('pings', row.id, 'Напоминание удалено')) });

// Файл для календаря телефона: он напомнит, даже когда LIFE закрыт
const esc = (s) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
export function ics(list) {
  const two = (n) => String(n).padStart(2, '0'), stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), DAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'], out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LIFE//RU', 'CALSCALE:GREGORIAN'];
  for (const x of list) {
    let d = x.period === 'once' ? x.date : today(); if (x.period === 'days') while (!x.weekdays.split(',').includes(String(weekday(d)))) d = addDays(d, 1);
    const from = mins(x.time || '09:00'), to = Math.min(1439, from + 5), at = (m) => `${d.replace(/-/g, '')}T${two(Math.floor(m / 60))}${two(m % 60)}00`;
    out.push('BEGIN:VEVENT', `UID:life-ping-${x.id}@life`, `DTSTAMP:${stamp}`, `DTSTART:${at(from)}`, `DTEND:${at(to)}`, `SUMMARY:${esc(x.title)}`, ...(x.period === 'daily' ? ['RRULE:FREQ=DAILY'] : x.period === 'days' ? [`RRULE:FREQ=WEEKLY;BYDAY=${x.weekdays.split(',').map((k) => DAY[k]).join(',')}`] : []), 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(x.title)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
  }
  return `${[...out, 'END:VCALENDAR'].join('\r\n')}\r\n`;
}
export async function toPhone(list) {
  const file = new File([ics(list)], 'LIFE.ics', { type: 'text/calendar' });
  if (/iPhone|iPad|Android/i.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }).catch(() => {}); return; }
  const a = h('a', { href: URL.createObjectURL(file), download: file.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const row = (x, date) => {
  const now = new Date(), late = date === today() && !x.done && x.time && now.getHours() * 60 + now.getMinutes() >= mins(x.time);
  const toggle = () => (x.kind === 'weight' && !x.done ? weightForm(date) : act(() => api(`ping/${x.id}/${date}`, 'PUT', { done: !x.done })));
  return h('div.li', { class: `${x.done ? 'off' : ''} ${late ? 'late' : ''}` }, tick(x.done, x.title, toggle, { 'data-f': `r${x.id}` }), h('button.main', { type: 'button', onclick: () => (x.kind === 'weight' && !x.done ? weightForm(date) : pingForm(x)) }, h('span.t', x.title), h('span.s', [x.time, when(x)].filter(Boolean).join(', '))),
    ib('ellipsis', `Действия: ${x.title}`, () => menu(x.title, [{ ic: 'pencil', label: 'Изменить', run: () => pingForm(x) }, { ic: 'smartphone', label: 'В календарь телефона', run: () => toPhone([x]) }, { ic: 'trash-2', label: 'Удалить', danger: true, run: () => removeRow('pings', x.id, 'Напоминание удалено') }])));
};
export const pingSection = (list, date) => section('Напоминания', ib('plus', 'Новое напоминание', () => pingForm(null, date !== today() ? { period: 'once', date } : {})),
  list.length ? h('div', list.map((x) => row(x, date))) : h('div', h('p.empty', 'Взвеситься, выпить воды, позвонить: напомню в нужное время.'), h('div.chips', h('button.chip', { type: 'button', onclick: () => pingForm(null, { title: 'Взвеситься', time: '08:00', kind: 'weight' }) }, icon('scale'), 'Взвеситься'))));
// Все напоминания списком для настроек
export async function pingList() {
  const all = await t('pings').list();
  return h('div', all.map((x) => h('button.li.wide', { type: 'button', onclick: () => pingForm(x) }, icon(x.kind === 'weight' ? 'scale' : 'bell'), h('span.main', h('span.t', x.title), h('span.s', [x.time, when(x), x.off && 'выключено'].filter(Boolean).join(', '))))),
    h('div.row.wrap', { style: { margin: '10px 0' } }, btn('Напоминание', () => pingForm(), { ic: 'plus' }), all.some((x) => !x.off) && btn('Все в календарь телефона', () => toPhone(all.filter((x) => !x.off)), { ic: 'smartphone', kind: 'plain' })));
}
