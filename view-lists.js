// Входящие, дела и покупки.
import { S, h, icon, btn, ib, tick, seg, section, menu, areaIcon, areaOf, near, monthName, today, toast, money, safeUrl, brief } from './ui.js';
import { t, act, removeRow } from './api.js';
import { taskForm, purchaseForm, quickAdd, calendarAdd, calBtn } from './forms.js';
import { filesOf, strip, thumb, view } from './media.js';

const planIt = (x) => act(async () => { await t('plan_items').add({ title: brief(x.title, 200), task_id: x.id, area_id: x.area_id, goal_id: x.goal_id, minutes: 30, date: today() }); await t('tasks').set(x.id, { inbox: 0 }); toast('Добавлено в план на сегодня'); });
const sortOut = (x, files) => menu(brief(x.title, 60), [
  { ic: 'sun', label: 'В план на сегодня', run: () => planIt(x) },
  { ic: 'calendar-plus', label: 'В календарь', run: () => calendarAdd(x) },
  { ic: 'layers', label: 'В направление', run: () => menu('Куда отнести?', S.areas.filter((a) => !a.hidden).map((a) => ({ ic: a.icon, label: a.name, run: () => act(async () => { await t('tasks').set(x.id, { area_id: a.id, inbox: 0 }); toast(`Теперь в направлении «${a.name}»`); }) }))) },
  { ic: 'shopping-bag', label: 'Сделать покупкой', run: () => act(async () => { const p = await t('purchases').add({ title: brief(x.title, 200), note: [brief(x.title, 200) === x.title ? '' : x.title, x.note].filter(Boolean).join('\n\n') }); for (const f of files) await t('files').set(f.id, { owner: 'purchases', owner_id: p.id }); await t('tasks').del(x.id); toast('Перенесено в покупки'); }) },
  { ic: 'feather', label: 'Сделать мыслью', run: () => act(async () => { const r = await t('thoughts').add({ text: [x.title, x.note].filter(Boolean).join('\n\n'), date: x.created || today(), area_id: x.area_id }); for (const f of files) await t('files').set(f.id, { owner: 'thoughts', owner_id: r.id }); await t('tasks').del(x.id); toast('Перенесено в мысли'); }) },
  { ic: 'list-checks', label: 'Просто дело', run: () => act(() => t('tasks').set(x.id, { inbox: 0 })) },
  { ic: 'pencil', label: 'Изменить', run: () => taskForm(x) },
  { ic: 'trash-2', label: 'Удалить', danger: true, run: () => removeRow('tasks', x.id) },
]);

const taskRow = (x, files, action) => h('div.li', { class: x.done ? 'off' : '' }, tick(x.done, x.title, () => act(() => t('tasks').set(x.id, { done: x.done ? 0 : 1 })), { 'data-f': `t${x.id}` }), x.area_id && areaIcon(x.area_id),
  h('div.main', h('button.main.wide', { type: 'button', onclick: () => taskForm(x) }, h('span.t.lines', x.title), (x.due_date || x.area_id || x.note) && h('span.s', [areaOf(x.area_id)?.name, x.due_date && `срок ${near(x.due_date)}`, x.note.slice(0, 80)].filter(Boolean).join(', '))), strip(files)), action);

// ---------- покупки ----------
const NEXT = { planned: ['ordered', 'Заказал'], ordered: ['received', 'Получил'] };
let cat = '', order = 'prio';
const ORDERS = { prio: ['Сначала важные', (a, b) => a.priority - b.priority || b.id - a.id], cheap: ['Сначала дешёвые', (a, b) => (a.price ?? 1e12) - (b.price ?? 1e12)], dear: ['Сначала дорогие', (a, b) => (b.price ?? -1) - (a.price ?? -1)], fresh: ['Сначала новые', (a, b) => b.id - a.id] };
const sum = (list) => list.reduce((s, p) => s + (p.price || 0), 0);
function card(p, files) {
  const set = (status) => act(async () => { await t('purchases').set(p.id, { status }); toast({ ordered: 'Заказано', received: 'Куплено', planned: 'Вернул в планы' }[status], () => act(() => t('purchases').set(p.id, { status: p.status }))); });
  return h('div.buy', files.length > 0 && h('button.cover', { type: 'button', 'aria-label': `Фото: ${p.title}`, onclick: () => view(files, 0) }, thumb(files[0]), files.length > 1 && h('span.more', `+${files.length - 1}`)),
    h('button.main.wide', { type: 'button', onclick: () => purchaseForm(p) }, h('span.t', p.title), h('span.s', [p.category, { 1: 'важно', 3: 'когда-нибудь' }[p.priority]].filter(Boolean).join(', ')), p.note && h('span.s', p.note.slice(0, 120))),
    h('div.row', h('strong.num.grow', { class: p.price == null ? 'muted' : '' }, p.price == null ? 'Без цены' : money(p.price)), safeUrl(p.url) && h('a.ib', { href: safeUrl(p.url), target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Открыть товар: ${p.title}`, title: 'Открыть товар' }, icon('external-link')),
      p.status === 'planned' && ib('check', `Уже купил: ${p.title}`, () => set('received')), btn(NEXT[p.status][1], () => set(NEXT[p.status][0]), { 'data-f': `b${p.id}` })));
}
async function buyView() {
  const [all, files] = await Promise.all([t('purchases').list(), filesOf('purchases')]), cats = [...new Set(all.map((p) => p.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
  if (!cats.includes(cat)) cat = '';
  if (!all.length) return h('p.empty', 'Записывай, что нужно купить: с фото, ценой и ссылкой, чтобы не искать заново.');
  const list = all.filter((p) => !cat || p.category === cat).sort(ORDERS[order][1]), plan = list.filter((p) => p.status === 'planned'), way = list.filter((p) => p.status === 'ordered'), got = list.filter((p) => p.status === 'received').sort((a, b) => ((a.bought || '') > (b.bought || '') ? -1 : (a.bought || '') < (b.bought || '') ? 1 : b.id - a.id)), month = today().slice(0, 7), now = got.filter((p) => p.bought?.startsWith(month));
  const tile = (list, label) => h('div', h('b.num', money(sum(list))), h('span.muted', `${label}, ${list.length} шт.`)), of = (p) => files[p.id] || [], group = (name, list) => list.length > 0 && section(name, h('span.muted.num', money(sum(list))), h('div.buys', list.map((p) => card(p, of(p)))));
  const months = [...new Set(got.map((p) => p.bought?.slice(0, 7) || ''))];
  return h('div', h('div.tiles', tile(plan, 'хочу купить'), way.length > 0 && tile(way, 'в пути'), tile(now, 'куплено в этом месяце')),
    h('div.row.wrap', { style: { marginBottom: '24px' } }, cats.length > 0 && h('div.chips.grow', ['', ...cats].map((c) => h('button.chip', { type: 'button', 'aria-pressed': String(cat === c), 'data-f': `c${c}`, onclick: () => { cat = c; S.refresh(); } }, c || 'Все'))), h('select', { 'aria-label': 'Порядок', 'data-f': 'order', style: { width: 'auto' }, onchange: (e) => { order = e.target.value; S.refresh(); } }, Object.entries(ORDERS).map(([k, [l]]) => h('option', { value: k, selected: k === order }, l)))),
    group('Хочу купить', plan), group('В пути', way), !plan.length && !way.length && h('p.empty', 'Всё куплено.'),
    got.length > 0 && section('Куплено', null, months.map((m, i) => { const own = got.filter((p) => (p.bought?.slice(0, 7) || '') === m); return h('details', { open: i === 0, style: { marginBottom: '14px' } }, h('summary', h('span', m ? monthName(`${m}-01`) : 'Раньше'), h('span.muted.num', `  ${money(sum(own))}`)), own.map((p) => h('div.li', of(p).length > 0 && strip(of(p), 1), h('button.main', { type: 'button', onclick: () => purchaseForm(p) }, h('span.t', p.title), h('span.s', [p.category, p.bought && near(p.bought)].filter(Boolean).join(', '))), p.price != null && h('span.num', money(p.price))))); })));
}

export async function listsView([tab = 'inbox']) {
  const tabs = seg([{ value: 'inbox', label: 'Входящие' }, { value: 'tasks', label: 'Дела' }, { value: 'buy', label: 'Покупки' }], tab, (v) => { location.hash = `#/lists/${v}`; });
  let body, add;
  if (tab === 'buy') {
    add = btn('Покупка', () => purchaseForm(), { ic: 'plus', kind: 'primary' });
    body = await buyView();
  } else {
    const inbox = tab === 'inbox', [all, files] = await Promise.all([t('tasks').list({ inbox: inbox ? 1 : 0 }), filesOf('tasks')]), open = all.filter((x) => !x.done), done = all.filter((x) => x.done), of = (x) => files[x.id] || [];
    add = inbox ? btn('Идея', () => quickAdd('idea'), { ic: 'plus', kind: 'primary' }) : btn('Дело', () => taskForm(), { ic: 'plus', kind: 'primary' });
    body = [open.length ? h('div', open.map((x) => taskRow(x, of(x), inbox ? btn('Разобрать', () => sortOut(x, of(x)), { kind: 'plain' }) : [calBtn(x), ib('sun', `В план на сегодня: ${x.title}`, () => planIt(x))]))) : h('p.empty', inbox ? 'Записывай сюда всё, что пришло в голову. Дата не нужна, а фото можно приложить.' : 'Дел нет.'),
      done.length > 0 && h('details', { style: { marginTop: '26px' } }, h('summary.muted', `Сделано: ${done.length}`), done.slice(0, 50).map((x) => taskRow(x, of(x))))];
  }
  return h('div', h('div.head', h('h1', { inbox: 'Входящие', tasks: 'Дела', buy: 'Покупки' }[tab] || 'Входящие'), tabs, add), body);
}
