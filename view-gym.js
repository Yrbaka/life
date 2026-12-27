// Зал: программа тренировок, рабочие веса и рекорды, рацион и питание.
import { S, h, btn, ib, icon, tick, section, seg, form, ask, dialog, menu, today, addDays, short, near, toast, plural, bar, dur, WD, weekday, areaField } from './ui.js';
import { pick } from './media.js';
import { weightForm } from './pings.js';
import { api, t, act, removeRow } from './api.js';
import { plot } from './plot.js';

const seg3 = (...a) => { const el = seg(...a); el.classList.add('noic'); return el; };
const num = (n, d = 1) => new Intl.NumberFormat('ru', { maximumFractionDigits: d }).format(n);
const tabs = (cur) => seg3([{ value: 'plan', label: 'Тренировки', ic: 'calendar-days' }, { value: 'strength', label: 'Веса и рекорды', ic: 'trophy' }, { value: 'food', label: 'Питание', ic: 'utensils' }], cur, (v) => { location.hash = `#/gym/${v}`; });

// ---------- силовые ----------
// Расчётный максимум по формуле Эпли. На большом числе повторов она врёт, поэтому считаем до 12.
const est = (s) => (s.reps === 1 ? s.weight : s.weight * (1 + Math.min(s.reps, 12) / 30));
const by = { max: (s) => s.weight, est, reps: (s) => s.reps };
let how = 'max';
function best(sets, f) { const days = {}; for (const s of sets) if (!days[s.date] || f(s) > f(days[s.date])) days[s.date] = s; return Object.values(days).sort((a, b) => (a.date < b.date ? -1 : 1)); }
const say = (s) => (s.weight ? `${num(s.weight)} кг × ${s.reps}` : plural(s.reps, 'повтор', 'повтора', 'повторов'));

const WORK = [{ name: 'work', label: 'Рабочий вес, кг', type: 'number', half: true, min: 0, max: 1000 }, { name: 'work_times', label: 'Подходов', type: 'number', half: true, min: 1, max: 50, step: 1 }, { name: 'work_reps', label: 'Повторов', type: 'number', half: true, min: 1, max: 1000, step: 1 }];
const liftForm = (row, done) => form({ title: row ? row.title : 'Новое упражнение', value: row || {}, fields: [{ name: 'title', label: 'Название', required: true, placeholder: 'Жим лёжа' }, ...WORK, row && { name: 'archived', label: 'Убрать в архив (записи останутся)', type: 'check' }].filter(Boolean),
  save: async (v) => { const l = row ? await t('lifts').set(row.id, v) : await t('lifts').add(v); if (done) await done(l); await refreshNotes(l.id); await S.refresh(); }, remove: row && (async () => { if (await ask('Удалить упражнение?', 'Все его подходы тоже удалятся.', 'Удалить')) { await act(() => t('lifts').del(row.id)); location.hash = '#/gym/strength'; } }) });
// Рабочий вес: свой или из последней тренировки
const working = (l, sets) => { const last = sets.at(-1); return l.work != null ? { weight: l.work, times: l.work_times, reps: l.work_reps, own: true } : last ? { weight: last.weight, times: last.times, reps: last.reps } : null; };
const sayWork = (w) => (w ? [w.weight ? `${num(w.weight)} кг` : 'свой вес', w.times && w.reps ? `${w.times} × ${w.reps}` : ''].filter(Boolean).join(', ') : 'вес не указан');
// В календаре рядом с тренировкой стоят упражнения с весами: обновляем их, когда вес поменялся
async function refreshNotes(lift) { const links = await t('workout_lifts').list(); for (const w of new Set(links.filter((x) => x.lift_id === lift).map((x) => x.workout_id))) await api(`workout-event/${w}`, 'PUT', {}); }
const recordForm = (lift, sets) => form({ title: `Рекорд: ${lift.title}`, value: { date: today(), reps: 1 }, action: 'Записать', fields: [{ name: 'weight', label: 'Вес, кг', type: 'number', half: true, min: 0, max: 1000, required: true }, { name: 'reps', label: 'Повторов', type: 'number', half: true, min: 1, max: 1000, step: 1, required: true }, { name: 'date', label: 'Когда', type: 'date', required: true }],
  save: async (v) => { const w = Number(String(v.weight).replace(',', '.')), top = Math.max(0, ...sets.map((s) => s.weight)); await t('sets').add({ lift_id: lift.id, weight: w, reps: v.reps, times: 1, date: v.date }); await S.refresh(); toast(w > top || !sets.length ? `Рекорд записан: ${num(w)} кг` : `Записано. Рекорд остаётся ${num(top)} кг`); } });
function setForm(lift, sets, row) {
  const last = sets.at(-1), top = Math.max(0, ...sets.map((s) => s.weight));
  form({ title: row ? 'Подход' : lift.title, value: row || { date: today(), weight: lift.work ?? last?.weight ?? null, reps: lift.work_reps ?? last?.reps ?? 8, times: lift.work_times ?? last?.times ?? 3 }, action: row ? 'Сохранить' : 'Записать', fields: [
    { name: 'weight', label: 'Вес, кг (0, если свой)', type: 'number', half: true, min: 0, max: 1000 }, { name: 'reps', label: 'Повторов', type: 'number', half: true, min: 1, max: 1000, step: 1, required: true },
    { name: 'times', label: 'Таких подходов', type: 'number', half: true, min: 1, max: 50, step: 1, required: true }, { name: 'date', label: 'День', type: 'date', half: true, required: true },
  ], save: async (v) => { v.weight = v.weight ? Number(String(v.weight).replace(',', '.')) : 0; if (row) await t('sets').set(row.id, v); else await t('sets').add({ lift_id: lift.id, ...v }); await S.refresh(); if (!row && sets.length && v.weight > top) toast(`Новый рекорд: ${num(v.weight)} кг`); }, remove: row && (() => removeRow('sets', row.id, 'Подход удалён')) });
}
function change(days, f) { if (days.length < 2) return null; const from = addDays(today(), -90), base = days.findLast((s) => s.date <= from) || days[0], d = f(days.at(-1)) - f(base); return { d, since: base.date }; }

async function strengthView(id) {
  const lifts = await t('lifts').list(), sets = (await t('sets').list()).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id)), of = (l) => sets.filter((s) => s.lift_id === l.id);
  const lift = id && lifts.find((l) => l.id === Number(id));
  if (lift) {
    const mine = of(lift), body = mine.length > 0 && mine.every((s) => !s.weight), f = body ? by.reps : by[how], days = best(mine, f), groups = [...new Set(mine.map((s) => s.date))].reverse(), top = mine.length && mine.reduce((a, b) => (f(b) > f(a) ? b : a));
    return h('div', h('div.head', ib('chevron-left', 'Все упражнения', () => { location.hash = '#/gym/strength'; }), h('h1', lift.title), btn('Записать подход', () => setForm(lift, mine), { ic: 'plus', kind: 'primary' }), btn('Рекорд', () => recordForm(lift, mine), { ic: 'trophy' }), btn('Изменить', () => liftForm(lift), { ic: 'pencil', kind: 'plain' })),
      mine.length ? [h('div.tiles', h('div', h('b', sayWork(working(lift, mine))), h('span.muted', lift.work != null ? 'рабочий вес' : 'в прошлый раз')), h('div', h('b', say(top)), h('span.muted', `рекорд, ${near(top.date)}`)), !body && h('div', h('b', `${num(Math.max(...mine.map(est)))} кг`), h('span.muted', 'расчётный максимум на раз')), h('div', h('b', groups.length), h('span.muted', 'тренировок'))),
        section('Как меняется', !body && seg([{ value: 'max', label: 'Рабочий вес' }, { value: 'est', label: 'Расчётный максимум' }], how, (v) => { how = v; S.refresh(); }), plot(days.map((s) => ({ date: s.date, value: f(s), note: how === 'est' && !body ? `${num(est(s))} кг, сделал ${say(s)}` : say(s) })), { unit: body ? 'раз' : 'кг', label: lift.title, height: 300 }), how === 'est' && !body && h('p.muted.small', 'Сколько ты, вероятно, поднял бы один раз. Считается по весу и повторам, это прикидка, а не повод проверять без страховки.')),
        section('Тренировки', null, h('div.cards', groups.slice(0, 60).map((d) => h('div.card', h('h3', near(d)), mine.filter((s) => s.date === d).map((s) => h('button.li.wide', { type: 'button', onclick: () => setForm(lift, mine, s) }, h('span.grow.num', say(s)), h('span.muted.num', `${s.times} подх.`)))))))] : h('p.empty', 'Запиши первый подход, и здесь появится график.'));
  }
  const live = lifts.filter((l) => !l.archived), old = lifts.filter((l) => l.archived), starter = ['Жим лёжа', 'Присед', 'Становая тяга', 'Подтягивания', 'Жим стоя'].filter((n) => !lifts.some((l) => l.title === n));
  const card = (l) => { const mine = of(l), body = mine.length && mine.every((s) => !s.weight), f = body ? by.reps : by.max, days = best(mine, f), c = change(days, f), top = days.length && days.reduce((a, b) => (f(b) > f(a) ? b : a));
    return h('div.card', h('div.row', h('a.grow.cardlink', { href: `#/gym/lift/${l.id}` }, h('h3', l.title)), btn('Подход', () => setForm(l, mine), { ic: 'plus' })), top ? [h('p', h('strong.lead.num', say(top)), c && c.d !== 0 && h('span', { class: c.d > 0 ? 'resttext num' : 'muted num' }, `  ${c.d > 0 ? '+' : '−'}${num(Math.abs(c.d))} ${body ? 'повт.' : 'кг'} с ${short(c.since)}`)), days.length > 1 && plot(days.map((s) => ({ date: s.date, value: f(s), note: say(s) })), { unit: body ? 'раз' : 'кг', label: l.title, height: 170 })] : h('p.empty', 'Подходов пока нет.')); };
  const topOf = (l) => { const m = of(l), f = m.length && m.every((s) => !s.weight) ? by.reps : by.max; return m.length ? m.reduce((a, b) => (f(b) > f(a) ? b : a)) : null; };
  const table = live.length > 0 && h('table.weights', h('thead', h('tr', h('th', 'Упражнение'), h('th', 'Рабочий вес'), h('th', 'Рекорд'), h('th'))), h('tbody', live.map((l) => { const m = of(l), w = working(l, m), top = topOf(l); return h('tr', h('td', h('a', { href: `#/gym/lift/${l.id}` }, l.title)), h('td', h('button.val', { type: 'button', 'data-f': `w${l.id}`, 'aria-label': `Рабочий вес: ${l.title}`, onclick: () => liftForm(l) }, h('span', h('b.num', w ? (w.weight ? `${num(w.weight)} кг` : 'свой вес') : 'Указать'), w?.times && w?.reps && h('small.num.muted', ` ${w.times} × ${w.reps}`)), w && !w.own && h('small.muted', 'с прошлой тренировки'))), h('td', h('button.val', { type: 'button', 'aria-label': `Рекорд: ${l.title}`, onclick: () => (m.length ? (location.hash = `#/gym/lift/${l.id}`) : recordForm(l, m)) }, h('span', h('b.num', top ? say(top) : 'Записать')), top && h('small.muted', near(top.date)))), h('td', btn('Подход', () => setForm(l, m), { ic: 'plus' }), ib('trophy', `Новый рекорд: ${l.title}`, () => recordForm(l, m)))); })));
  return h('div', h('div.head', h('h1', 'Зал'), tabs('strength'), btn('Упражнение', () => liftForm(), { ic: 'plus', kind: 'primary' })),
    live.length ? [table, section('Графики', null, h('div.cards.big', live.filter((l) => new Set(of(l).map((s) => s.date)).size > 1).map(card)), !live.some((l) => new Set(of(l).map((s) => s.date)).size > 1) && h('p.empty', 'Появятся, когда у упражнения будет хотя бы две тренировки.'))] : h('p.empty', 'Добавь упражнения, за которыми хочешь следить. Можно выбрать из готовых.'),
    starter.length > 0 && live.length < 3 && h('div.chips', { style: { marginTop: '16px' } }, starter.map((n) => h('button.chip', { type: 'button', onclick: () => act(() => t('lifts').add({ title: n })) }, icon('plus'), n))),
    old.length > 0 && h('details', { style: { marginTop: '28px' } }, h('summary.muted', `В архиве: ${old.length}`), old.map((l) => h('a.li', { href: `#/gym/lift/${l.id}`, style: { textDecoration: 'none' } }, l.title))));
}

// ---------- тренировки по дням ----------
const days = (w) => w.weekdays.split(',').filter(Boolean).map((d) => WD[d]).join(', ');
async function workoutForm(row) {
  const lifts = (await t('lifts').list()).filter((l) => !l.archived), links = row ? await t('workout_lifts').list({ workout_id: row.id }) : [], sport = S.areas.find((a) => a.icon === 'dumbbell') || S.areas.find((a) => /спорт|зал/i.test(a.name));
  let picked = links.map((x) => x.lift_id).filter((x) => lifts.some((l) => l.id === x));
  const box = h('div'), fresh = h('input', { placeholder: 'Новое упражнение', 'aria-label': 'Новое упражнение', maxlength: 200 });
  const add = async () => { const name = fresh.value.trim(); if (!name) return; const l = lifts.find((x) => x.title.toLowerCase() === name.toLowerCase()) || await t('lifts').add({ title: name }); if (!lifts.includes(l)) lifts.push(l); if (!picked.includes(l.id)) picked.push(l.id); fresh.value = ''; draw(); fresh.focus(); };
  fresh.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  const move = (i, n) => { [picked[i], picked[i + n]] = [picked[i + n], picked[i]]; draw(); };
  const draw = () => { const rest = lifts.filter((l) => !picked.includes(l.id)); box.replaceChildren(...picked.map((id, i) => h('div.li', h('span.grow', lifts.find((l) => l.id === id).title), i > 0 && ib('arrow-up', 'Выше', () => move(i, -1)), i < picked.length - 1 && ib('arrow-down', 'Ниже', () => move(i, 1)), ib('x', 'Убрать', () => { picked = picked.filter((x) => x !== id); draw(); }))), h('div.row', { style: { margin: '8px 0' } }, fresh, btn('Добавить', add)), ...(rest.length ? [h('div.chips', rest.map((l) => h('button.chip', { type: 'button', onclick: () => { picked.push(l.id); draw(); } }, icon('plus'), l.title)))] : [])); };
  draw();
  const el = form({ title: row ? 'Тренировка' : 'Новая тренировка', value: row || { minutes: 60, start: '18:00', area_id: sport?.id }, fields: [
    { name: 'title', label: 'Название', required: true, placeholder: 'Грудь и трицепс' }, { name: 'weekdays', label: 'По каким дням', type: 'weekdays' }, { name: 'start', label: 'Во сколько', type: 'time', half: true }, { name: 'minutes', label: 'Сколько минут', type: 'number', half: true, min: 5, max: 600, step: 5 },
    { name: '_l', label: 'Упражнения', type: 'custom', spread: true, make: () => ({ el: box, get: () => ({}) }) }, { name: 'note', label: 'Заметка', type: 'textarea' }, areaField(),
  ], save: async (v) => {
    if (fresh.value.trim()) await add();
    v.minutes ||= 60;
    const w = row ? await t('workouts').set(row.id, v) : await t('workouts').add(v);
    for (const x of links) if (!picked.includes(x.lift_id)) await t('workout_lifts').del(x.id);
    for (const [i, id] of picked.entries()) { const x = links.find((y) => y.lift_id === id); if (!x) await t('workout_lifts').add({ workout_id: w.id, lift_id: id, sort: i }); else if (x.sort !== i) await t('workout_lifts').set(x.id, { sort: i }); }
    await api(`workout-event/${w.id}`, 'PUT', v.weekdays ? {} : { on: false }); await S.refresh();
  }, remove: row && (async () => { if (await ask('Удалить тренировку?', 'Записанные подходы и рекорды останутся. Из календаря исчезнут будущие дни.', 'Удалить')) act(async () => { await api(`workout-event/${row.id}`, 'PUT', { on: false }); await t('workouts').del(row.id); }); }) });
  el.classList.add('wide');
}
// Запись всей тренировки сразу: веса уже подставлены, остаётся поправить
function logForm(w, own, sets) {
  const lines = own.map((l) => { const m = sets.filter((s) => s.lift_id === l.id), k = working(l, m) || {}, f = (v, label, max, step) => h('input', { type: 'number', inputmode: 'decimal', placeholder: step === 1 ? '' : 'свой', min: step === 1 ? 1 : 0, max, step: step || 'any', value: v ?? '', 'aria-label': `${label}: ${l.title}` }), x = { l, on: h('input', { type: 'checkbox', checked: true, 'aria-label': l.title }), kg: f(k.weight, 'Вес', 1000), times: f(k.times ?? 3, 'Подходов', 50, 1), reps: f(k.reps ?? 8, 'Повторов', 1000, 1), top: Math.max(0, ...m.map((s) => s.weight)) }; x.on.addEventListener('change', () => { for (const e of [x.kg, x.times, x.reps]) e.disabled = !x.on.checked; }); return x; });
  let date = today(); const when = h('input', { type: 'date', value: date, max: today(), 'aria-label': 'День', onchange: () => { date = when.value || today(); } }), up = h('input', { type: 'checkbox', checked: true });
  const el = dialog(w.title, h('form', { onsubmit: async (e) => { e.preventDefault(); const list = lines.filter((x) => x.on.checked); if (!list.length) { toast('Отметь хотя бы одно упражнение'); return; } el.close(); const best = []; await act(async () => {
    for (const { l, kg, times, reps, top } of list) { const v = { weight: Number(kg.value) || 0, times: Number(times.value) || 1, reps: Number(reps.value) || 1 }; await t('sets').add({ lift_id: l.id, date, ...v }); if (top && v.weight > top) best.push(`${l.title} ${num(v.weight)} кг`); if (up.checked && (l.work !== v.weight || l.work_reps !== v.reps || l.work_times !== v.times)) { await t('lifts').set(l.id, { work: v.weight, work_reps: v.reps, work_times: v.times }); await refreshNotes(l.id); } }
    // Галочка в плане этого дня ставится сама
    const d = await api(`day/${date}`), ev = d.events.find((x) => x.id === w.event_id), it = d.items.find((x) => x.title === w.title);
    if (ev && !ev.done) await api(`event-done/${ev.id}/${date}`, 'PUT', { done: true }); else if (it && !it.done) await t('plan_items').set(it.id, { done: 1 });
  }); toast(best.length ? `Новый рекорд: ${best.join(', ')}` : 'Тренировка записана'); } },
    h('div.logs', h('div.loghead.muted.small', h('span'), h('span', 'Упражнение'), h('span', 'Вес, кг'), h('span', 'Подх.'), h('span', 'Повт.')), lines.map((x) => h('div.log', x.on, h('span', x.l.title), x.kg, x.times, x.reps))),
    h('label.check', { style: { marginTop: '10px' } }, up, 'Запомнить эти веса как рабочие'), h('div.row', when), h('footer', h('button.btn.primary', 'Записать'))), { cls: 'wide' });
}
async function planView() {
  const [all, links, lifts, raw] = await Promise.all([t('workouts').list(), t('workout_lifts').list(), t('lifts').list(), t('sets').list()]), sets = raw.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id)), now = weekday(today());
  const first = (w) => { const d = w.weekdays.split(',').filter(Boolean).map(Number); return d.length ? Math.min(...d) : 9; }, list = [...all].sort((a, b) => first(a) - first(b) || (a.start || '').localeCompare(b.start || ''));
  const on = (w) => !!w.event_id, toCal = (w) => act(async () => { const r = await api(`workout-event/${w.id}`, 'PUT', { on: true }); toast(`В календаре и в плане дня: ${days(w)}${w.start ? `, ${w.start}` : ''}`); return r; });
  const toDay = (w) => act(async () => { const d = await api(`day/${today()}`); if (d.items.some((x) => x.title === w.title && !x.done) || d.events.some((x) => x.id === w.event_id)) { toast('Уже есть в плане на сегодня'); return; } const p = await t('plan_items').add({ title: w.title, area_id: w.area_id, minutes: w.minutes, date: today(), at: null }); toast('Добавлено в план на сегодня', () => act(() => t('plan_items').del(p.id))); });
  const card = (w) => { const own = links.filter((x) => x.workout_id === w.id).map((x) => lifts.find((l) => l.id === x.lift_id)).filter(Boolean), isNow = w.weekdays.split(',').includes(String(now));
    return h('div.card.workout', { class: isNow ? 'now' : '' }, h('div.row', h('div.grow', h('h3', w.title), h('p.muted.small.num', [days(w) || 'дни не выбраны', w.start, dur(w.minutes)].filter(Boolean).join(', '))), isNow && h('span.pill', 'сегодня'), ib('pencil', `Изменить: ${w.title}`, () => workoutForm(w))),
      own.length ? h('div', own.map((l) => h('button.li.wide', { type: 'button', onclick: () => liftForm(l) }, h('span.grow', l.title), h('span.num', { class: working(l, sets.filter((s) => s.lift_id === l.id)) ? '' : 'muted' }, sayWork(working(l, sets.filter((s) => s.lift_id === l.id))))))) : h('p.empty', 'Добавь упражнения через карандаш.'), w.note && h('p.muted.small.pre', w.note),
      h('div.row.wrap.acts', own.length > 0 && btn('Записать', () => logForm(w, own, sets), { ic: 'check', kind: 'primary' }), on(w) ? btn('В календаре', () => menu(w.title, [{ ic: 'calendar-days', label: 'Открыть календарь', run: () => { location.hash = '#/calendar'; } }, { ic: 'calendar-x', label: 'Убрать из календаря', danger: true, run: () => act(() => api(`workout-event/${w.id}`, 'PUT', { on: false })) }]), { ic: 'check', kind: 'plain' }) : btn('В календарь', () => (w.weekdays ? toCal(w) : workoutForm(w)), { ic: 'calendar-plus' }), !(on(w) && isNow) && btn('В план на сегодня', () => toDay(w), { ic: 'sun', kind: 'plain' }))); };
  return h('div', h('div.head', h('h1', 'Зал'), tabs('plan'), btn('Тренировка', () => workoutForm(), { ic: 'plus', kind: 'primary' })),
    list.length ? [h('div.gymweek', WD.map((d, i) => { const own = list.filter((w) => w.weekdays.split(',').includes(String(i))); return h('div', { class: i === now ? 'now' : '' }, h('small', d), own.length ? own.map((w) => h('span', h('b', w.title), w.start && h('small.num', w.start))) : h('span.muted', 'отдых')); })), h('div.cards.big', list.map(card))]
      : h('div', h('p.empty', 'Запиши свою программу: какие дни, во сколько и какие упражнения. Потом она одной кнопкой встанет в календарь и в план дня.'), btn('Добавить первую тренировку', () => workoutForm(), { ic: 'plus' })));
}

// ---------- питание ----------
let day = null;
const kcalOf = (x) => (x.kcal || (x.p || 0) * 4 + (x.f || 0) * 9 + (x.c || 0) * 4);
const total = (list) => { const s = { kcal: 0, p: 0, f: 0, c: 0 }; for (const m of list) { const k = m.grams / 100; s.kcal += kcalOf(m) * k; s.p += (m.p || 0) * k; s.f += (m.f || 0) * k; s.c += (m.c || 0) * k; } return s; };
const ROWS = [['kcal', 'Калории', 'ккал'], ['p', 'Белки', 'г'], ['f', 'Жиры', 'г'], ['c', 'Углеводы', 'г']];
const targets = () => { const s = S.settings; return s.b_kcal ? { kcal: +s.b_kcal, p: +s.b_p || 0, f: +s.b_f || 0, c: +s.b_c || 0 } : null; };

// Миффлин – Сан-Жеор и активность. Снижение мягкое и не ниже основного обмена.
export function norm({ sex, age, height, weight, active, goal }) {
  const base = 10 * weight + 6.25 * height - 5 * age + (sex === 'f' ? -161 : 5), bmi = weight / (height / 100) ** 2;
  const slim = goal === 'cut' && age >= 18 && bmi >= 20, k = goal === 'bulk' ? 1.1 : slim ? 0.85 : 1;
  const kcal = Math.round(Math.max(base * active * k, base * 1.1) / 10) * 10, p = Math.round(weight * (slim ? 2 : 1.8)), f = Math.round(weight * 0.9);
  return { kcal, p, f, c: Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4)), refused: goal === 'cut' && !slim };
}
function calcForm() {
  const s = S.settings, out = h('div.warn');
  form({ title: 'Расчёт нормы', action: 'Поставить нормой', value: { sex: s.b_sex, age: s.b_age, height: s.b_height, weight: s.b_weight, active: s.b_active, goal: s.b_goal }, fields: [
    { name: 'sex', label: 'Пол', type: 'select', half: true, options: [['m', 'Мужской'], ['f', 'Женский']] }, { name: 'age', label: 'Возраст', type: 'number', half: true, min: 12, max: 100, step: 1, required: true },
    { name: 'height', label: 'Рост, см', type: 'number', half: true, min: 120, max: 230, required: true }, { name: 'weight', label: 'Вес, кг', type: 'number', half: true, min: 30, max: 300, required: true },
    { name: 'active', label: 'Активность', type: 'select', options: [['1.2', 'Сижу, без тренировок'], ['1.375', '1–3 тренировки в неделю'], ['1.55', '3–5 тренировок в неделю'], ['1.725', '6–7 тренировок в неделю']] },
    { name: 'goal', label: 'Цель', type: 'select', options: [['keep', 'Держать вес'], ['bulk', 'Набирать массу'], ['cut', 'Плавно снижать вес']] },
    { name: '_out', type: 'custom', spread: true, make: () => ({ el: out, get: () => ({}), sync: (v) => { const a = read(v); if (!a) { out.replaceChildren(h('p.muted', 'Заполни поля, и здесь появится норма.')); return; } const n = norm(a); out.replaceChildren(h('p', h('strong', `${num(n.kcal)} ккал`), `: белки ${n.p} г, жиры ${n.f} г, углеводы ${n.c} г`), !n.refused ? '' : h('p.small', 'Для снижения веса здесь нужен врач или диетолог: до 18 лет или при невысоком весе дефицит может навредить. Показал норму для поддержания.')); } }) },
  ], save: async (v) => { const a = read(v); if (!a) throw new Error('Проверь рост, вес и возраст'); const n = norm(a); await api('settings', 'PATCH', { b_sex: v.sex, b_age: v.age, b_height: v.height, b_weight: v.weight, b_active: v.active, b_goal: v.goal, b_kcal: n.kcal, b_p: n.p, b_f: n.f, b_c: n.c }); await S.refresh(); toast('Норма сохранена'); } });
}
const read = (v) => { const a = { sex: v.sex, goal: v.goal, active: Number(v.active), age: Number(v.age), height: Number(String(v.height || '').replace(',', '.')), weight: Number(String(v.weight || '').replace(',', '.')) }; return a.age >= 12 && a.age <= 100 && a.height >= 120 && a.height <= 230 && a.weight >= 30 && a.weight <= 300 ? a : null; };
const handForm = () => { const g = targets() || {}; form({ title: 'Норма на день', value: { kcal: g.kcal, p: g.p || null, f: g.f || null, c: g.c || null }, fields: ROWS.map(([k, l, u]) => ({ name: k, label: `${l}, ${u}`, type: 'number', half: true, min: k === 'kcal' ? 1200 : 0, max: 10000, step: 1, required: k === 'kcal' })), save: async (v) => { await api('settings', 'PATCH', Object.fromEntries(ROWS.map(([k]) => [`b_${k}`, v[k] ?? '']))); await S.refresh(); } }); };

const N = (v) => (v == null || v === '' ? null : Number(String(v).replace(',', '.')));
const LABEL = { kcal: 'Калории, ккал', p: 'Белки, г', f: 'Жиры, г', c: 'Углеводы, г' };
const macros = ['kcal', 'p', 'f', 'c'].map((k) => ({ name: k, label: LABEL[k], type: 'number', half: true, min: 0, max: 20000 }));
const hintField = (text) => ({ name: '_h', type: 'custom', spread: true, make: () => ({ el: h('p.muted.small', text), get: () => ({}) }) });
const nums = (v) => ({ ...v, ...Object.fromEntries(['kcal', 'p', 'f', 'c'].map((k) => [k, N(v[k])])) });
const about = (x) => [`${num(x.kcal, 0)} ккал`, x.p > 0 && `Б ${num(x.p, 0)}`, x.f > 0 && `Ж ${num(x.f, 0)}`, x.c > 0 && `У ${num(x.c, 0)}`].filter(Boolean).join(', ');
const some = (v) => { if (!v.kcal && !v.p && !v.f && !v.c) throw new Error('Укажи хотя бы калории'); };

// Блюдо для быстрых записей: цифры на 100 г, как на упаковке
const foodForm = (row) => form({ title: row ? 'Блюдо' : 'Новое блюдо', value: row || { grams: 100 }, fields: [{ name: 'title', label: 'Название', required: true, placeholder: 'Гречка с курицей' }, { name: 'grams', label: 'Обычная порция, г', type: 'number', min: 1, max: 5000, step: 1, required: true }, hintField('На 100 г, как на упаковке. Калории посчитаются сами, если их не указать.'), ...macros], save: async (v) => { v = nums(v); some(v); if (row) await t('foods').set(row.id, v); else await t('foods').add(v); await S.refresh(); }, remove: row && (() => removeRow('foods', row.id, 'Блюдо удалено')) });
// Запись о еде. Либо сразу на всю порцию, либо на 100 г и граммы
function mealForm(date, row, food) {
  const per = row ? !row.whole : !!food, out = h('p.lead.num'), v0 = row ? { ...row, per } : food ? { title: food.title, grams: food.grams, kcal: food.kcal || null, p: food.p, f: food.f, c: food.c, date, per } : { date, grams: 200, per: 0 };
  form({ title: row ? 'Изменить запись' : 'Что съел', value: v0, action: row ? 'Сохранить' : 'Записать', fields: [
    { name: 'title', label: 'Название', required: true, placeholder: 'Овсянка с бананом' }, ...macros, { name: 'per', label: 'Это цифры на 100 г, а порция другая', type: 'check' }, { name: 'grams', label: 'Сколько грамм съел', type: 'number', half: true, min: 1, max: 5000, step: 1, show: (v) => v.per }, { name: 'date', label: 'День', type: 'date', half: true, required: true },
    { name: '_out', type: 'custom', spread: true, make: () => ({ el: out, get: () => ({}), sync: (v) => { out.textContent = about(total([{ ...nums(v), grams: v.per ? Number(v.grams) || 0 : 100 }])); } }) },
    !food && { name: 'keep', label: 'Запомнить, чтобы записывать в одно нажатие', type: 'check', show: (v) => v.per },
  ].filter(Boolean), save: async (raw) => { const { keep, per: by100, ...v } = nums(raw); some(v); v.whole = by100 ? 0 : 1; if (!by100) v.grams = 100; if (row) await t('meals').set(row.id, v); else await t('meals').add(v); if (keep && by100) await t('foods').add({ title: v.title, grams: v.grams, p: v.p, f: v.f, c: v.c, kcal: v.kcal }); await S.refresh(); }, remove: row && (() => removeRow('meals', row.id, 'Запись удалена')) });
}
// Приём пищи в рационе
const dietForm = (row, sort = 0) => form({ title: row ? 'Приём пищи' : 'Новый приём пищи', value: row || {}, fields: [{ name: 'title', label: 'Название', required: true, half: true, placeholder: 'Завтрак' }, { name: 'hint', label: 'Когда', half: true, placeholder: 'за 2 часа до зала' }, { name: 'text', label: 'Что едим', type: 'textarea', placeholder: 'Гречка (200 г) + курица (150 г)' }, ...macros],
  save: async (v) => { v = nums(v); some(v); if (row) await t('diet').set(row.id, v); else await t('diet').add({ ...v, sort }); await S.refresh(); }, remove: row && (() => removeRow('diet', row.id, 'Убрано из рациона')) });
async function loadDiet() {
  const [file] = await pick({ accept: '.json,application/json', many: false }); if (!file) return;
  await act(async () => {
    let x; try { x = JSON.parse(await file.text()); } catch { throw new Error('Не получилось прочитать файл'); }
    if (!Array.isArray(x?.life_diet) || !x.life_diet.length || x.life_diet.length > 30) throw new Error('В этом файле нет рациона LIFE');
    const old = await t('diet').list(); if (old.length && !await ask('Заменить рацион?', 'Прежний рацион заменится новым. Записи в дневнике останутся.', 'Заменить')) return;
    const made = []; for (const [i, m] of x.life_diet.entries()) made.push(await t('diet').add({ title: m.title, hint: m.hint, text: m.text, kcal: m.kcal, p: m.p, f: m.f, c: m.c, sort: i }));
    for (const m of old) await t('diet').del(m.id);
    if (x.norm?.kcal >= 1200 && (!targets() || await ask('Поставить норму из файла?', `${num(x.norm.kcal, 0)} ккал в день вместо ${num(targets().kcal, 0)}.`, 'Поставить'))) await api('settings', 'PATCH', { b_kcal: x.norm.kcal, b_p: x.norm.p ?? '', b_f: x.norm.f ?? '', b_c: x.norm.c ?? '' });
    toast(`Рацион загружен: ${plural(made.length, 'приём', 'приёма', 'приёмов')} пищи`);
  });
}
async function foodView() {
  const d = day || today(), [all, foodsRaw, diet, weights] = await Promise.all([t('meals').list(), t('foods').list(), t('diet').list(), api('weights')]), foods = foodsRaw.sort((a, b) => a.title.localeCompare(b.title, 'ru')), mine = all.filter((m) => m.date === d), sum = total(mine), goal = targets(), extra = mine.filter((m) => !diet.some((x) => x.id === m.diet_id)), plan = total(diet.map((x) => ({ ...x, grams: 100 })));
  const go = (n) => { day = addDays(d, n); if (day === today()) day = null; S.refresh(); }, week = [...new Set(all.filter((m) => m.date > addDays(d, -7) && m.date <= d).map((m) => m.date))], eaten = diet.filter((x) => mine.some((m) => m.diet_id === x.id)).length;
  const pickFood = () => { if (!foods.length) { mealForm(d); return; } const find = h('input', { placeholder: 'Найти блюдо', 'aria-label': 'Найти блюдо' }), box = h('div'), el = dialog('Что съел', h('div', find, box, h('footer', btn('Другое', () => { el.close(); mealForm(d); }, { ic: 'plus', kind: 'primary' })))); const draw = () => box.replaceChildren(...foods.filter((f) => f.title.toLowerCase().includes(find.value.trim().toLowerCase())).slice(0, 40).map((f) => h('button.li.wide', { type: 'button', onclick: () => { el.close(); mealForm(d, null, f); } }, h('span.grow', f.title), h('span.muted.num.small', `${num(kcalOf(f), 0)} ккал на 100 г`)))); find.addEventListener('input', draw); draw(); };
  const tile = ([k, label, unit]) => { const aim = goal && goal[k], left = aim && aim - sum[k]; if ((k === 'f' || k === 'c') && !aim && !sum[k]) return null; return h('div', { class: `m-${k}` }, h('span.muted', label), h('p', h('b.num', num(sum[k], 0)), h('span.muted.num', aim ? ` из ${num(aim, 0)} ${unit}` : ` ${unit}`)), !!aim && bar(Math.min(100, Math.round(sum[k] / aim * 100))), !!aim && h('small.muted.num', left >= 0 ? `осталось ${num(left, 0)}` : `на ${num(-left, 0)} больше нормы`)); };
  const meal = (x) => { const got = mine.find((m) => m.diet_id === x.id); return h('div.dish', { class: got ? 'ate' : '' }, tick(got, `Съел: ${x.title}`, () => act(() => api(`eat/${x.id}/${d}`, 'PUT', { done: !got })), { 'data-f': `d${x.id}` }), h('button.main', { type: 'button', onclick: () => (got ? mealForm(d, got) : dietForm(x)) }, h('span.t', x.title, x.hint && h('small.muted', `  ${x.hint}`)), h('span.s.pre', got?.note || x.text)), h('span.nut.num', h('b', `${num(kcalOf(got || x), 0)} ккал`), (got || x).p > 0 && h('small.muted', `белка ${num((got || x).p, 0)} г`))); };
  return h('div', h('div.head', h('h1', 'Зал'), tabs('food'), btn('Записать еду', pickFood, { ic: 'plus', kind: 'primary' })),
    h('div.row', { style: { marginBottom: '14px' } }, h('strong', d === today() ? 'Сегодня' : near(d)), ib('chevron-left', 'Предыдущий день', () => go(-1), { 'data-f': 'prev' }), ib('chevron-right', 'Следующий день', () => go(1), { 'data-f': 'next' })),
    h('div.macros', ROWS.map(tile)),
    h('div.halves', { style: { marginTop: '26px' } },
      h('div', section('Мой рацион', h('div.row', diet.length > 0 && h('span.muted.num', `съедено ${eaten} из ${diet.length}`), diet.length > 0 && ib('ellipsis', 'Действия с рационом', () => menu('Рацион', [{ ic: 'pencil', label: 'Изменить приёмы пищи', run: () => editDiet(diet) }, { ic: 'target', label: `Сделать нормой: ${num(plan.kcal, 0)} ккал`, run: () => act(async () => { if (plan.kcal < 1200) throw new Error('Меньше 1200 ккал в день нормой не ставлю: это слишком мало. Проверь цифры.'); await api('settings', 'PATCH', { b_kcal: Math.round(plan.kcal), b_p: Math.round(plan.p) || '', b_f: Math.round(plan.f) || '', b_c: Math.round(plan.c) || '' }); toast('Норма обновлена'); }) }, { ic: 'upload', label: 'Загрузить из файла', run: loadDiet }])), ib('plus', 'Добавить приём пищи', () => dietForm(null, diet.length))),
          diet.length ? [h('div', diet.map(meal)), h('p.muted.small.num', { style: { marginTop: '10px' } }, `Весь рацион: ${about(plan)}`)] : h('div', h('p.empty', 'Запиши, что ешь каждый день. Потом остаётся только ставить галочки, калории посчитаются сами.'), h('div.row.wrap', btn('Добавить приём пищи', () => dietForm(null, 0), { ic: 'plus' }), btn('Загрузить из файла', loadDiet, { ic: 'upload' })))),
        section(diet.length ? 'Кроме рациона' : 'Записано', null, extra.length ? extra.map((m) => h('button.li.wide', { type: 'button', onclick: () => mealForm(d, m) }, h('span.main', h('span.t', m.title), !m.whole && h('span.s.num', `${num(m.grams, 0)} г`)), h('span.num.muted', about(total([m]))))) : h('p.empty', diet.length ? 'Съел что-то ещё? Нажми «Записать еду».' : 'За этот день записей нет.'))),
      h('div', section('Вес', btn('Взвеситься', () => weightForm(d, weights.find((w) => w.date === d)?.value), { ic: 'scale' }), weights.length ? weights.length > 1 ? plot(weights.slice(-120), { unit: 'кг', label: 'Вес', height: 200 }) : h('p.lead.num', `${num(weights[0].value)} кг, ${near(weights[0].date)}`) : h('p.empty', 'После двух записей появится график.')),
        section('Норма на день', null, goal ? h('p.num', about(goal)) : h('p.empty', 'Можно рассчитать по росту и весу или вписать свою.'), week.length > 1 && h('p.muted.small.num', { style: { margin: '6px 0' } }, (() => { const w = total(all.filter((m) => week.includes(m.date))); return `В среднем за неделю: ${num(w.kcal / week.length, 0)} ккал, белка ${num(w.p / week.length, 0)} г (${plural(week.length, 'день', 'дня', 'дней')} с записями).`; })()), h('div.row.wrap', { style: { marginTop: '8px' } }, btn('Рассчитать', calcForm, { ic: 'target' }), btn('Вписать свою', handForm, { kind: 'plain' }))),
        section('Быстрые блюда', ib('plus', 'Новое блюдо', () => foodForm()), foods.length ? foods.map((f) => h('div.li', h('button.main', { type: 'button', onclick: () => foodForm(f) }, h('span.t', f.title), h('span.s.num', `на 100 г: ${about({ ...f, kcal: kcalOf(f) })}`)), ib('plus', `Записать: ${f.title}`, () => mealForm(d, null, f)))) : h('p.empty', 'То, что ешь не каждый день, но часто.')))),
    h('p.muted.small', 'Расчёт нормы сделан по формуле Миффлина – Сан-Жеора для взрослых. Это ориентир: при проблемах со здоровьем лучше спросить врача.'));
}
function editDiet(diet) { const el = dialog('Рацион', h('div', diet.map((x, i) => h('div.li', h('button.main', { type: 'button', onclick: () => { el.close(); dietForm(x); } }, h('span.t', x.title), h('span.s.num', about({ ...x, kcal: kcalOf(x) }))), i > 0 && ib('arrow-up', `Выше: ${x.title}`, () => { el.close(); act(() => Promise.all(diet.map((y, k) => t('diet').set(y.id, { sort: k === i ? i - 1 : k === i - 1 ? i : k })))); }), ib('trash-2', `Убрать: ${x.title}`, () => { el.close(); removeRow('diet', x.id, 'Убрано из рациона'); }))))); }
export const gymView = ([tab = 'plan', id]) => (tab === 'food' ? foodView() : tab === 'plan' ? planView() : strengthView(tab === 'lift' ? id : null));
