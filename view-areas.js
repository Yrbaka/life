// Направления: список и страница одного направления.
import { S, h, icon, btn, ib, tick, section, near, short, dur, today, toast, menu, safeUrl, colorOf } from './ui.js';
import { api, t, act } from './api.js';
import { areaForm, activityForm, goalForm, projectForm, taskForm, materialForm, noteForm, metricForm, metricLogForm, habitForm, eventForm, calBtn } from './forms.js';
import { goalRow, projectRow } from './view-goals.js';
import { folderForm, folderCards } from './view-folder.js';

export async function areasView() {
  const shown = S.areas.filter((a) => !a.hidden), hidden = S.areas.filter((a) => a.hidden);
  const link = (a) => h('a.li', { href: `#/area/${a.id}` }, icon(a.icon, `var(--c-${a.color})`), h('span.main', h('span.t', a.name), h('span.s', a.goal_text || a.description)));
  return h('div', h('div.head', h('h1', 'Направления'), btn('Направление', () => areaForm(), { ic: 'plus', kind: 'primary' })), h('div.areas', shown.map(link)),
    hidden.length > 0 && section('Скрытые', null, h('div.areas', hidden.map(link))));
}

// График показателя: одна линия, подписан последний результат
function spark(m) {
  const pts = m.logs; if (pts.length < 2) return null;
  const W = 300, H = 70, vals = pts.map((p) => p.value), lo = Math.min(...vals), hi = Math.max(...vals), t0 = Date.parse(pts[0].date), t1 = Date.parse(pts.at(-1).date);
  const xy = pts.map((p, i) => [8 + (t1 > t0 ? (Date.parse(p.date) - t0) / (t1 - t0) : i / (pts.length - 1)) * (W - 16), H - 8 - (hi > lo ? (p.value - lo) / (hi - lo) : 0.5) * (H - 16)]);
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `${m.title}: от ${vals[0]} до ${vals.at(-1)}`); svg.style.width = 'min(100%, 420px)';
  const el = (n, a) => { const e = document.createElementNS(NS, n); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); svg.append(e); return e; };
  el('polyline', { points: xy.map((p) => p.join()).join(' '), fill: 'none', stroke: colorOf(m.area_id), 'stroke-width': 2, 'stroke-linejoin': 'round' });
  xy.forEach(([x, y], i) => { el('circle', { cx: x, cy: y, r: 4, fill: colorOf(m.area_id), stroke: 'var(--bg)', 'stroke-width': 2 }); const hit = el('circle', { cx: x, cy: y, r: 12, fill: 'transparent' }); const tt = document.createElementNS(NS, 'title'); tt.textContent = `${short(pts[i].date)}: ${pts[i].value} ${m.unit}`; hit.append(tt); });
  return svg;
}

export async function areaView([id]) {
  const [d, folders, files] = await Promise.all([api(`area/${id}`), t('folders').list(), t('files').list({ owner: 'folder' })]);
  const a = d.area, top = folders.filter((f) => f.area_id === a.id && !f.parent_id), add = (label, fn) => ib('plus', label, fn);
  const toPlan = (x) => act(async () => { const p = await t('plan_items').add({ title: x.title, activity_id: x.id, area_id: a.id, minutes: x.minutes, rest: x.rest, date: today() }); toast('Добавлено в план на сегодня', () => act(() => t('plan_items').del(p.id))); });
  const kinds = { book: 'book-open', video: 'video', link: 'link', notes: 'notebook-text' };
  const num = (v) => new Intl.NumberFormat('ru', { maximumFractionDigits: 2 }).format(v);
  return h('div',
    h('div.head', { style: { marginBottom: '10px' } }, ib('chevron-left', 'Все направления', () => { location.hash = '#/areas'; }), icon(a.icon, `var(--c-${a.color})`), h('h1', a.name), a.icon === 'dumbbell' && h('a.btn', { href: '#/gym' }, icon('trophy'), 'Силовые и питание'), btn('В календарь', () => eventForm(null, { area_id: a.id }), { ic: 'calendar-plus' }), btn('Изменить', () => areaForm(a), { ic: 'pencil', kind: 'plain' })),
    a.description && h('p.muted', a.description),
    a.goal_text && h('p.lead', { style: { marginTop: '14px' } }, a.goal_text),
    h('div', { style: { marginTop: '30px' } }, section('Папки', btn('Папка', () => folderForm(null, { area_id: a.id }), { ic: 'folder-plus' }), top.length ? folderCards(top, folders, files) : h('p.empty', 'Заведи папку для темы: внутри будут файлы, скриншоты, вложенные папки и твой прогресс.'))),
    h('div.halves',
      h('div',
        section('Занятия', add('Новое занятие', () => activityForm(null, a.id)), d.activities.length ? d.activities.map((x) => h('div.li', h('button.main', { type: 'button', onclick: () => activityForm(x) }, h('span.t', x.title), h('span.s', `Обычно ${dur(x.minutes)}`, x.rest ? h('span.resttext', ', отдых') : '')), calBtn(x), btn('В план', () => toPlan(x), { kind: 'plain', 'aria-label': `В план на сегодня: ${x.title}` }))) : h('p.empty', 'Добавь то, что здесь делаешь, и сможешь одним нажатием ставить это в план.')),
        section('Дела', add('Новое дело', () => taskForm(null, { area_id: a.id })), d.tasks.length ? d.tasks.slice(0, 30).map((x) => h('div.li', { class: x.done ? 'off' : '' }, tick(x.done, x.title, () => act(() => t('tasks').set(x.id, { done: x.done ? 0 : 1 })), { 'data-f': `t${x.id}` }), h('button.main', { type: 'button', onclick: () => taskForm(x) }, h('span.t', x.title), x.due_date && h('span.s', `Срок: ${near(x.due_date)}`)), !x.done && calBtn(x))) : h('p.empty', 'Разовых дел нет.')),
        section('Цели и проекты', add('Добавить', () => menu('Добавить', [{ ic: 'target', label: 'Цель', run: () => goalForm(null, { area_id: a.id }) }, { ic: 'layers', label: 'Проект', run: () => projectForm(null, { area_id: a.id }) }])), d.goals.length + d.projects.length ? [d.goals.map((g) => goalRow(g)), d.projects.map((p) => projectRow(p))] : h('p.empty', 'Цель описывает результат, проект описывает путь к нему.'))),
      h('div',
        section('Показатели', add('Новый показатель', () => metricForm(null, a.id)), d.metrics.length ? d.metrics.map((m) => h('div.goal', h('div.row', h('button.main.grow', { type: 'button', onclick: () => metricForm(m) }, h('span.t', m.title), h('span', { style: { display: 'block' } }, h('strong.lead.num', m.logs.length ? `${num(m.logs.at(-1).value)} ${m.unit}` : 'Нет записей'), m.target != null && h('span.muted.small', `  цель ${num(m.target)} ${m.unit}`))), btn('Записать', () => metricLogForm(m))), spark(m), m.logs.length > 0 && h('details.small', h('summary.muted', 'Все записи'), [...m.logs].reverse().map((l) => h('div.row', h('span.grow.num', `${short(l.date)}: ${num(l.value)} ${m.unit}`), ib('x', 'Удалить запись', () => act(() => t('metric_logs').del(l.id)))))))) : h('p.empty', 'Вес в жиме, рейтинг, баллы за пробный экзамен: всё, что хочется измерять.')),
        section('Материалы', add('Новый материал', () => materialForm(null, a.id)), d.materials.length ? d.materials.map((m) => h('div.li', icon(kinds[m.kind]), h('button.main', { type: 'button', onclick: () => materialForm(m) }, m.title), calBtn(m), safeUrl(m.url) && h('a.ib', { href: safeUrl(m.url), target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Открыть: ${m.title}` }, icon('external-link')))) : h('p.empty', 'Учебники, видео, ссылки и конспекты.')),
        section('Заметки', add('Новая заметка', () => noteForm(null, a.id)), d.notes.length ? d.notes.map((n) => h('button.note', { type: 'button', onclick: () => noteForm(n) }, n.text)) : h('p.empty', 'Заметок нет.')),
        section('Привычки', add('Новая привычка', () => habitForm(null, { area_id: a.id })), d.habits.filter((x) => !x.archived).length ? d.habits.filter((x) => !x.archived).map((x) => h('div.li', h('button.main', { type: 'button', onclick: () => habitForm(x) }, x.title), calBtn(x))) : h('p.empty', 'Регулярных действий нет.')),
        section('Что уже было', null, d.history.length ? d.history.map((x) => h('div.li', h('span.main', h('span.t', x.title), h('span.s', near(x.date))), x.minutes > 0 && h('span.muted.num', dur(x.minutes)))) : h('p.empty', 'Здесь появятся выполненные занятия.')))));
}
