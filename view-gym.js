// Зал: силовые с графиком и питание с расчётом БЖУ.
import { S, h, btn, ib, icon, section, seg, form, ask, dialog, today, addDays, short, near, toast, plural, bar } from './ui.js';
import { api, t, act, removeRow } from './api.js';
import { plot } from './plot.js';

const num = (n, d = 1) => new Intl.NumberFormat('ru', { maximumFractionDigits: d }).format(n);
const tabs = (cur) => seg([{ value: 'strength', label: 'Силовые', ic: 'dumbbell' }, { value: 'food', label: 'Питание', ic: 'utensils' }], cur, (v) => { location.hash = `#/gym/${v}`; });

// ---------- силовые ----------
// Расчётный максимум по формуле Эпли. На большом числе повторов она врёт, поэтому считаем до 12.
const est = (s) => (s.reps === 1 ? s.weight : s.weight * (1 + Math.min(s.reps, 12) / 30));
const by = { max: (s) => s.weight, est, reps: (s) => s.reps };
let how = 'max';
function best(sets, f) { const days = {}; for (const s of sets) if (!days[s.date] || f(s) > f(days[s.date])) days[s.date] = s; return Object.values(days).sort((a, b) => (a.date < b.date ? -1 : 1)); }
const say = (s) => (s.weight ? `${num(s.weight)} кг × ${s.reps}` : plural(s.reps, 'повтор', 'повтора', 'повторов'));

const liftForm = (row) => form({ title: row ? 'Упражнение' : 'Новое упражнение', value: row || {}, fields: [{ name: 'title', label: 'Название', required: true, placeholder: 'Жим лёжа' }, row && { name: 'archived', label: 'Убрать в архив (записи останутся)', type: 'check' }].filter(Boolean),
  save: async (v) => { if (row) await t('lifts').set(row.id, v); else await t('lifts').add(v); await S.refresh(); }, remove: row && (async () => { if (await ask('Удалить упражнение?', 'Все его подходы тоже удалятся.', 'Удалить')) { await act(() => t('lifts').del(row.id)); location.hash = '#/gym/strength'; } }) });
function setForm(lift, sets, row) {
  const last = sets.at(-1), top = Math.max(0, ...sets.map((s) => s.weight));
  form({ title: row ? 'Подход' : lift.title, value: row || { date: today(), weight: last?.weight ?? null, reps: last?.reps ?? 8, times: last?.times ?? 3 }, action: row ? 'Сохранить' : 'Записать', fields: [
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
    return h('div', h('div.head', ib('chevron-left', 'Все упражнения', () => { location.hash = '#/gym/strength'; }), h('h1', lift.title), btn('Записать подход', () => setForm(lift, mine), { ic: 'plus', kind: 'primary' }), btn('Изменить', () => liftForm(lift), { ic: 'pencil', kind: 'plain' })),
      mine.length ? [h('div.tiles', h('div', h('b', say(top)), h('span.muted', `лучший результат, ${near(top.date)}`)), !body && h('div', h('b', `${num(Math.max(...mine.map(est)))} кг`), h('span.muted', 'расчётный максимум на раз')), h('div', h('b', groups.length), h('span.muted', 'тренировок'))),
        section('Как меняется', !body && seg([{ value: 'max', label: 'Рабочий вес' }, { value: 'est', label: 'Расчётный максимум' }], how, (v) => { how = v; S.refresh(); }), plot(days.map((s) => ({ date: s.date, value: f(s), note: how === 'est' && !body ? `${num(est(s))} кг, сделал ${say(s)}` : say(s) })), { unit: body ? 'раз' : 'кг', label: lift.title, height: 300 }), how === 'est' && !body && h('p.muted.small', 'Сколько ты, вероятно, поднял бы один раз. Считается по весу и повторам, это прикидка, а не повод проверять без страховки.')),
        section('Тренировки', null, h('div.cards', groups.slice(0, 60).map((d) => h('div.card', h('h3', near(d)), mine.filter((s) => s.date === d).map((s) => h('button.li.wide', { type: 'button', onclick: () => setForm(lift, mine, s) }, h('span.grow.num', say(s)), h('span.muted.num', `${s.times} подх.`)))))))] : h('p.empty', 'Запиши первый подход, и здесь появится график.'));
  }
  const live = lifts.filter((l) => !l.archived), old = lifts.filter((l) => l.archived), starter = ['Жим лёжа', 'Присед', 'Становая тяга', 'Подтягивания', 'Жим стоя'].filter((n) => !lifts.some((l) => l.title === n));
  const card = (l) => { const mine = of(l), body = mine.length && mine.every((s) => !s.weight), f = body ? by.reps : by.max, days = best(mine, f), c = change(days, f), top = days.length && days.reduce((a, b) => (f(b) > f(a) ? b : a));
    return h('div.card', h('div.row', h('a.grow.cardlink', { href: `#/gym/lift/${l.id}` }, h('h3', l.title)), btn('Подход', () => setForm(l, mine), { ic: 'plus' })), top ? [h('p', h('strong.lead.num', say(top)), c && c.d !== 0 && h('span', { class: c.d > 0 ? 'resttext num' : 'muted num' }, `  ${c.d > 0 ? '+' : '−'}${num(Math.abs(c.d))} ${body ? 'повт.' : 'кг'} с ${short(c.since)}`)), plot(days.map((s) => ({ date: s.date, value: f(s), note: say(s) })), { unit: body ? 'раз' : 'кг', label: l.title, height: 170 })] : h('p.empty', 'Подходов пока нет.')); };
  return h('div', h('div.head', h('h1', 'Зал'), tabs('strength'), btn('Упражнение', () => liftForm(), { ic: 'plus', kind: 'primary' })),
    live.length ? h('div.cards.big', live.map(card)) : h('p.empty', 'Добавь упражнения, за которыми хочешь следить. Можно выбрать из готовых.'),
    starter.length > 0 && live.length < 3 && h('div.chips', { style: { marginTop: '16px' } }, starter.map((n) => h('button.chip', { type: 'button', onclick: () => act(() => t('lifts').add({ title: n })) }, icon('plus'), n))),
    old.length > 0 && h('details', { style: { marginTop: '28px' } }, h('summary.muted', `В архиве: ${old.length}`), old.map((l) => h('a.li', { href: `#/gym/lift/${l.id}`, style: { textDecoration: 'none' } }, l.title))));
}

// ---------- питание ----------
let day = null;
const kcalOf = (x) => (x.kcal || (x.p || 0) * 4 + (x.f || 0) * 9 + (x.c || 0) * 4);
const total = (list) => { const s = { kcal: 0, p: 0, f: 0, c: 0 }; for (const m of list) { const k = m.grams / 100; s.kcal += kcalOf(m) * k; s.p += (m.p || 0) * k; s.f += (m.f || 0) * k; s.c += (m.c || 0) * k; } return s; };
const ROWS = [['kcal', 'Калории', 'ккал'], ['p', 'Белки', 'г'], ['f', 'Жиры', 'г'], ['c', 'Углеводы', 'г']];
const targets = () => { const s = S.settings; return s.b_kcal ? { kcal: +s.b_kcal, p: +s.b_p, f: +s.b_f, c: +s.b_c } : null; };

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
const handForm = () => { const g = targets() || {}; form({ title: 'Норма вручную', value: g, fields: ROWS.map(([k, l, u]) => ({ name: k, label: `${l}, ${u}`, type: 'number', half: true, min: k === 'kcal' ? 1200 : 0, max: 10000, step: 1, required: true })), save: async (v) => { await api('settings', 'PATCH', Object.fromEntries(ROWS.map(([k]) => [`b_${k}`, v[k]]))); await S.refresh(); } }); };

const macro = [{ name: 'p', label: 'Белки', type: 'number', min: 0, max: 100 }, { name: 'f', label: 'Жиры', type: 'number', min: 0, max: 100 }, { name: 'c', label: 'Углеводы', type: 'number', min: 0, max: 100 }, { name: 'kcal', label: 'Ккал (посчитаются сами)', type: 'number', min: 0, max: 900 }];
const clean = (v) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ['p', 'f', 'c', 'kcal'].includes(k) ? Number(String(x || 0).replace(',', '.')) : x]));
const foodForm = (row) => form({ title: row ? 'Блюдо' : 'Новое блюдо', value: row || { grams: 100 }, fields: [{ name: 'title', label: 'Название', required: true, placeholder: 'Гречка с курицей' }, { name: 'grams', label: 'Обычная порция, г', type: 'number', min: 1, max: 5000, step: 1, required: true }, { name: '_h', type: 'custom', spread: true, make: () => ({ el: h('p.muted.small', 'На 100 г, как на упаковке:'), get: () => ({}) }) }, ...macro.map((m) => ({ ...m, half: true }))], save: async (v) => { if (row) await t('foods').set(row.id, clean(v)); else await t('foods').add(clean(v)); await S.refresh(); }, remove: row && (() => removeRow('foods', row.id, 'Блюдо удалено')) });
function mealForm(date, row, food) {
  const out = h('p.lead.num'), v0 = row || (food ? { ...food, id: undefined, date } : { grams: 100, date });
  form({ title: row ? 'Изменить запись' : 'Что съел', value: v0, action: row ? 'Сохранить' : 'Записать', fields: [
    { name: 'title', label: 'Название', required: true, placeholder: 'Овсянка' }, { name: 'grams', label: 'Сколько грамм', type: 'number', half: true, min: 1, max: 5000, step: 1, required: true }, { name: 'date', label: 'День', type: 'date', half: true, required: true },
    { name: '_h', type: 'custom', spread: true, make: () => ({ el: h('p.muted.small', 'На 100 г, как на упаковке:'), get: () => ({}) }) }, ...macro.map((m) => ({ ...m, half: true })),
    { name: '_out', type: 'custom', spread: true, make: () => ({ el: out, get: () => ({}), sync: (v) => { const x = total([{ ...clean(v), grams: Number(v.grams) || 0 }]); out.textContent = `${num(x.kcal, 0)} ккал: Б ${num(x.p)}, Ж ${num(x.f)}, У ${num(x.c)}`; } }) },
    !row && !food && { name: 'keep', label: 'Запомнить это блюдо', type: 'check', value: 1 },
  ].filter(Boolean), save: async (raw) => { const { keep, ...v } = clean(raw); if (row) await t('meals').set(row.id, v); else await t('meals').add(v); if (keep) await t('foods').add({ title: v.title, grams: v.grams, p: v.p, f: v.f, c: v.c, kcal: v.kcal }); await S.refresh(); }, remove: row && (() => removeRow('meals', row.id, 'Запись удалена')) });
}
async function foodView() {
  const d = day || today(), all = await t('meals').list(), foods = (await t('foods').list()).sort((a, b) => a.title.localeCompare(b.title, 'ru')), mine = all.filter((m) => m.date === d), sum = total(mine), goal = targets();
  const go = (n) => { day = addDays(d, n); S.refresh(); }, week = [...new Set(all.filter((m) => m.date > addDays(d, -7) && m.date <= d).map((m) => m.date))];
  const pickFood = () => { if (!foods.length) { mealForm(d); return; } const find = h('input', { placeholder: 'Найти блюдо', 'aria-label': 'Найти блюдо' }), box = h('div'), el = dialog('Что съел', h('div', find, box, h('footer', btn('Новое блюдо', () => { el.close(); mealForm(d); }, { ic: 'plus', kind: 'primary' })))); const draw = () => box.replaceChildren(...foods.filter((f) => f.title.toLowerCase().includes(find.value.trim().toLowerCase())).slice(0, 40).map((f) => h('button.li.wide', { type: 'button', onclick: () => { el.close(); mealForm(d, null, f); } }, h('span.grow', f.title), h('span.muted.num.small', `${num(kcalOf(f), 0)} ккал на 100 г`)))); find.addEventListener('input', draw); draw(); };
  return h('div', h('div.head', h('h1', 'Зал'), tabs('food'), btn('Записать еду', pickFood, { ic: 'plus', kind: 'primary' })),
    h('div.row', { style: { marginBottom: '14px' } }, h('strong', d === today() ? 'Сегодня' : near(d)), ib('chevron-left', 'Предыдущий день', () => go(-1), { 'data-f': 'prev' }), ib('chevron-right', 'Следующий день', () => go(1), { 'data-f': 'next' })),
    h('div.macros', ROWS.map(([k, label, unit]) => { const left = goal && goal[k] - sum[k]; return h('div', { class: `m-${k}` }, h('span.muted', label), h('p', h('b.num', num(sum[k], 0)), h('span.muted.num', goal ? ` из ${num(goal[k], 0)} ${unit}` : ` ${unit}`)), goal && bar(Math.min(100, Math.round(sum[k] / Math.max(1, goal[k]) * 100))), goal && h('small.muted.num', left >= 0 ? `осталось ${num(left, 0)}` : `на ${num(-left, 0)} больше нормы`)); })),
    h('div.row.wrap', { style: { margin: '16px 0 30px' } }, btn(goal ? 'Пересчитать норму' : 'Рассчитать норму БЖУ', calcForm, { ic: 'target', kind: goal ? 'plain' : 'primary' }), btn('Задать вручную', handForm, { kind: 'plain' })),
    h('div.halves', section('Записано', null, mine.length ? mine.map((m) => { const x = total([m]); return h('button.li.wide', { type: 'button', onclick: () => mealForm(d, m) }, h('span.main', h('span.t', m.title), h('span.s.num', `${num(m.grams, 0)} г, Б ${num(x.p)}, Ж ${num(x.f)}, У ${num(x.c)}`)), h('span.num', `${num(x.kcal, 0)} ккал`)); }) : h('p.empty', 'За этот день записей нет.'), week.length > 1 && h('p.muted.small', { style: { marginTop: '12px' } }, (() => { const w = total(all.filter((m) => week.includes(m.date))); return `В среднем за неделю: ${num(w.kcal / week.length, 0)} ккал, белков ${num(w.p / week.length, 0)} г в день (${plural(week.length, 'день', 'дня', 'дней')} с записями).`; })())),
      section('Мои блюда', btn('Блюдо', () => foodForm(), { ic: 'plus' }), foods.length ? foods.map((f) => h('div.li', h('button.main', { type: 'button', onclick: () => foodForm(f) }, h('span.t', f.title), h('span.s.num', `на 100 г: ${num(kcalOf(f), 0)} ккал, Б ${num(f.p)}, Ж ${num(f.f)}, У ${num(f.c)}`)), ib('plus', `Записать: ${f.title}`, () => mealForm(d, null, f)))) : h('p.empty', 'Запомненные блюда можно записывать в один клик.'))),
    h('p.muted.small', 'Норма считается по формуле Миффлина – Сан-Жеора для взрослых. Это ориентир: при проблемах со здоровьем лучше спросить врача.'));
}
export const gymView = ([tab = 'strength', id]) => (tab === 'food' ? foodView() : strengthView(tab === 'lift' ? id : null));
