// Цели: карточки с картинкой, путь из этапов, стена побед. Проекты: последовательность шагов.
import { S, h, btn, ib, icon, tick, section, bar, areaOf, areaIcon, colorOf, short, near, menu, toast, today, plural, brief } from './ui.js';
import { t, act, removeRow } from './api.js';
import { ladder, isRanked, isNum, numLine } from './ranks.js';
import { goalForm, projectForm, taskForm, calBtn } from './forms.js';
import { filesOf, pick, upload, thumb } from './media.js';
import { cheer, lateCheer, quick, goalPath, goalNews } from './praise.js';

const open = new Set(); // какие проекты раскрыты
const STATUS = { paused: 'приостановлено', done: 'завершено' };
const byId = (a, b) => a.id - b.id;

// ---------- обложка ----------
const NS = 'http://www.w3.org/2000/svg';
const TRAIL = [[60, 178], [128, 160], [176, 136], [150, 112], [212, 92], [262, 70], [300, 40]]; // тропа к вершине
function mountain(share, color, wide = false) {
  const svg = document.createElementNS(NS, 'svg'), put = (n, a) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); svg.append(e); return e; };
  svg.setAttribute('viewBox', wide ? '-400 0 800 200' : '0 0 400 200'); svg.setAttribute('preserveAspectRatio', 'xMidYMin slice'); svg.setAttribute('aria-hidden', 'true'); svg.style.setProperty('--c', color);
  put('rect', { x: -400, width: 800, height: 200, class: 'm-sky' }); put('circle', { cx: 78, cy: 52, r: 20, class: 'm-sun' });
  put('path', { d: 'M-400 200 V120 L-310 78 L-220 132 L-120 92 L-40 146 L0 150 L70 96 L130 138 L196 70 L250 120 L400 60 V200 H0Z', class: 'm-far' }); put('path', { d: 'M0 200 L60 172 L150 128 L300 40 L400 142 V200Z', class: 'm-near' }); put('path', { d: 'M300 40 L268 59 L288 64 L302 57 L316 66 L324 64Z', class: 'm-snow' });
  const all = TRAIL.map((p) => p.join(' ')).join(' L'); put('path', { d: `M${all}`, class: 'm-trail' });
  // Точка на тропе: столько, сколько пройдено
  const len = TRAIL.slice(1).map((p, i) => Math.hypot(p[0] - TRAIL[i][0], p[1] - TRAIL[i][1])), whole = len.reduce((a, b) => a + b, 0); let left = whole * Math.max(0, Math.min(1, share)), i = 0;
  while (i < len.length - 1 && left > len[i]) left -= len[i++];
  const k = left / len[i], at = [0, 1].map((n) => TRAIL[i][n] + (TRAIL[i + 1][n] - TRAIL[i][n]) * k);
  put('path', { d: `M${[...TRAIL.slice(0, i + 1), at].map((p) => p.join(' ')).join(' L')}`, class: 'm-done' });
  put('path', { d: 'M300 40 V14 L322 21 L300 28', class: 'm-flag' }); put('circle', { cx: at[0], cy: at[1], r: 7, class: 'm-me' });
  return svg;
}
const cover = (g, pic, wide) => h('span.gcover', pic ? thumb(pic) : mountain(g.status === 'done' ? 1 : g.progress / 100, colorOf(g.area_id), wide));
const newest = (list) => (list || []).toSorted(byId).at(-1);
const daysTo = (d) => Math.round((Date.parse(d) - Date.parse(today())) / 864e5);
const due = (g) => { if (!g.due_date || g.status === 'done') return ''; const n = daysTo(g.due_date); return n > 60 ? `до ${short(g.due_date)}` : n > 1 ? `осталось ${plural(n, 'день', 'дня', 'дней')}` : n === 1 ? 'срок завтра' : n === 0 ? 'срок сегодня' : 'срок прошёл, его можно сдвинуть'; };

// Карточка цели. next: ближайший этап, pic: картинка
export function goalCard(g, steps = [], pic = null, news = null) {
  const own = steps.filter((s) => s.goal_id === g.id).sort(byId), next = own.find((s) => !s.done);
  return h('a.gcard', { href: `#/goal/${g.id}`, 'data-f': `goal${g.id}`, class: g.status, style: { '--c': colorOf(g.area_id) } }, cover(g, pic), h('span.gbody', h('b.gname', g.title), g.why && h('span.gwhy', brief(g.why, 110)),
    g.status === 'done' ? h('span.gwon', icon('trophy'), g.finished ? `Достигнуто ${near(g.finished)}` : 'Достигнуто') : [isRanked(g) || isNum(g) ? h('span.gladder', isNum(g) ? numLine(g) : ladder(g)) : h('span.gline', bar(g.progress), h('span.num', own.length && g.scale === 'steps' ? `${own.filter((s) => s.done).length} из ${own.length}` : `${g.progress}%`)),
      news, next && h('span.gnext', h('small.muted', 'Следующий шаг'), brief(next.title, 80)), h('small.muted', [areaOf(g.area_id)?.name, due(g), STATUS[g.status]].filter(Boolean).join(', '))]));
}
export async function goalCards(goals) { const [steps, files] = await Promise.all([t('steps').list(), filesOf('goals')]); const news = await Promise.all(goals.map((g) => (g.status === 'active' ? goalNews(g) : null))); return h('div.gcards', goals.map((g, i) => goalCard(g, steps, newest(files[g.id]), news[i]))); }

const toDay = (g, s) => act(async () => { const p = await t('plan_items').add({ title: brief(s.title, 200), goal_id: g.id, area_id: g.area_id, minutes: 30, date: today() }); toast('Шаг добавлен в план на сегодня', () => act(() => t('plan_items').del(p.id))); });
const win = (g) => act(async () => { await t('goals').set(g.id, { status: 'done', finished: today() }); cheer(); toast('Цель достигнута! Она теперь на стене побед', () => act(() => t('goals').set(g.id, { status: g.status, finished: null }))); });

export async function goalView([id]) {
  const g = (await t('goals').list()).find((x) => x.id === Number(id));
  if (!g) return h('div', h('h1', 'Этой цели больше нет'), h('p', { style: { marginTop: '14px' } }, h('a.btn', { href: '#/goals' }, 'Все цели')));
  const [raw, tasks, projects, files] = await Promise.all([t('steps').list({ goal_id: g.id }), t('tasks').list({ goal_id: g.id }), t('projects').list({ goal_id: g.id }), t('files').list({ owner: 'goals', owner_id: g.id })]), steps = raw.sort(byId), pic = newest(files), next = steps.find((s) => !s.done), ready = g.status === 'active' && ((!isRanked(g) && !isNum(g) && steps.length > 0 && !next) || g.progress >= 100);
  const path = await goalPath(g); setTimeout(() => lateCheer([g]), 400);
  const input = h('input', { placeholder: steps.length ? 'Ещё один этап' : 'Первый этап, самый маленький', 'aria-label': 'Новый этап', maxlength: 300, 'data-f': 'newstep' });
  const image = async () => { const [f] = await pick({ accept: 'image/*', many: false }); if (!f) return; const made = await upload('goals', g.id, [f]); if (made) for (const x of files) await t('files').del(x.id); };
  const stage = (s) => h('li', { class: s.done ? 'done' : s === next ? 'next' : '' }, tick(s.done, s.title, () => act(async () => { await t('steps').set(s.id, { done: s.done ? 0 : 1 }); if (!s.done) { const n = steps.filter((x) => x.done).length + 1; if (n === steps.length) cheer(); toast(n === steps.length ? 'Все этапы пройдены!' : `Этап пройден! ${n} из ${steps.length}`); } }), { 'data-f': `s${s.id}` }), h('span.grow', s === next && h('small', 'Следующий шаг'), h('span.t', s.title)), s === next && g.status === 'active' && btn('В план на сегодня', () => toDay(g, s), { ic: 'sun' }), ib('x', `Удалить этап: ${s.title}`, () => removeRow('steps', s.id, 'Этап удалён')));
  return h('div.goalpage', { style: { '--c': colorOf(g.area_id) } }, h('div.ghero', cover(g, pic, !matchMedia('(max-width: 760px)').matches), h('div.gtop', btn('Цели', () => { location.hash = '#/goals'; }, { ic: 'chevron-left' }), btn(pic ? 'Другая картинка' : 'Своя картинка', image, { ic: 'image' }), pic && ib('x', 'Убрать картинку', () => act(async () => { for (const x of files) await t('files').del(x.id); }))),
    h('div.gtitle', h('h1', g.title), h('p', [areaOf(g.area_id)?.name, due(g), STATUS[g.status]].filter(Boolean).join(', ')))),
  h('button.gwhybig', { type: 'button', onclick: () => goalForm(g) }, g.why ? [h('small', 'Зачем мне это'), h('span', g.why)] : [h('small', 'Зачем мне это'), h('span.muted', 'Напиши одной строчкой. Поможет, когда станет лень.')]),
  isRanked(g) ? h('div.gmeter', ladder(g)) : isNum(g) ? h('div.gmeter', numLine(g)) : h('div.gmeter.row', bar(g.progress), h('b.num', `${g.progress}%`)), quick(g), g.status === 'active' && !isNum(g) && !isRanked(g) && /\d\s*кг/i.test(g.title) && h('p.kgtip', btn('Считать в килограммах, а не в процентах', () => goalForm({ ...g, scale: 'number' }), { ic: 'dumbbell' })),
  g.status === 'done' ? h('p.gwon.big', icon('trophy'), g.finished ? `Достигнуто ${near(g.finished)}` : 'Достигнуто') : ready && h('div.gready', h('b', 'Похоже, ты дошёл до вершины.'), btn('Цель достигнута', () => win(g), { ic: 'trophy', kind: 'primary' })),
  h('div.cols', h('div', section('Путь к цели', steps.length > 0 && h('span.muted.num', `${steps.filter((s) => s.done).length} из ${steps.length}`), steps.length ? h('ol.path', steps.map(stage)) : h('p.empty', 'Разбей цель на этапы. Первый пусть будет таким, чтобы сделать его сегодня.'),
    h('form.inline', { onsubmit: (e) => { e.preventDefault(); if (input.value.trim()) act(() => t('steps').add({ goal_id: g.id, title: input.value })); } }, input, h('button.btn', 'Добавить'))), path),
  h('div', g.description && section('Заметки', null, h('p.pre', g.description)),
    section('Дела к цели', ib('plus', 'Дело к этой цели', () => taskForm(null, { goal_id: g.id, area_id: g.area_id })), tasks.length ? tasks.map((x) => h('div.li', { class: x.done ? 'off' : '' }, tick(x.done, x.title, () => act(() => t('tasks').set(x.id, { done: x.done ? 0 : 1 })), { 'data-f': `gt${x.id}` }), h('button.main', { type: 'button', onclick: () => taskForm(x) }, h('span.t.lines', x.title)))) : h('p.empty', 'Разовых дел нет.')),
    projects.length > 0 && section('Проекты', null, projects.map(projectRow)),
    h('div.row.wrap', btn('Изменить', () => goalForm(g), { ic: 'pencil' }), g.status === 'active' && !ready && btn('Цель достигнута', () => win(g), { ic: 'trophy', kind: 'plain' }), g.status !== 'active' && btn('Вернуть в активные', () => act(() => t('goals').set(g.id, { status: 'active', finished: null })), { ic: 'undo-2', kind: 'plain' }), g.status === 'active' && btn('На паузу', () => act(() => t('goals').set(g.id, { status: 'paused' })), { ic: 'pause', kind: 'plain' }), calBtn(g)))));
}

// ---------- проекты ----------
function stepsBox(id, rows) {
  const input = h('input', { placeholder: 'Новый шаг', 'aria-label': 'Новый шаг', maxlength: 300, 'data-f': `project_id${id}-new` });
  return h('div.steps', rows.map((s) => h('div.li', { class: s.done ? 'off' : '' }, tick(s.done, s.title, () => act(() => t('steps').set(s.id, { done: s.done ? 0 : 1 })), { 'data-f': `s${s.id}` }), h('span.main', h('span.t', s.title)), h('button.ib', { type: 'button', 'aria-label': `Удалить: ${s.title}`, onclick: () => removeRow('steps', s.id) }, icon('x')))),
    h('form.inline', { onsubmit: (e) => { e.preventDefault(); if (input.value.trim()) act(() => t('steps').add({ project_id: id, title: input.value })); } }, input, h('button.btn', 'Добавить')));
}
export function projectRow(p) {
  const key = `p${p.id}`, box = h('div', { hidden: !open.has(key) });
  const show = async () => { const ss = (await t('steps').list({ project_id: p.id })).sort(byId); box.replaceChildren(h('div', p.description && h('p', { style: { whiteSpace: 'pre-wrap' } }, p.description), ss.length > 0 && h('p.muted.small', `Сделано ${ss.filter((s) => s.done).length} из ${plural(ss.length, 'шага', 'шагов', 'шагов')}`), stepsBox(p.id, ss))); };
  const b = h('button.btn.plain', { type: 'button', 'aria-expanded': String(open.has(key)), 'data-f': `${key}-open`, style: { paddingInline: 0, background: 'none' }, onclick: async () => { open.has(key) ? open.delete(key) : open.add(key); box.hidden = !open.has(key); b.setAttribute('aria-expanded', String(!box.hidden)); b.lastChild.textContent = box.hidden ? 'Подробнее' : 'Свернуть'; if (!box.hidden) await show(); } }, h('span', open.has(key) ? 'Свернуть' : 'Подробнее'));
  if (open.has(key)) show();
  return h('div.goal', h('div.row', areaIcon(p.area_id), h('button.main.grow', { type: 'button', onclick: () => projectForm(p) }, h('h3', p.title)), calBtn(p)), h('p.muted.small', ['Проект', areaOf(p.area_id)?.name, STATUS[p.status]].filter(Boolean).join(', ')), b, box);
}

export async function goalsView() {
  const [goals, projects] = await Promise.all([t('goals').list(), t('projects').list()]), on = goals.filter((g) => g.status === 'active'), paused = goals.filter((g) => g.status === 'paused'), won = goals.filter((g) => g.status === 'done').sort((a, b) => ((a.finished || '') < (b.finished || '') ? 1 : -1)), idle = projects.filter((p) => p.status !== 'active'); setTimeout(() => lateCheer(goals), 400);
  return h('div', h('div.head', h('h1', 'Цели'), btn('Цель', () => goalForm(), { ic: 'plus', kind: 'primary' })),
    on.length ? await goalCards(on) : h('button.gfirst', { type: 'button', onclick: () => goalForm() }, h('span.gcover', mountain(0, 'var(--accent)')), h('b', 'Куда хочется дойти?'), h('span.muted', 'Поставь первую цель. Можно совсем небольшую.')),
    won.length > 0 && h('div.wall', section('Стена побед', h('span.muted', plural(won.length, 'победа', 'победы', 'побед')), await goalCards(won))),
    paused.length > 0 && section('На паузе', null, await goalCards(paused)),
    section('Проекты', btn('Проект', () => projectForm(), { ic: 'plus' }), projects.length - idle.length ? h('div.halves', projects.filter((p) => p.status === 'active').map(projectRow)) : h('p.empty', 'Проект состоит из шагов к результату, например программа на три месяца.'), idle.length > 0 && h('details', { style: { marginTop: '12px' } }, h('summary.muted', `На паузе и завершённые: ${idle.length}`), idle.map(projectRow))));
}
