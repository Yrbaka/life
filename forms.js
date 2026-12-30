import { isCardio } from './backend.js';
// Окна создания и редактирования. Одно и то же окно открывается из любого раздела.
import { praise } from './praise.js';
import { S, h, areaOf, ib, mins, form, menu, dialog, ask, areaField, today, addDays, weekday, near, toast, icon, brief } from './ui.js';
import { t, act, removeRow } from './api.js';
import { photoField, fromPaste } from './media.js';
import { pingForm } from './pings.js';
import { SCALES, guessScale, rankField } from './ranks.js';

const saver = (table, row, extra = {}) => async (v) => { const data = { ...extra, ...v }; row?.id ? await t(table).set(row.id, data) : await t(table).add(data); await S.refresh(); };
// То же, но с фото: они прикрепляются, когда запись уже есть
const withPhotos = (table, row, photos, extra = {}) => async (v) => { const data = { ...extra, ...v }, r = row?.id ? await t(table).set(row.id, data) : await t(table).add(data); try { await photos.commit(r.id); } finally { await S.refresh(); } };
const pasteTo = (el, photos) => el.addEventListener('paste', (e) => { const list = fromPaste(e).filter((f) => /^(image|video)\//.test(f.type)); if (list.length) { e.preventDefault(); photos.add(list); } });
const STATUS = [['active', 'Активна'], ['paused', 'Приостановлена'], ['done', 'Завершена']];

export function planForm(row, date) {
  form({ title: row ? 'Изменить занятие' : 'Своё занятие', value: row || { minutes: 30, date }, fields: [
    { name: 'title', label: 'Что делать', required: true },
    { name: 'minutes', label: 'Сколько минут', type: 'number', half: true, min: 5, max: 1440, step: 1 },
    { name: 'at', label: 'Время, если важно', type: 'time', half: true },
    { ...areaField(), half: true }, { name: 'date', label: 'День', type: 'date', half: true },
    row && (row.spent > 0 || row.done) && { name: 'took', label: 'Сколько заняло на самом деле, минут', type: 'number', min: 0, max: 1440, step: 1, value: row.spent ? Math.round(row.spent / 60) : null },
    { name: 'rest', label: 'Это отдых: будет зелёным и не займёт рабочее время', type: 'check', show: (v) => !areaOf(Number(v.area_id))?.is_rest },
  ].filter(Boolean), save: async ({ took, ...v }) => { if (took !== undefined && Math.round((row.spent || 0) / 60) !== Number(took || 0)) { v.spent = Math.round(Number(took || 0) * 60); v.started = null; v.by_hand = 1; } await saver('plan_items', row)(v); }, remove: row && (() => removeRow('plan_items', row.id, 'Убрано из плана')) });
}

export function moveForm(row) {
  form({ title: 'Перенести на другой день', value: { date: addDays(today(), 1) }, action: 'Перенести', fields: [{ name: 'date', label: 'День', type: 'date', required: true }],
    save: async (v) => { await t('plan_items').set(row.id, v); toast(`Перенесено: ${near(v.date)}`); await S.refresh(); } });
}

export async function taskForm(row, extra = {}) {
  const goals = await t('goals').list(), photos = photoField('tasks', row, row ? await t('files').list({ owner: 'tasks', owner_id: row.id }) : []);
  const el = form({ title: row ? (row.inbox ? 'Идея' : 'Дело') : 'Новое дело', value: row || extra, fields: [
    { name: 'title', label: row?.inbox ? 'Идея' : 'Что сделать', type: 'textarea' }, { ...areaField(), half: true }, { name: 'due_date', label: 'Срок, если есть', type: 'date', half: true },
    goals.length && { name: 'goal_id', label: 'Связанная цель', type: 'select', options: [['', 'Без цели'], ...goals.map((g) => [g.id, g.title])] },
    { name: 'note', label: 'Заметка', type: 'textarea' }, photos.field,
  ].filter(Boolean), save: async (v) => withPhotos('tasks', row, photos, row?.inbox && !v.area_id && !v.due_date ? {} : { inbox: 0 })(v), remove: row && (() => removeRow('tasks', row.id)) });
  pasteTo(el, photos);
}

export async function purchaseForm(row, value = {}) {
  const photos = photoField('purchases', row, row ? await t('files').list({ owner: 'purchases', owner_id: row.id }) : []);
  if (value.photos) photos.add(value.photos);
  const cats = [...new Set((await t('purchases').list()).map((p) => p.category).filter(Boolean))];
  const el = form({ title: row ? 'Покупка' : 'Новая покупка', value: row || { priority: 2, status: 'planned', ...value }, fields: [
    { name: 'title', label: 'Что купить', required: true }, { name: 'category', label: 'Категория', half: true, placeholder: 'Одежда, питание, техника' },
    { name: 'price', label: `Стоимость, ${S.settings.currency}`, type: 'number', half: true, min: 0 },
    { name: 'priority', label: 'Приоритет', type: 'select', half: true, options: [[1, 'Высокий'], [2, 'Обычный'], [3, 'Когда-нибудь']] },
    { name: 'status', label: 'Статус', type: 'select', half: true, options: [['planned', 'Запланирована'], ['ordered', 'Заказана'], ['received', 'Получена']] },
    { name: 'url', label: 'Ссылка на товар' }, row?.status === 'received' && { name: 'bought', label: 'Когда куплено', type: 'date' }, { name: 'note', label: 'Заметка', type: 'textarea' }, photos.field,
  ].filter(Boolean), save: withPhotos('purchases', row, photos), remove: row && (() => removeRow('purchases', row.id)) });
  pasteTo(el, photos);
  el.append(h('datalist', { id: 'cats' }, cats.map((c) => h('option', { value: c }))));
  el.querySelector('#f-category').setAttribute('list', 'cats');
}

export const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
// Ближайший удобный час: сегодня, если ещё не поздно, иначе завтра утром
function nextSlot(date) {
  const hour = new Date().getHours() + 1;
  if (date && date !== today()) return { date, start: '10:00' };
  if (hour <= 21) return { date: today(), start: clock(hour * 60) };
  return date ? { date, start: '10:00' } : { date: addDays(today(), 1), start: '10:00' };
}
// Кнопка «В календарь» для любой строки: название, направление и длительность подставятся сами
export const calendarAdd = ({ title, area_id, minutes, rest }) => eventForm(null, { title: brief(title, 200), area_id, minutes, rest });
export const calBtn = (x) => ib('calendar-plus', `В календарь: ${x.title}`, () => calendarAdd(x));

export function eventForm(row, value = {}) {
  let v0 = row ? { ...row, all_day: !row.start } : { repeat: 'none', in_plan: 1, ...(value.start ? {} : nextSlot(value.date)), ...value };
  if (!row && !v0.end) v0.end = clock(Math.min(1439, mins(v0.start) + (value.minutes || 60)));
  const el = form({ title: row ? 'Событие' : 'Новое событие', value: v0, fields: [
    { name: 'title', label: 'Название', required: true }, { name: 'date', label: row && row.repeat !== 'none' ? 'Начинается с' : 'Дата', type: 'date', required: true, half: true }, { ...areaField(), half: true },
    { name: 'all_day', label: 'Весь день, без точного времени', type: 'check' },
    { name: 'start', label: 'Начало', type: 'time', half: true, show: (v) => !v.all_day }, { name: 'end', label: 'Конец', type: 'time', half: true, show: (v) => !v.all_day },
    { name: 'minutes', label: 'Сколько займёт, минут (необязательно)', type: 'number', min: 0, max: 1440, step: 1, show: (v) => v.all_day },
    { name: 'repeat', label: 'Повтор', type: 'select', half: true, options: [['none', 'Не повторять'], ['daily', 'Каждый день'], ['weekly', 'Каждую неделю'], ['biweekly', 'Через неделю'], ['monthly', 'Каждый месяц'], ['yearly', 'Каждый год']] },
    { name: 'remind', label: 'Напомнить', type: 'select', half: true, options: [['', 'Не напоминать'], [0, 'В момент начала'], [10, 'За 10 минут'], [30, 'За 30 минут'], [60, 'За час'], [180, 'За 3 часа'], [1440, 'За день']] },
    { name: 'weekdays', label: 'По каким дням', type: 'weekdays', show: (v) => v.repeat === 'weekly' || v.repeat === 'biweekly' },
    { name: 'until', label: 'Повторять до', type: 'date', show: (v) => v.repeat !== 'none' }, { name: 'note', label: 'Заметка, место', type: 'textarea' },
    { name: 'rest', label: 'Это отдых: будет зелёным и не займёт рабочее время', type: 'check', show: (v) => !areaOf(Number(v.area_id))?.is_rest },
    { name: 'in_plan', label: 'Показывать в плане дня', type: 'check' },
  ], save: async (v) => {
    if (v.all_day) { v.start = null; v.end = null; } else if (!v.start) throw new Error('Укажи начало или отметь «Весь день»');
    if (v.start && v.end && v.end <= v.start) throw new Error('Конец должен быть позже начала');
    if (v.repeat === 'none') { v.until = null; v.weekdays = ''; }
    // Первая дата должна попадать в выбранные дни недели
    if (/weekly/.test(v.repeat) && v.weekdays && !row) while (!v.weekdays.split(',').includes(String(weekday(v.date)))) v.date = addDays(v.date, 1);
    await saver('events', row)(v);
    if (!row) toast(`В календаре: ${near(v.date)}${v.start ? `, ${v.start}` : ''}`);
  }, remove: row && (async () => { if (row.repeat === 'none' || await ask('Удалить событие?', `«${row.title}» исчезнет из всех дней, прошедших тоже.`, 'Удалить')) removeRow('events', row.id); }) });
  // Конец двигается вслед за началом, длительность сохраняется
  const start = el.querySelector('#f-start'), end = el.querySelector('#f-end'), all = el.querySelector('#f-all_day');
  let len = start.value && end.value ? mins(end.value) - mins(start.value) : row?.length || row?.minutes || 60;
  const follow = () => { if (start.value) end.value = clock(Math.min(1439, mins(start.value) + len)); };
  start.addEventListener('change', follow);
  end.addEventListener('change', () => { if (start.value && end.value > start.value) len = mins(end.value) - mins(start.value); });
  all.addEventListener('change', () => { if (!all.checked && !start.value) { start.value = nextSlot(row?.date).start; follow(); } });
}
// Перенос мышью: на другой час, другой день или обратно в «весь день» (start = null)
export function moveEvent(ev, date, start) {
  const len = ev.start && ev.end ? mins(ev.end) - mins(ev.start) : ev.length || 60;
  const time = { start, end: start && clock(Math.min(1439, mins(start) + len)), ...(!start && ev.start && { minutes: len }) };
  if (date === ev.on && start === ev.start) return;
  const old = { date: ev.date, start: ev.start, end: ev.end, minutes: ev.minutes, weekdays: ev.weekdays };
  const said = `${ev.title}: ${near(date)}${start ? `, ${start}` : ', весь день'}`;
  const set = (row) => act(async () => { await t('events').set(ev.id, row); toast(said, () => act(() => t('events').set(ev.id, old))); });
  if (ev.repeat === 'none') { set({ date, ...time }); return; }
  const only = { ic: 'calendar-days', label: `Только ${near(ev.on)}`, run: () => act(async () => {
    const copy = await t('events').add({ title: ev.title, area_id: ev.area_id, remind: ev.remind, note: ev.note, in_plan: ev.in_plan, rest: ev.rest, repeat: 'none', date, ...time });
    const skip = await t('event_skips').add({ event_id: ev.id, date: ev.on });
    toast(said, () => act(() => Promise.all([t('events').del(copy.id), t('event_skips').del(skip.id)])));
  }) };
  const shift = Math.round((Date.parse(date) - Date.parse(ev.on)) / 864e5);
  const every = { ic: 'repeat', label: 'Все повторы', run: () => {
    const days = ev.weekdays && ev.weekdays.split(',').map((d) => (Number(d) === weekday(ev.on) ? weekday(date) : Number(d))).join(',');
    set({ ...time, ...(shift && { weekdays: days, date: addDays(ev.date, days ? Math.min(0, shift) : shift) }) });
  } };
  menu(`Перенести «${ev.title}»`, [only, (!shift || /weekly/.test(ev.repeat)) && every]);
}
export function openEvent(ev) {
  if (ev.repeat === 'none') { eventForm(ev); return; }
  menu(ev.title, [
    { ic: 'pencil', label: 'Изменить все повторы', run: () => eventForm(ev) },
    { ic: 'calendar-x', label: `Отменить только ${near(ev.on)}`, run: () => act(async () => { const s = await t('event_skips').add({ event_id: ev.id, date: ev.on }); toast('Отменено на этот день', () => act(() => t('event_skips').del(s.id))); }) },
  ]);
}

const guess = (id) => { const s = guessScale(id); return s === 'percent' ? 'steps' : s; };
// Число и упражнение из названия: «Пожать 100 кг» → 100 кг, жим лёжа
const numGuess = (title = '', lifts = []) => { const m = /(\d+(?:[.,]\d+)?)\s*(кг|км|грн|\$|€|мин|раз)?/i.exec(title), has = (re) => lifts.find((l) => re.test(l.title)); return { num_to: m ? Number(m[1].replace(',', '.')) : null, unit: m?.[2]?.toLowerCase() || 'кг', lift_id: !m || (m[2] && !/кг/i.test(m[2])) ? null : (/жим|пожать|жать/i.test(title) ? has(/^жим.*л[её]жа/i) || has(/жим/i) : /присе/i.test(title) ? has(/присе/i) : /станов|тягу?/i.test(title) ? has(/станов/i) || has(/тяг/i) : null)?.id || null }; };
export async function goalForm(row, extra = {}) {
  const lifts = (await t('lifts').list()).filter((l) => !l.archived && !isCardio(l));
  const value = row || { start_date: today(), status: 'active', ...extra };
  let picked = value.scale; // пока не выбрано руками, вид прогресса подсказывает направление
  const el = form({ title: row ? 'Цель' : 'Новая цель', value: { ...numGuess(value.title, lifts), ...Object.fromEntries(Object.entries(value).filter(([k, v]) => v != null && !(k === 'unit' && !v))), ...(row?.num_to != null && { lift_id: row.lift_id }), scale: picked || (row ? 'percent' : guess(value.area_id)) }, fields: [
    { name: 'title', label: 'Какой результат хочешь', required: true, placeholder: 'Пожать 100 кг' }, { name: 'why', label: 'Зачем мне это', placeholder: 'Чтобы чувствовать себя сильнее' }, areaField(),
    { name: 'start_date', label: 'Начало', type: 'date', half: true }, { name: 'due_date', label: 'Желаемый срок', type: 'date', half: true },
    { name: 'scale', label: 'Чем измерять', type: 'select', options: [...Object.entries(SCALES).map(([k, s]) => [k, s.label]), ['number', 'Килограммы или другое число'], ['steps', 'Этапы, считается само'], ['percent', 'Проценты, двигаю сам']] },
    rankField(value),
    { name: 'lift_id', label: 'Брать из зала', type: 'select', options: [['', 'Нет, впишу сам'], ...lifts.map((l) => [l.id, l.title])], show: (v) => v.scale === 'number' },
    { name: 'num_to', label: 'Сколько хочешь', type: 'decimal', half: true, placeholder: '100', show: (v) => v.scale === 'number' }, { name: 'unit', label: 'В чём считать', half: true, placeholder: 'кг', show: (v) => v.scale === 'number' }, { name: 'num_now', label: 'Сколько сейчас', type: 'decimal', half: true, show: (v) => v.scale === 'number' && !v.lift_id }, { name: 'num_from', label: 'С чего начал (если нужно)', type: 'decimal', half: true, show: (v) => v.scale === 'number' },
    { name: 'progress', label: 'Прогресс', type: 'range', half: true, show: (v) => v.scale === 'percent' }, { name: 'status', label: 'Статус', type: 'select', half: true, options: STATUS },
    { name: 'description', label: 'Описание', type: 'textarea' },
  ], save: async (v) => {
    if (SCALES[v.scale]) {
      delete v.progress; // считается сервером по Elo или MMR
      if (v.rank_now == null || v.rank_to == null) throw new Error(v.rank_now == null ? 'Выбери, какое звание сейчас' : 'Выбери, какое звание хочешь');
    }
    if (v.scale === 'number') {
      const n = (x) => (x == null || String(x).trim() === '' ? null : Number(String(x).replace(',', '.'))); delete v.progress; for (const k of ['num_to', 'num_now', 'num_from']) if (k in v) v[k] = n(v[k]);
      if (!Number.isFinite(v.num_to)) throw new Error('Впиши, сколько хочешь: например, 100'); if (!v.lift_id && !Number.isFinite(v.num_now)) throw new Error('Впиши, сколько сейчас'); v.lift_id = v.lift_id ? Number(v.lift_id) : null; v.unit = v.lift_id ? 'кг' : v.unit || 'кг'; if (v.lift_id) delete v.num_now;
    }
    if (v.status === 'done' && !row?.finished) v.finished = today();
    if (v.status !== 'done') v.finished = null;
    const g = row ? await t('goals').set(row.id, v) : await t('goals').add({ ...extra, ...v });
    if (g.scale === 'number' && g.lift_id) await t('lifts').set(g.lift_id, { goal: g.num_to, goal_date: g.due_date }); // зал тоже знает о цели
    if (row) { await S.refresh(); setTimeout(() => praise(row, g), 60); } else location.hash = `#/goal/${g.id}`;
  }, remove: row && (async () => { if (await ask('Удалить цель?', `«${row.title}» удалится вместе с этапами. Проекты и дела останутся.`, 'Удалить')) { if (location.hash === `#/goal/${row.id}`) location.hash = '#/goals'; act(() => t('goals').del(row.id)); } }) });
  const scale = el.querySelector('#f-scale'), area = el.querySelector('#f-area_id');
  scale.addEventListener('input', () => { picked = scale.value; });
  area.addEventListener('input', () => { if (!picked) { scale.value = guess(area.value); scale.dispatchEvent(new Event('input', { bubbles: true })); picked = null; } });
}
export async function projectForm(row, extra = {}) {
  const goals = await t('goals').list();
  form({ title: row ? 'Проект' : 'Новый проект', value: row || { status: 'active', ...extra }, fields: [
    { name: 'title', label: 'Название', required: true, placeholder: 'Программа тренировок' }, { ...areaField(), half: true },
    { name: 'goal_id', label: 'Ради какой цели', type: 'select', half: true, options: [['', 'Без цели'], ...goals.map((g) => [g.id, g.title])] },
    { name: 'status', label: 'Статус', type: 'select', options: [['active', 'Активен'], ['paused', 'Приостановлен'], ['done', 'Завершён']] },
    { name: 'description', label: 'Описание', type: 'textarea' },
  ], save: saver('projects', row), remove: row && (async () => { if (await ask('Удалить проект?', `«${row.title}» удалится вместе с шагами.`, 'Удалить')) act(() => t('projects').del(row.id)); }) });
}

export function habitForm(row, extra = {}) {
  form({ title: row ? 'Привычка' : 'Новая привычка', value: row || { period: 'daily', target: 3, ...extra }, fields: [
    { name: 'title', label: 'Название', required: true }, areaField(),
    { name: 'period', label: 'Как часто', type: 'select', half: true, options: [['daily', 'Каждый день'], ['week', 'Несколько раз в неделю'], ['days', 'По дням недели']] },
    { name: 'remind_at', label: 'Напоминание', type: 'time', half: true },
    { name: 'auto', label: 'Отмечать самой, когда сделано любое занятие этого направления', type: 'check', show: (v) => v.area_id },
    { name: 'minutes', label: 'Сколько занимает, минут (необязательно)', type: 'number', min: 0, max: 1440, step: 1, show: (v) => !(v.auto && v.area_id) },
    { name: 'target', label: 'Раз в неделю', type: 'number', min: 1, max: 7, step: 1, show: (v) => v.period === 'week' },
    { name: 'weekdays', label: 'Дни', type: 'weekdays', show: (v) => v.period === 'days' },
    row && { name: 'archived', label: 'Убрать в архив (история останется)', type: 'check' },
  ].filter(Boolean), save: async (v) => { if (v.period === 'days' && !v.weekdays) throw new Error('Выбери хотя бы один день'); if (!v.area_id) v.auto = 0; await saver('habits', row)(v); },
  remove: row && (async () => { if (await ask('Удалить привычку?', 'Отметки за всё время тоже удалятся. Если история нужна, лучше убрать в архив.', 'Удалить')) act(() => t('habits').del(row.id)); }) });
}

export function areaForm(row) {
  form({ title: row ? 'Направление' : 'Новое направление', value: row || { icon: 'star', color: 'blue' }, fields: [
    { name: 'name', label: 'Название', required: true }, { name: 'description', label: 'Что сюда входит' }, { name: 'goal_text', label: 'Долгосрочная цель' },
    { name: 'icon', label: 'Иконка', type: 'icon' }, { name: 'color', label: 'Цвет', type: 'color' },
    { name: 'is_rest', label: 'Это отдых: считать в истории отдельно', type: 'check' }, { name: 'hidden', label: 'Скрыть из списков', type: 'check' },
  ], save: saver('areas', row, row ? {} : { sort: S.areas.length }), remove: row && (async () => {
    if (await ask('Удалить направление?', `«${row.name}» удалится вместе с занятиями, материалами, заметками и показателями. Цели, дела и история останутся без направления. Можно просто скрыть.`, 'Удалить')) { await act(() => t('areas').del(row.id)); location.hash = '#/areas'; }
  }) });
}

export const activityForm = (row, area_id) => form({ title: row ? 'Занятие' : 'Новое занятие', value: row || { minutes: 30, effort: 2 }, fields: [
  { name: 'title', label: 'Название', required: true }, { name: 'minutes', label: 'Обычно минут', type: 'number', half: true, min: 5, max: 1440, step: 1 },
  { name: 'effort', label: 'Нагрузка', type: 'select', half: true, options: [[1, 'Лёгкое'], [2, 'Обычное'], [3, 'Требует сил']] },
  { name: 'rest', label: 'Это отдых: всегда добавлять зелёным, вне рабочего времени', type: 'check' },
], save: saver('activities', row, row ? {} : { area_id }), remove: row && (() => removeRow('activities', row.id)) });

export const noteForm = (row, area_id) => form({ title: row ? 'Заметка' : 'Новая заметка', value: row || {}, fields: [{ name: 'text', label: 'Текст', type: 'textarea' }],
  save: saver('notes', row, row ? {} : { area_id }), remove: row && (() => removeRow('notes', row.id)) });

export const metricForm = (row, area_id) => form({ title: row ? 'Показатель' : 'Новый показатель', value: row || {}, fields: [
  { name: 'title', label: 'Что измеряем', required: true, placeholder: 'Жим лёжа' }, { name: 'unit', label: 'Единица', half: true, placeholder: 'кг' }, { name: 'target', label: 'Хочу достичь', type: 'number', half: true },
], save: saver('metrics', row, row ? {} : { area_id }), remove: row && (async () => { if (await ask('Удалить показатель?', 'Все записанные значения тоже удалятся.', 'Удалить')) act(() => t('metrics').del(row.id)); }) });

export const metricLogForm = (metric) => form({ title: metric.title, value: { date: today() }, action: 'Записать', fields: [
  { name: 'value', label: `Значение${metric.unit ? `, ${metric.unit}` : ''}`, type: 'number', required: true, half: true }, { name: 'date', label: 'Дата', type: 'date', required: true, half: true },
], save: saver('metric_logs', null, { metric_id: metric.id }) });

// ---------- быстрое добавление ----------
export function quickAdd(kind = 'idea') {
  const day = /^#\/today\/(\d{4}-\d\d-\d\d)/.exec(location.hash)?.[1] || today();
  const kinds = [['idea', 'Идея', 'lightbulb'], ['plan', day === today() ? 'В план на сегодня' : `В план: ${near(day)}`, 'sun'], ['task', 'Дело', 'list-checks'], ['buy', 'Покупка', 'shopping-bag'], ['event', 'Событие', 'calendar-days'], ['thought', 'Мысль', 'feather'], ['ping', 'Напоминание', 'bell']];
  const PIC = ['idea', 'task', 'buy', 'thought'];
  const hint = { idea: 'Попадёт во входящие, разберёшь позже.', plan: 'Займёт 30 минут, длительность можно поменять.', task: 'Без срока, пока сам его не поставишь.', buy: 'Цену и ссылку можно добавить сейчас или потом.', event: 'Дальше выберешь дату и время.', thought: `Останется в мыслях за ${near(day)}.`, ping: 'Дальше выберешь время.' };
  const input = h('textarea.long', { 'aria-label': 'Что добавить', placeholder: 'Что добавить? Можно хоть целую страницу.', rows: 2, oninput: () => { input.style.height = 'auto'; input.style.height = `${Math.min(innerHeight * 0.45, input.scrollHeight + 2)}px`; } });
  // Enter сохраняет, Shift+Enter переносит строку. На телефоне Enter всегда перенос.
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); input.form.requestSubmit(); } });
  const note = h('p.muted.small', hint[kind]), photos = photoField('tasks'), shots = h('div', { hidden: !PIC.includes(kind) }, photos.box);
  const chips = h('div.chips', kinds.map(([v, l, ic]) => h('button.chip', { type: 'button', 'aria-pressed': String(v === kind), onclick: (e) => { kind = v; [...chips.children].forEach((c) => c.setAttribute('aria-pressed', String(c === e.currentTarget))); note.textContent = hint[v]; shots.hidden = !PIC.includes(v); input.focus(); } }, icon(ic), l)));
  const el = dialog('Добавить', h('form', { style: { display: 'grid', gap: '14px' }, onsubmit: async (e) => {
    e.preventDefault();
    const title = input.value.trim();
    if (kind === 'event') { el.close(); eventForm(null, { title: brief(title, 200), date: day }); return; }
    if (kind === 'ping') { el.close(); pingForm(null, { title: brief(title, 200) }); return; }
    if (kind === 'buy') { el.close(); const name = brief(title, 200); purchaseForm(null, { title: name, note: name === title ? '' : title, photos: photos.files() }); return; }
    if (!title && photos.any() && kind !== 'plan') { input.value = 'Без названия'; }
    if (!input.value.trim()) { input.focus(); return; }
    const name = input.value.trim(), ok = await act(async () => { if (kind === 'plan') return t('plan_items').add({ title: brief(name, 200), date: day, minutes: 30 }); if (kind === 'thought') { const d = new Date(), r = await t('thoughts').add({ text: name, date: day, at: day === today() ? clock(d.getHours() * 60 + d.getMinutes()) : null }); await photos.commit(r.id); return r; } const r = await t('tasks').add({ title: name, inbox: kind === 'idea' ? 1 : 0 }); await photos.commit(r.id); return r; });
    if (ok) { el.close(); toast({ idea: 'Записано во входящие', plan: 'Добавлено в план', task: 'Дело добавлено', thought: 'Мысль записана' }[kind]); }
  } }, input, chips, note, shots, h('footer', { style: { marginTop: 0 } }, h('button.btn.primary', 'Добавить'))));
  pasteTo(el, photos);
  input.focus();
}
