// Цели (желаемый результат) и проекты (последовательность шагов).
import { S, h, btn, icon, tick, section, bar, areaOf, areaIcon, short, seg, plural } from '../ui.js';
import { t, act, removeRow } from '../api.js';
import { ladder, isRanked } from '../ranks.js';
import { goalForm, projectForm, taskForm, calBtn } from '../forms.js';

const open = new Set(); // какие карточки раскрыты
const STATUS = { paused: 'приостановлено', done: 'завершено' };

function steps(field, id, rows, label) {
  const input = h('input', { placeholder: label, 'aria-label': label, maxlength: 300, 'data-f': `${field}${id}-new` });
  return h('div.steps', rows.map((s) => h('div.li', { class: s.done ? 'off' : '' }, tick(s.done, s.title, () => act(() => t('steps').set(s.id, { done: s.done ? 0 : 1 })), { 'data-f': `s${s.id}` }), h('span.main', h('span.t', s.title)), h('button.ib', { type: 'button', 'aria-label': `Удалить: ${s.title}`, onclick: () => removeRow('steps', s.id) }, icon('x')))),
    h('form.inline', { onsubmit: (e) => { e.preventDefault(); if (input.value.trim()) act(() => t('steps').add({ [field]: id, title: input.value })); } }, input, h('button.btn', 'Добавить')));
}
function card(key, head, body) {
  const box = h('div', { hidden: !open.has(key) });
  const show = async () => box.replaceChildren(await body());
  const b = h('button.btn.plain', { type: 'button', 'aria-expanded': String(open.has(key)), 'data-f': `${key}-open`, style: { paddingInline: 0, background: 'none' }, onclick: async () => { open.has(key) ? open.delete(key) : open.add(key); box.hidden = !open.has(key); b.setAttribute('aria-expanded', String(!box.hidden)); b.lastChild.textContent = box.hidden ? 'Подробнее' : 'Свернуть'; if (!box.hidden) await show(); } }, h('span', open.has(key) ? 'Свернуть' : 'Подробнее'));
  if (open.has(key)) show();
  return h('div.goal', head, b, box);
}

export function goalRow(g) {
  return card(`g${g.id}`, [h('div.row', areaIcon(g.area_id), h('button.main.grow', { type: 'button', onclick: () => goalForm(g) }, h('h3', g.title)), !isRanked(g) && h('span.num', `${g.progress}%`), calBtn(g)), isRanked(g) ? ladder(g) : bar(g.progress),
    h('p.muted.small', [areaOf(g.area_id)?.name, g.due_date && `желаемый срок ${short(g.due_date)}`, STATUS[g.status]].filter(Boolean).join(', '))], async () => {
    const [ss, tasks, projects] = await Promise.all([t('steps').list({ goal_id: g.id }), t('tasks').list({ goal_id: g.id }), t('projects').list({ goal_id: g.id })]);
    return h('div', g.description && h('p', { style: { whiteSpace: 'pre-wrap', marginBottom: '12px' } }, g.description), h('h3', 'Этапы'), steps('goal_id', g.id, ss, 'Новый этап'),
      projects.length > 0 && h('p', { style: { marginTop: '14px' } }, `Проекты: ${projects.map((p) => p.title).join(', ')}`),
      h('h3', { style: { marginTop: '16px' } }, 'Связанные дела'), tasks.map((x) => h('div.li', { class: x.done ? 'off' : '' }, tick(x.done, x.title, () => act(() => t('tasks').set(x.id, { done: x.done ? 0 : 1 })), { 'data-f': `gt${x.id}` }), h('button.main', { type: 'button', onclick: () => taskForm(x) }, h('span.t', x.title)))),
      btn('Дело к этой цели', () => taskForm(null, { goal_id: g.id, area_id: g.area_id }), { ic: 'plus', kind: 'plain' }));
  });
}
export function projectRow(p) {
  return card(`p${p.id}`, [h('div.row', areaIcon(p.area_id), h('button.main.grow', { type: 'button', onclick: () => projectForm(p) }, h('h3', p.title)), calBtn(p)), h('p.muted.small', ['Проект', areaOf(p.area_id)?.name, STATUS[p.status]].filter(Boolean).join(', '))], async () => {
    const ss = await t('steps').list({ project_id: p.id });
    return h('div', p.description && h('p', { style: { whiteSpace: 'pre-wrap' } }, p.description), ss.length > 0 && h('p.muted.small', `Сделано ${ss.filter((s) => s.done).length} из ${plural(ss.length, 'шага', 'шагов', 'шагов')}`), steps('project_id', p.id, ss, 'Новый шаг'));
  });
}

let status = 'active';
export async function goalsView() {
  const [goals, projects] = await Promise.all([t('goals').list({ status }), t('projects').list({ status })]);
  return h('div', h('div.head', h('h1', 'Цели и проекты'), seg([{ value: 'active', label: 'Активные' }, { value: 'paused', label: 'На паузе' }, { value: 'done', label: 'Завершённые' }], status, (v) => { status = v; S.refresh(); })),
    h('div.halves', section('Цели', btn('Цель', () => goalForm(), { ic: 'plus' }), goals.length ? goals.map(goalRow) : h('p.empty', status === 'active' ? 'Цель описывает результат, например «Пожать 100 кг». Сама она ничего в план не добавит.' : 'Здесь пусто.')),
      section('Проекты', btn('Проект', () => projectForm(), { ic: 'plus' }), projects.length ? projects.map(projectRow) : h('p.empty', status === 'active' ? 'Проект состоит из шагов к результату, например программа тренировок на три месяца.' : 'Здесь пусто.'))));
}
