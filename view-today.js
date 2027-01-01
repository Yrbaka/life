// Сегодня: состояние дня, лента времени, план, события, привычки.
import { S, h, icon, btn, ib, tick, section, seg, areaIcon, areaOf, colorOf, colorFor, isRest, menu, dialog, toast, today, addDays, dayName, long, near, dur, plural, brief, weekday } from './ui.js';
import { wants, askTook } from './took.js';
import { gymToday } from './view-gym.js';
import { lateCheer } from './praise.js';
import { stepsLine } from './steps.js';
import { pingSection } from './pings.js';
import { player } from './music.js';
import { dayThoughts } from './view-thoughts.js';
import { api, t, act, removeRow } from './api.js';
import { ticking } from './backend.js';
import { brand, sceneDialog } from './scene.js';
import { habitMinutes } from './habits.js';
import { sleepLine } from './sleep.js';
import { planForm, moveForm, quickAdd, eventForm, openEvent, taskForm, calendarAdd } from './forms.js';

export const ENERGY = [
  { value: 'high', label: 'Много сил', ic: 'zap', style: { '--e': 'var(--high)' } },
  { value: 'normal', label: 'Обычно', ic: 'battery-medium', style: { '--e': 'var(--normal)' } },
  { value: 'low', label: 'Мало сил', ic: 'battery-low', style: { '--e': 'var(--low)' } },
];
const setDay = (date, data) => act(() => api(`day/${date}`, 'PATCH', data));
const sum = (items) => items.reduce((s, i) => s + i.minutes, 0);
// События и привычки в том же виде, что и занятия плана, чтобы время считалось вместе
const fromEvents = (events) => events.filter((e) => e.in_plan).map((e) => ({ title: e.title, area_id: e.area_id, rest: e.rest, minutes: e.length, done: e.done, at: e.start, event: e }));
const fromHabits = (habits) => habits.map((x) => ({ title: x.title, area_id: x.area_id, minutes: habitMinutes(x), done: x.done })).filter((x) => x.minutes);

// Перебор: сколько минут не помещается и на каком занятии кончается время
function overload(items, free) {
  const used = sum(items), extra = free == null ? 0 : used - free;
  if (extra <= 0) return null;
  let t0 = 0;
  const edge = items.find((i) => (t0 += i.minutes) > free);
  return { extra, free, used, edge, heavy: extra > 60 || extra > free * 0.2, at: free / used * 100 };
}
const look = () => S.settings.done_look;
const block = (i) => h('div.b', { class: `${i.done ? 'done' : ''} ${i.done && look() !== 'off' ? 'won' : ''} ${isRest(i) ? 'rest' : ''}`, title: `${i.title}, ${dur(i.minutes)}${isRest(i) ? ', отдых' : ''}${i.done ? ', сделано' : ''}`, style: { '--c': colorFor(i), flexGrow: i.minutes } }, icon(areaOf(i.area_id)?.icon || (isRest(i) ? 'coffee' : 'circle')), h('span', i.title), !!i.done && look() === 'check' && h('i.ok', icon('check')));
// Дела занимают рабочее время, отдых стоит рядом отдельной зелёной группой
function dayline(all, free, warn) {
  const work = all.filter((i) => !isRest(i)), rest = all.filter((i) => isRest(i) && i.minutes);
  if (!rest.length) return ribbon(work, free, warn);
  return h('div.dayline', h('div', { style: { flexGrow: Math.max(sum(work), free ?? 0, 30) } }, ribbon(work, free, warn)),
    h('div', { style: { flexGrow: sum(rest) } }, h('div.ribbon', { role: 'img', 'aria-label': `Отдых ${dur(sum(rest))}` }, rest.map(block))));
}
function ribbon(items, free, warn) {
  const used = sum(items), left = Math.max(0, (free ?? used) - used), over = warn && overload(items, free);
  const line = h('div.ribbon', { role: 'img', 'aria-label': `Занято ${dur(used)}${free == null ? '' : `, свободно ${dur(left)}`}` },
    items.filter((i) => i.minutes).map(block),
    (left > 0 || !items.length) && h('div.open', { style: { flexGrow: left || 1 } }, free == null ? h('span.muted', 'День пока открыт') : [h('strong', dur(left)), h('small.muted', 'ничем не занято')]));
  return over ? h('div.overband', { class: over.heavy ? 'heavy' : '', style: { '--at': `${over.at}%` } }, line, h('div.overzone', { 'aria-hidden': 'true' }), h('span.overflag', { class: over.at > 50 ? 'left' : '', 'aria-hidden': 'true' }, over.free ? 'Здесь кончится время' : 'Свободного времени нет')) : line;
}
function overnote({ extra, free, used, edge, heavy }) {
  return h('div.overnote', { class: heavy ? 'heavy' : '' }, h('strong.num', `+${dur(extra)}`), h('div', h('b', heavy ? 'День перегружен' : 'Чуть больше, чем есть времени'), h('p.muted.small', `В плане ${dur(used)}, а есть ${dur(free)}. Время кончится на «${edge.title}».`)));
}
function balance(all, free) {
  const items = all.filter((i) => !isRest(i));
  if (free == null) return items.length ? `В плане ${dur(sum(items))}` : '';
  const d = free - sum(items);
  return d < 0 ? `План на ${dur(-d)} длиннее, чем свободное время.` : `Из ${dur(free)} занято ${dur(sum(items))}, свободно ${dur(d)}`;
}

// ---------- таймер ----------
const pad = (n) => String(n).padStart(2, '0');
const mmss = (s) => `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${s >= 3600 ? pad(Math.floor(s / 60) % 60) : Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;
const live = (x) => h('span.num.live', { 'data-from': x.started, 'data-spent': x.spent || 0 }, mmss(ticking(x)));
setInterval(() => { const c = document.querySelector('.clock'), d = new Date(), now = `${pad(d.getHours())}:${pad(d.getMinutes())}`; if (c && c.textContent !== now) c.textContent = now; for (const el of document.querySelectorAll('.live[data-from]')) { const s = Number(el.dataset.spent) + (Date.now() - Number(el.dataset.from)) / 1000; el.textContent = el.dataset.as === 'dur' ? dur(Math.floor(s / 60)) : mmss(s); } }, 1000);
// x: пункт плана или событие. У события отметка появляется при первом запуске.
function timer(x, date, event) {
  if (date !== today() || isRest(x)) return null;
  const id = event ? x.item_id || 0 : x.id, on = !!x.started;
  if (x.done && !on) return null;
  return ib(on ? 'square' : 'play', on ? `Остановить таймер: ${x.title}` : `Запустить таймер: ${x.title}`, () => act(async () => { const p = await api(`timer/${id}`, 'PUT', { on: !on, ...(event && { event: x.id, date }) }); if (on) toast(`Записано: ${dur(Math.round((p.spent || 0) / 60))}`); }), { class: on ? 'on' : '', 'data-f': `go${event ? 'e' : ''}${x.id}` });
}
const took = (x, plan) => (x.started ? live(x) : x.spent >= 30 ? h('span.num', { class: isRest(x) ? 'resttext' : 'muted' }, dur(Math.max(1, Math.round(x.spent / 60))), h('span.of', ` из ${dur(plan)}`)) : plan > 0 && h('span.num', { class: isRest(x) ? 'resttext' : 'muted' }, dur(plan)));
function workLine(date, minutes, running) {
  if (date > today()) return null;
  const text = running ? h('strong.num.live', { 'data-as': 'dur', 'data-from': running.started, 'data-spent': (running.spent || 0) + Math.max(0, minutes - Math.round(ticking(running) / 60)) * 60 }, dur(minutes)) : h('strong.num', dur(minutes));
  return h('a.chip.sleep.worked', { href: '#/history', class: running ? 'running' : '', title: 'Сделанное и время с таймера. Отдых не считается' }, icon('timer', 'var(--accent)'), minutes || running ? h('span', date === today() ? 'Поработал ' : 'Работа ', text) : date === today() ? 'Сегодня ещё не работал' : 'Работы не было');
}

export async function todayView([date = today()]) {
  const [{ day, items, events, habits, deadlines, sleep, last_sleep, pings, thoughts, walk, food }, work_] = await Promise.all([api(`day/${date}`), api(`work?from=${date}&to=${date}`)]);
  const running = [...events, ...items].find((x) => x.started);
  if (S.settings.accent === 'energy') document.documentElement.dataset.accent = day.energy || 'normal';
  const isToday = date === today(), gym = isToday ? await gymToday() : []; if (isToday) t('goals').list().then((x) => setTimeout(() => lateCheer(x), 900));
  const planned = fromEvents(events), plan = [...planned, ...items], all = [...plan, ...fromHabits(habits)], other = events.filter((e) => !e.in_plan);
  const hour = new Date().getHours();
  const hello = hour < 5 ? 'Доброй ночи' : hour < 12 ? 'Доброе утро' : hour < 18 ? 'Добрый день' : 'Добрый вечер';
  const left = plan.filter((i) => !i.done).length;
  const status = day.rest_day && !plan.length ? 'День оставлен пустым.' : !plan.length ? 'План пока пуст.' : left ? `В плане ${plural(plan.length, 'занятие', 'занятия', 'занятий')}, сделано ${plan.length - left}.` : 'Всё из плана сделано.';

  // Предупреждаем, пока план ещё можно поменять: прошедшие и уже сделанные дни не ругаем
  const work = all.filter((i) => !isRest(i)), resting = sum(all.filter(isRest)), warn = date >= today() && plan.some((i) => !i.done && !isRest(i));
  const band = h('div'), line = h('div'), freeBox = h('div.free');
  const paint = (free) => {
    const over = warn && overload(work, free);
    band.replaceChildren(dayline(all, free, warn));
    line.replaceChildren(over ? overnote(over) : h('p.muted.small', balance(all, free)), resting ? h('p.small.resttext', `Отдых ${dur(resting)}, рабочее время не занимает`) : '');
    freeBox.classList.toggle('over', !!over);
    freeBox.classList.toggle('heavy', !!over?.heavy);
  };
  const freeText = h('output.num', day.free_minutes == null ? 'Сколько времени есть?' : dur(day.free_minutes));
  const v0 = day.free_minutes ?? 0;
  const slider = h('input', { type: 'range', min: 0, max: 960, step: 15, value: Math.min(v0, 960), 'aria-label': 'Свободное время', 'data-f': 'free', 'aria-valuetext': dur(v0), style: { '--p': `${Math.min(100, v0 / 9.6)}%` },
    oninput: () => { const v = Number(slider.value); freeText.textContent = dur(v); slider.setAttribute('aria-valuetext', dur(v)); slider.style.setProperty('--p', `${v / 9.6}%`); paint(v); },
    onchange: () => setDay(date, { free_minutes: Number(slider.value) }) });

  freeBox.append(freeText);
  paint(day.free_minutes);

  // Выбор сил подставляет обычное для них время. Дальше его можно поправить ползунком.
  const pickEnergy = async (energy) => {
    if (energy === day.energy) { setDay(date, { energy: null }); return; }
    const before = { energy: day.energy, free_minutes: day.free_minutes }, usual = Number(S.settings[`t_${energy}`]);
    const presets = ['high', 'normal', 'low'].map((k) => Number(S.settings[`t_${k}`]));
    if (await setDay(date, { energy, free_minutes: usual }) && before.free_minutes != null && !presets.includes(before.free_minutes)) toast(`Свободное время теперь ${dur(usual)}, было ${dur(before.free_minutes)}`, () => setDay(date, { free_minutes: before.free_minutes }));
  };
  // Галочка сразу засчитывает занятие целиком, а окно после неё уточняет время
  const setSpent = (id, m) => act(() => t('plan_items').set(id, m > 0 ? { spent: m * 60, started: null, by_hand: 1 } : { done: 0, spent: 0, started: null, by_hand: 0 }));
  const known = (x) => (ticking(x) >= 30 ? Math.max(1, Math.round(ticking(x) / 60)) : null);
  const tickItem = async (i) => { const was = known(i); if (await act(() => t('plan_items').set(i.id, { done: i.done ? 0 : 1 })) && !i.done && !isRest(i) && wants(i.minutes)) askTook({ title: i.title, plan: i.minutes, value: was, save: (m) => setSpent(i.id, m) }); };
  const tickEvent = async (e) => { const was = known(e), r = await act(() => api(`event-done/${e.id}/${date}`, 'PUT', { done: !e.done })); if (r?.id && !e.done && !isRest(e) && wants(e.length)) askTook({ title: e.title, plan: e.length, value: was, save: (m) => setSpent(r.id, m) }); };
  const tickHabit = async (x) => { if (await act(() => api(`habit-logs/${x.id}/${date}`, 'PUT', { done: !x.done })) && !x.done && !x.auto && wants(x.minutes)) askTook({ title: x.title, plan: x.minutes, save: (m) => act(() => api(`habit-logs/${x.id}/${date}`, 'PUT', m > 0 ? { done: 1, minutes: m } : { done: 0 })) }); };
  const time = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }, clockBox = isToday && S.settings.clock === '1' && h('div.clock.num', { role: 'timer', 'aria-label': 'Время' }, time());
  const go = (n) => { location.hash = `#/today/${addDays(date, n)}`; };
  const swap = async (i, n) => { const order = [...items]; const at = order.indexOf(i); [order[at], order[at + n]] = [order[at + n], order[at]]; await act(() => Promise.all(order.map((x, k) => t('plan_items').set(x.id, { sort: k })))); };
  const itemMenu = (i) => menu(i.title, [
    { ic: 'pencil', label: 'Изменить', run: () => planForm(i) },
    items.indexOf(i) > 0 && { ic: 'arrow-up', label: 'Выше', run: () => swap(i, -1) },
    items.indexOf(i) < items.length - 1 && { ic: 'arrow-down', label: 'Ниже', run: () => swap(i, 1) },
    !areaOf(i.area_id)?.is_rest && { ic: i.rest ? 'briefcase' : 'coffee', label: i.rest ? 'Считать делом' : 'Считать отдыхом', run: () => act(() => t('plan_items').set(i.id, { rest: i.rest ? 0 : 1 })) },
    { ic: 'calendar-plus', label: 'В календарь', run: () => calendarAdd(i) },
    !i.done && { ic: 'arrow-right', label: isToday ? 'На завтра' : 'На следующий день', run: () => act(async () => { await t('plan_items').set(i.id, { date: addDays(date, 1) }); toast(`Перенесено: ${near(addDays(date, 1))}`); }) },
    !i.done && { ic: 'calendar-clock', label: 'На другой день', run: () => moveForm(i) },
    !i.done && { ic: 'pause', label: 'Отложить без даты', run: () => act(async () => { await t('plan_items').set(i.id, { date: null }); toast('Отложено. Найдёшь его в окне сборки дня.', () => act(() => t('plan_items').set(i.id, { date }))); }) },
    { ic: 'trash-2', label: 'Убрать из плана', danger: true, run: () => removeRow('plan_items', i.id, 'Убрано из плана') },
  ]);
  const rest = () => act(async () => { const a = S.areas.find((x) => x.is_rest); await t('plan_items').add({ title: 'Отдых', area_id: a?.id || null, minutes: 60, date, sort: items.length }); });
  const rebuild = async () => {
    if (items.some((i) => !i.done)) {
      const gone = await act(() => api(`day/${date}/clear`, 'POST', {}));
      if (gone) toast('План очищен, сделанное осталось', () => act(() => Promise.all(gone.map((g) => t('plan_items').add(g)))));
    }
    picker(date, day.energy);
  };

  return h('div.today', h('div.hero', brand(), clockBox,
    h('div.head', { style: { marginBottom: '8px' } }, h('h1', `${dayName(date)}, ${long(date)}`), !isToday && h('a.btn', { href: '#/today' }, 'Сегодня'),
      h('div.row', { style: { gap: 0 } }, ib('chevron-left', 'Предыдущий день', () => go(-1), { 'data-f': 'prev' }), ib('chevron-right', 'Следующий день', () => go(1), { 'data-f': 'next' }), ib('image', 'Сменить фон', sceneDialog))),
    h('p.muted', isToday ? `${hello}${S.settings.name ? `, ${S.settings.name}` : ''}. ` : '', status),
    h('div.chips', { style: { marginTop: '12px' } }, workLine(date, work_[date] || 0, running), sleepLine(date, sleep, last_sleep), stepsLine(date, walk),
      food && date <= today() && h('a.chip.sleep.worked', { href: '#/gym/food' }, icon('utensils', 'var(--c-orange)'), h('span', h('strong.num', `${food.kcal}`), food.goal ? ` из ${food.goal} ккал` : ' ккал')), isToday && player())),
    h('div.panel', h('div.setup', h('div', seg(ENERGY, day.energy, pickEnergy, { class: 'energy', 'aria-label': 'Состояние дня' })),
      h('div.row', slider, freeBox)),
    band, line),
    h('div.cols',
      h('div', section(isToday ? 'План на сегодня' : 'План', items.length > 0 && btn('Пересобрать', rebuild, { ic: 'rotate-ccw', kind: 'plain' }),
        plan.length ? h('div', planned.map(({ event: e }) => h('div.li', { class: `${e.done ? 'off' : ''} ${isRest(e) ? 'restrow' : ''} ${e.started ? 'going' : ''}` },
          tick(e.done, `Сделано: ${e.title}`, () => tickEvent(e), { 'data-f': `e${e.id}` }), e.area_id ? areaIcon(e.area_id) : icon('calendar-days'),
          h('button.main', { type: 'button', onclick: () => openEvent(e) }, h('span.t', e.title), h('span.s', [e.start ? (e.end ? `${e.start} – ${e.end}` : e.start) : 'в течение дня', !gym.some((x) => x.event === e.id) && e.note].filter(Boolean).join(', '))),
          took(e, e.length), timer(e, date, true), ib('calendar-days', `Событие в календаре: ${e.title}`, () => openEvent(e)))), items.map((i) => h('div.li', { class: `${i.done ? 'off' : ''} ${isRest(i) ? 'restrow' : ''} ${i.started ? 'going' : ''}` },
          tick(i.done, `Сделано: ${i.title}`, () => tickItem(i), { 'data-f': `p${i.id}` }), areaIcon(i.area_id),
          h('button.main', { type: 'button', onclick: () => planForm(i) }, h('span.t', i.title), (i.at || (areaOf(i.area_id) && areaOf(i.area_id).name !== i.title)) && h('span.s', [i.at, areaOf(i.area_id)?.name].filter(Boolean).join(', '))),
          took(i, i.minutes), timer(i, date), ib('ellipsis', `Действия: ${i.title}`, () => itemMenu(i)))))
          : h('p.empty', day.rest_day ? 'Сегодня ничего не нужно. Передумаешь, план можно собрать в любой момент.' : 'Выбери, чем хочется заняться. Заполнять всё время не нужно.'),
        h('div.row.wrap', { style: { marginTop: '16px' } }, btn(plan.length ? 'Добавить занятия' : 'Собрать день', () => picker(date, day.energy), { ic: 'plus', kind: 'primary' }), btn('Отдых', rest, { ic: 'coffee' }),
          !plan.length && btn(day.rest_day ? 'Вернуть обычный день' : 'Оставить день пустым', () => setDay(date, { rest_day: day.rest_day ? 0 : 1 }), { kind: 'plain' }))), weekday(today()) === 0 && isToday && h('a.weekcard', { href: `#/history/${addDays(today(), -7)}` }, icon('chart-column'), h('span.grow', h('b', 'Разбор прошлой недели готов'), h('small.muted', 'Что получилось и какой шаг ближайший')), icon('chevron-right')), gym.map((x) => x.el)),
      h('div',
        (isToday || date > today() || pings.length > 0) && pingSection(pings, date),
        (other.length + deadlines.length > 0) && section('Ещё в этот день', null,
          h('div', other.map((e) => h('div.li', h('span.num', { style: { minWidth: '46px' } }, e.start || h('span.muted.small', { style: { display: 'block', width: '46px', lineHeight: 1.2 } }, 'весь день')), h('button.main', { type: 'button', onclick: () => openEvent(e) }, h('span.t', e.title), (e.end || e.note) && h('span.s', [e.end && `до ${e.end}`, e.note].filter(Boolean).join(', '))))),
            deadlines.map((d) => h('div.li', icon('flag'), h('button.main', { type: 'button', onclick: () => taskForm(d) }, h('span.t.lines', d.title), h('span.s', 'Срок в этот день')))))),
        section('Привычки', h('a.btn.plain', { href: '#/habits' }, 'Все'),
          habits.length ? h('div', habits.map((x) => h('div.li', { class: x.done ? 'off' : '' }, tick(x.done, x.title, () => tickHabit(x), { 'data-f': `h${x.id}` }), h('span.t.grow', x.title), habitMinutes(x) > 0 && h('span.num.muted', dur(x.minutes))))) : h('p.empty', 'На этот день ничего не выбрано.')),
        date <= today() && dayThoughts(thoughts, date),
        section('Быстрые действия', null, h('div.chips', h('button.chip', { type: 'button', onclick: () => eventForm(null, { date }) }, icon('calendar-plus'), 'Событие'), [['idea', 'Записать идею', 'lightbulb'], ['task', 'Дело', 'list-checks'], ['buy', 'Покупка', 'shopping-bag']].map(([k, l, ic]) => h('button.chip', { type: 'button', onclick: () => quickAdd(k) }, icon(ic), l)), h('a.chip', { href: `#/calendar/day/${date}`, style: { textDecoration: 'none' } }, icon('calendar-days'), 'Календарь'))))));
}

// Окно сборки дня: нажал на занятие, и оно в плане
async function picker(date, energy) {
  let acts, tasks, old, plan, fixed, free, filter = null;
  const load = async () => {
    const [a, k, l, d] = await Promise.all([t('activities').list(), t('tasks').list({ done: 0 }), api(`leftovers/${date}`), api(`day/${date}`)]);
    acts = a; tasks = k; old = l; plan = d.items; fixed = [...fromEvents(d.events), ...fromHabits(d.habits)]; free = d.day.free_minutes;
  };
  try { await load(); } catch (e) { toast(e.message); return; }
  const body = h('div');
  const change = async (fn) => { try { await fn(); await load(); draw(); } catch (e) { toast(e.message); } };
  const add = (row) => change(() => t('plan_items').add({ date, sort: plan.length, ...row }));
  const nextStep = (m, d) => Math.max(5, Math.min(1440, d > 0 ? m + (m < 30 ? 5 : 15) : m - (m <= 30 ? 5 : 15)));
  const line = ({ key, label, sub, minutes, ic, color, item, onadd }) => h('div.li', { class: item?.done ? 'off' : '' },
    tick(item, label, () => (item ? !item.done && change(() => t('plan_items').del(item.id)) : onadd()), { 'data-f': key }), ic && icon(ic, color),
    h('span.main', h('span.t', label), sub && h('span.s', sub)),
    item && !item.done ? h('div.step', ib('minus', `Меньше: ${label}`, () => change(() => t('plan_items').set(item.id, { minutes: nextStep(item.minutes, -1) })), { 'data-f': `${key}-` }), h('output.num', dur(item.minutes)), ib('plus', `Больше: ${label}`, () => change(() => t('plan_items').set(item.id, { minutes: nextStep(item.minutes, 1) })), { 'data-f': `${key}+` })) : minutes && h('span.muted.num', dur(item?.minutes || minutes)));

  function draw() {
    const focus = document.activeElement?.dataset?.f;
    const areas = S.areas.filter((a) => !a.hidden && acts.some((x) => x.area_id === a.id));
    const used = sum([...plan, ...fixed].filter((x) => !isRest(x)));
    const linked = new Set(plan.map((p) => p.task_id));
    const own = plan.filter((p) => !p.activity_id && !p.task_id);
    body.replaceChildren(h('div',
      h('div.pickhead', h('p', h('strong', used ? `Выбрано ${dur(used)}` : 'Пока ничего не выбрано'), free != null && (free >= used ? h('span.muted', `, останется ${dur(free - used)}`) : h('span.overtext', `, это на ${dur(used - free)} больше, чем есть`))),
        fixed.length > 0 && h('p.muted.small', `Уже учтены: ${fixed.map((x) => x.title).join(', ')}`),
        energy === 'low' && h('p.muted.small', 'Сил мало, поэтому лёгкие занятия стоят первыми.')),
      h('div.chips', h('button.chip', { type: 'button', 'aria-pressed': String(!filter), 'data-f': 'all', onclick: () => { filter = null; draw(); } }, 'Все'), areas.map((a) => h('button.chip', { type: 'button', 'aria-pressed': String(filter === a.id), 'data-f': `a${a.id}`, onclick: () => { filter = filter === a.id ? null : a.id; draw(); } }, icon(a.icon, `var(--c-${a.color})`), a.name))),
      !filter && own.length > 0 && [h('h3.grp', 'Уже в плане'), own.map((p) => line({ key: `o${p.id}`, label: p.title, item: p, minutes: p.minutes }))],
      !filter && old.length > 0 && [h('h3.grp', 'Можно вернуться'), old.map((p) => line({ key: `l${p.id}`, label: p.title, sub: p.date ? `Было в плане: ${near(p.date)}` : 'Отложено без даты', minutes: p.minutes, ic: areaOf(p.area_id)?.icon || 'circle', color: colorOf(p.area_id), onadd: () => change(() => t('plan_items').set(p.id, { date, at: null })) }))],
      !filter && tasks.length > 0 && [h('h3.grp', 'Дела'), tasks.slice(0, 30).map((k) => line({ key: `t${k.id}`, label: brief(k.title), sub: k.due_date && `Срок: ${near(k.due_date)}`, minutes: 30, item: plan.find((p) => p.task_id === k.id), onadd: () => add({ title: brief(k.title, 200), task_id: k.id, area_id: k.area_id, goal_id: k.goal_id, minutes: 30 }) }))],
      areas.filter((a) => !filter || filter === a.id).map((a) => {
        const list = acts.filter((x) => x.area_id === a.id);
        if (energy === 'low') list.sort((x, y) => x.effort - y.effort);
        return [h('h3.grp', a.name), list.map((x) => line({ key: `x${x.id}`, label: x.title, sub: isRest(x) ? 'Отдых, время не занимает' : { 1: 'Лёгкое', 3: 'Требует сил' }[x.effort], minutes: x.minutes, ic: a.icon, color: `var(--c-${a.color})`, item: plan.find((p) => p.activity_id === x.id), onadd: () => add({ title: x.title, activity_id: x.id, area_id: a.id, minutes: x.minutes, rest: x.rest }) }))];
      })));
    if (focus) body.querySelector(`[data-f="${CSS.escape(focus)}"]`)?.focus();
  }
  draw();
  const el = dialog(`Собрать день: ${near(date)}`, [body, h('footer', btn('Своё занятие', () => { el.close(); planForm(null, date); }, { ic: 'plus' }), btn('Готово', () => el.close(), { kind: 'primary' }))], { cls: 'wide', onclose: () => S.refresh() });
}
