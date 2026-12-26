// Входящие, дела и покупки.
import { S, h, icon, btn, ib, tick, seg, section, menu, areaIcon, areaOf, near, today, toast, money, safeUrl } from '../ui.js';
import { t, act, removeRow } from '../api.js';
import { taskForm, purchaseForm, quickAdd, calendarAdd, calBtn } from '../forms.js';

const planIt = (x) => act(async () => { await t('plan_items').add({ title: x.title, task_id: x.id, area_id: x.area_id, goal_id: x.goal_id, minutes: 30, date: today() }); await t('tasks').set(x.id, { inbox: 0 }); toast('Добавлено в план на сегодня'); });
const sortOut = (x) => menu(x.title, [
  { ic: 'sun', label: 'В план на сегодня', run: () => planIt(x) },
  { ic: 'calendar-plus', label: 'В календарь', run: () => calendarAdd(x) },
  { ic: 'layers', label: 'В направление', run: () => menu('Куда отнести?', S.areas.filter((a) => !a.hidden).map((a) => ({ ic: a.icon, label: a.name, run: () => act(async () => { await t('tasks').set(x.id, { area_id: a.id, inbox: 0 }); toast(`Теперь в направлении «${a.name}»`); }) }))) },
  { ic: 'shopping-bag', label: 'Сделать покупкой', run: () => act(async () => { await t('purchases').add({ title: x.title, note: x.note }); await t('tasks').del(x.id); toast('Перенесено в покупки'); }) },
  { ic: 'list-checks', label: 'Просто дело', run: () => act(() => t('tasks').set(x.id, { inbox: 0 })) },
  { ic: 'pencil', label: 'Изменить', run: () => taskForm(x) },
  { ic: 'trash-2', label: 'Удалить', danger: true, run: () => removeRow('tasks', x.id) },
]);

const taskRow = (x, action) => h('div.li', { class: x.done ? 'off' : '' }, tick(x.done, x.title, () => act(() => t('tasks').set(x.id, { done: x.done ? 0 : 1 })), { 'data-f': `t${x.id}` }), x.area_id && areaIcon(x.area_id),
  h('button.main', { type: 'button', onclick: () => taskForm(x) }, h('span.t', x.title), (x.due_date || x.area_id || x.note) && h('span.s', [areaOf(x.area_id)?.name, x.due_date && `срок ${near(x.due_date)}`, x.note.slice(0, 80)].filter(Boolean).join(', '))), action);

const NEXT = { planned: ['ordered', 'Заказано'], ordered: ['received', 'Получено'] };
const buyRow = (p) => h('div.li', { class: p.status === 'received' ? 'off' : '' }, h('button.main', { type: 'button', onclick: () => purchaseForm(p) }, h('span.t', p.title), h('span.s', [p.category, { 1: 'высокий приоритет', 3: 'когда-нибудь' }[p.priority], p.note.slice(0, 80)].filter(Boolean).join(', '))),
  p.price != null && h('span.num', money(p.price)), safeUrl(p.url) && h('a.ib', { href: safeUrl(p.url), target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Открыть товар: ${p.title}` }, icon('external-link')),
  NEXT[p.status] && btn(NEXT[p.status][1], () => act(() => t('purchases').set(p.id, { status: NEXT[p.status][0] })), { kind: 'plain' }));

export async function listsView([tab = 'inbox']) {
  const tabs = seg([{ value: 'inbox', label: 'Входящие' }, { value: 'tasks', label: 'Дела' }, { value: 'buy', label: 'Покупки' }], tab, (v) => { location.hash = `#/lists/${v}`; });
  let body, add;
  if (tab === 'buy') {
    const all = await t('purchases').list(), groups = [['planned', 'Запланировано'], ['ordered', 'Заказано'], ['received', 'Получено']];
    add = btn('Покупка', () => purchaseForm(), { ic: 'plus', kind: 'primary' });
    body = all.length ? groups.map(([s, name]) => { const list = all.filter((p) => p.status === s), sum = list.reduce((a, p) => a + (p.price || 0), 0); return list.length > 0 && section(name, sum > 0 && h('span.muted.num', money(sum)), list.map(buyRow)); }) : h('p.empty', 'Записывай, что нужно купить, с ценой и ссылкой, чтобы не искать заново.');
  } else {
    const inbox = tab === 'inbox', all = await t('tasks').list({ inbox: inbox ? 1 : 0 }), open = all.filter((x) => !x.done), done = all.filter((x) => x.done);
    add = inbox ? btn('Идея', () => quickAdd('idea'), { ic: 'plus', kind: 'primary' }) : btn('Дело', () => taskForm(), { ic: 'plus', kind: 'primary' });
    body = [open.length ? h('div', open.map((x) => taskRow(x, inbox ? btn('Разобрать', () => sortOut(x), { kind: 'plain' }) : [calBtn(x), ib('sun', `В план на сегодня: ${x.title}`, () => planIt(x))]))) : h('p.empty', inbox ? 'Записывай сюда всё, что пришло в голову. Дата не нужна.' : 'Дел нет.'),
      done.length > 0 && h('details', { style: { marginTop: '26px' } }, h('summary.muted', `Сделано: ${done.length}`), done.slice(0, 50).map((x) => taskRow(x)))];
  }
  return h('div', h('div.head', h('h1', 'Входящие и покупки'), tabs, add), h('div', { style: { maxWidth: '760px' } }, body));
}
