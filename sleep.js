// Сон: окно записи, строка на экране дня, раздел «Истории».
import { S, h, icon, form, section, toast, today, addDays, addMonths, toDate, fmt, short, near, dur, mins, plural, WD, weekday } from './ui.js';
import { api, act } from './api.js';

const one = (n) => new Intl.NumberFormat('ru', { maximumFractionDigits: 1 }).format(n);
const slept = (bed, wake) => (mins(wake) - mins(bed) + 1440) % 1440;

export function sleepForm(date, row, last) {
  const quality = { name: 'quality', label: 'Как спалось, от 1 до 10 (необязательно)', type: 'custom', make: (value) => {
    let v = value || null;
    const el = h('div.scale', { role: 'group', 'aria-label': 'Как спалось' }, Array.from({ length: 10 }, (_, i) => h('button', { type: 'button', 'aria-pressed': String(v === i + 1), onclick: () => { v = v === i + 1 ? null : i + 1; [...el.children].forEach((b, k) => b.setAttribute('aria-pressed', String(v === k + 1))); } }, i + 1)));
    return { el, get: () => v };
  } };
  const total = { name: 'total', type: 'custom', spread: true, make: () => {
    const el = h('p.lead.num');
    return { el, get: () => ({}), sync: (v) => { el.textContent = v.bed && v.wake && v.bed !== v.wake ? dur(slept(v.bed, v.wake)) : 'Укажи время'; } };
  } };
  form({ title: date === today() ? 'Сон этой ночью' : `Сон, утро ${short(date)}`, value: row || { bed: '23:30', wake: '07:30', ...last }, fields: [
    { name: 'bed', label: 'Уснул', type: 'time', half: true }, { name: 'wake', label: 'Проснулся', type: 'time', half: true }, total, quality,
    { name: 'note', label: 'Заметка', type: 'textarea', placeholder: 'Поздно лёг, кофе, снился сон' },
  ], save: async (v) => { await api(`sleep/${date}`, 'PUT', v); await S.refresh(); },
  remove: row && (() => act(async () => { const old = await api(`sleep/${date}`, 'DELETE'); toast('Запись о сне удалена', () => act(() => api(`sleep/${date}`, 'PUT', old))); })) });
}

export function sleepLine(date, row, last) {
  if (date > today()) return null;
  return h('button.chip.sleep', { type: 'button', 'data-f': 'sleep', onclick: () => sleepForm(date, row, last) }, icon('moon', 'var(--c-violet)'),
    row ? h('span', 'Сон ', h('strong.num', dur(row.minutes)), row.quality && h('span.muted', `, ${row.quality} из 10`)) : date === today() ? 'Сколько спал сегодня?' : 'Записать сон');
}

const PARTS = [['length', 'Длительность'], ['rhythm', 'Режим'], ['feel', 'Ощущения']];

// mode: week | month | year. В году столбик равен месяцу, иначе одной ночи.
export async function sleepSection(mode, from, to, hover, openMonth) {
  const x = await api(`sleep?from=${from}&to=${to}`), by = Object.fromEntries(x.nights.map((n) => [n.date, n]));
  let cols;
  if (mode === 'year') {
    cols = Array.from({ length: 12 }, (_, i) => {
      const start = addMonths(from, i), m = x.months[start.slice(0, 7)], name = fmt(start, { month: 'long' });
      return { value: m?.average || 0, label: fmt(start, { month: 'short' }).slice(0, 3), sub: m?.score && one(m.score), tip: m ? `${name}: в среднем ${dur(m.average)}, ${plural(m.count, 'ночь', 'ночи', 'ночей')}${m.score ? `, оценка ${one(m.score)} из 10` : ''}` : `${name}: нет записей`, run: () => openMonth(start) };
    });
  } else {
    cols = [];
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const day = d, n = by[d], k = toDate(d).getDate();
      cols.push({ value: n?.minutes || 0, label: mode === 'week' ? WD[weekday(d)] : k === 1 || k % 5 === 0 ? k : '', sub: mode === 'week' && n?.quality, off: d > today(), tip: n ? `${short(d)}: ${dur(n.minutes)}, ${n.bed} – ${n.wake}${n.quality ? `, ${n.quality} из 10` : ''}` : d > today() ? short(d) : `${short(d)}: записать сон`, run: () => sleepForm(day, n, x.nights.findLast((q) => q.date < day)) });
    }
  }
  const peak = Math.max(x.goal * 1.15, ...cols.map((c) => c.value), 1);
  const chart = h('div.sleepchart', { class: `by-${mode}`, style: { '--n': cols.length, '--goal': x.goal / peak } }, cols.map((c) => h('button', { type: 'button', disabled: c.off, 'aria-label': c.tip, ...hover(c.tip), onclick: c.run },
    h('span.plot', c.value > 0 && h('i', { class: c.value >= x.goal ? 'full' : '', style: { height: `${c.value / peak * 100}%` } }, mode !== 'month' && h('span.num', one(c.value / 60)))), h('small', c.label), mode !== 'month' && h('small.q.num', c.sub || ''))));
  const score = x.score ? h('div.score', h('div', h('b.num', one(x.score)), h('span.muted', ' из 10')), h('p.muted.small', { week: 'оценка сна за неделю', month: 'оценка сна за месяц', year: 'оценка сна за год' }[mode]),
    PARTS.filter(([k]) => x.parts[k]).map(([k, label]) => h('div.part', h('span', label), h('span.bar', h('i', { style: { width: `${x.parts[k] * 10}%` } })), h('span.num', one(x.parts[k])))))
    : h('div.score', h('p.muted', x.count ? 'Оценка от 1 до 10 появится, когда наберётся три ночи.' : `Записей пока нет. ${mode === 'year' ? 'Отмечай сон на экране «Сегодня».' : 'Нажми на день, чтобы записать сон.'}`));
  return section('Сон', x.count > 0 && h('span.muted.num', `в среднем ${dur(x.average)}, ${plural(x.count, 'ночь', 'ночи', 'ночей')}`), h('div.sleepbox', score, h('div', chart, h('p.muted.small', `Пунктир: твоя норма, ${dur(x.goal)}. Часы на столбиках${mode === 'month' ? ' видны при наведении' : ''}.${mode === 'week' ? ' Внизу твоя оценка ночи.' : mode === 'year' ? ' Внизу оценка месяца.' : ''}`))),
    x.score && h('details.small', h('summary.muted', 'Как считается оценка'), h('p.muted', { style: { marginTop: '6px' } }, 'Это среднее из трёх частей. Длительность: 10, если спал не меньше нормы, и минус 2 за каждый недостающий час. Режим: 10, если засыпаешь примерно в одно время, и минус 1 за каждые 15 минут разброса. Ощущения: среднее твоих оценок. Норма меняется в настройках.')));
}
