// Общие детали интерфейса: создание элементов, окна, формы, даты.

export const S = { settings: {}, areas: [], medals: {}, bgs: [], refresh: async () => {} };
export const areaOf = (id) => S.areas.find((a) => a.id === id);
// Отдых: отмечен сам или всё его направление. Он зелёный и не занимает рабочее время.
export const isRest = (x) => !!(x.rest || areaOf(x.area_id)?.is_rest);
export const colorFor = (x) => (isRest(x) ? 'var(--c-green)' : colorOf(x.area_id));
export const colorOf = (id) => `var(--c-${areaOf(id)?.color || 'blue'})`;

// ---------- элементы ----------
// h('div.card', {onclick: f}, 'текст', другойЭлемент). Текст вставляется безопасно, без HTML.
export function h(sel, ...rest) {
  const [tag, ...cls] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  const first = rest[0];
  const isProps = first && typeof first === 'object' && !(first instanceof Node) && !Array.isArray(first);
  for (const [k, v] of Object.entries(isProps ? rest.shift() : {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') Object.entries(v).forEach(([p, x]) => (p.startsWith('--') ? el.style.setProperty(p, x) : (el.style[p] = x)));
    else if (k === 'value') el.value = v;
    else if (k === 'class') el.classList.add(...v.split(' ').filter(Boolean));
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...rest.flat(3).filter((c) => c != null && c !== false));
  return el;
}
export function icon(name, color) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', color ? 'i tint' : 'i');
  svg.setAttribute('aria-hidden', 'true');
  if (color) svg.style.setProperty('--c', color);
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `sprite.svg#${name}`);
  svg.append(use);
  return svg;
}
export const areaIcon = (id) => icon(areaOf(id)?.icon || 'circle', colorOf(id));
export const btn = (label, onclick, { ic, kind = '', ...props } = {}) => h('button.btn', { type: 'button', class: kind, onclick, ...props }, ic && icon(ic), h('span', label));
export const ib = (ic, label, onclick, props = {}) => h('button.ib', { type: 'button', 'aria-label': label, title: label, onclick, ...props }, icon(ic));
export const tick = (on, label, onclick, props = {}) => h('button.tick', { type: 'button', 'aria-pressed': String(!!on), 'aria-label': label, onclick, ...props }, icon('check'));
export const section = (title, actions, ...body) => h('section.section', h('header', h('h2', title), actions), ...body);
export const bar = (value) => h('div.bar', { role: 'img', 'aria-label': `${value}%` }, h('i', { style: { width: `${value}%` } }));
export function seg(options, current, onpick, props = {}) {
  return h('div.seg', { role: 'group', ...props }, options.map((o) => h('button', { type: 'button', 'aria-pressed': String(o.value === current), 'data-f': `seg-${o.value}`, style: o.style, onclick: () => onpick(o.value) }, o.ic && icon(o.ic), o.label)));
}

// ---------- даты и время ----------
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => iso(new Date());
export const toDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
export const addMonths = (s, n) => { const d = toDate(s); return iso(new Date(d.getFullYear(), d.getMonth() + n, 1)); };
export const weekday = (s) => (toDate(s).getDay() + 6) % 7;
export const monday = (s) => addDays(s, -weekday(s));
export const monthEnd = (s) => addDays(addMonths(s, 1), -1);
export const WD = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
export const fmt = (s, o) => new Intl.DateTimeFormat('ru', o).format(toDate(s));
export const dayName = (s) => cap(fmt(s, { weekday: 'long' }));
export const short = (s) => fmt(s, { day: 'numeric', month: 'short', ...(s.slice(0, 4) !== today().slice(0, 4) && { year: 'numeric' }) });
export const long = (s) => fmt(s, { day: 'numeric', month: 'long' });
export const monthName = (s) => cap(`${fmt(s, { month: 'long' })} ${s.slice(0, 4)}`);
export const dm = (s) => fmt(s, { day: 'numeric', month: 'short' }); // без года: период и так подписан
export const near = (s) => ({ [today()]: 'сегодня', [addDays(today(), 1)]: 'завтра', [addDays(today(), -1)]: 'вчера' })[s] || short(s);
export const dur = (m) => { const a = Math.floor(m / 60), b = Math.round(m % 60); return a && b ? `${a} ч ${b} мин` : a ? `${a} ч` : `${b} мин`; };
export const mins = (t) => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };
export const plural = (n, one, few, many) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many}`;
export const money = (n) => `${new Intl.NumberFormat('ru', { maximumFractionDigits: 2 }).format(n)} ${S.settings.currency}`;
// Первая строка текста, коротко
export const brief = (s, n = 90) => { const x = String(s || '').trim().split('\n')[0].trim(); return x.length > n ? `${x.slice(0, n - 1).trimEnd()}…` : x; };
export const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : u && !/^[a-z][a-z0-9+.-]*:/i.test(u) ? `https://${u}` : null);

// ---------- окна ----------
export function dialog(title, content, { cls = '', onclose } = {}) {
  const id = `d${Math.random().toString(36).slice(2)}`;
  const el = h('dialog', { class: cls, 'aria-labelledby': id }, h('header', h('h2', { id }, title), ib('x', 'Закрыть', () => el.close())), h('div.body', content));
  let downOutside = false;
  el.addEventListener('pointerdown', (e) => { downOutside = e.target === el; });
  el.addEventListener('click', (e) => { if (e.target === el && downOutside) el.close(); });
  el.addEventListener('close', () => { el.remove(); onclose?.(); });
  document.body.append(el);
  el.showModal();
  return el;
}
export function menu(title, items) {
  const el = dialog(title, items.filter(Boolean).map((i) => h('button.mi', { type: 'button', class: i.danger ? 'danger' : '', onclick: () => { el.close(); i.run(); } }, icon(i.ic), i.label)), { cls: 'menu' });
}
export function ask(title, text, action) {
  return new Promise((resolve) => {
    let ok = false;
    const el = dialog(title, h('div', h('p', text), h('footer', btn('Отмена', () => el.close()), btn(action, () => { ok = true; el.close(); }, { kind: 'primary' }))), { onclose: () => resolve(ok) });
  });
}
export function toast(text, undo) {
  const el = h('div.toast', h('span', text), undo && h('button', { type: 'button', onclick: () => { el.remove(); undo(); } }, 'Вернуть'));
  document.getElementById('toasts').replaceChildren(el);
  setTimeout(() => el.remove(), undo ? 7000 : 4000);
}

// ---------- формы ----------
export const AREA_ICONS = 'graduation-cap dumbbell languages book-open code gamepad-2 crosshair music car droplets shopping-bag coffee circle heart brush camera plane house briefcase wallet leaf pen-line bike utensils film users flask-conical star'.split(' ');
export const COLORS = 'blue orange aqua yellow magenta green violet red'.split(' ');
export const areaField = (name = 'area_id') => ({ name, label: 'Направление', type: 'select', options: [['', 'Без направления'], ...S.areas.filter((a) => !a.hidden).map((a) => [a.id, a.name])] });

function control(f, value) {
  const id = `f-${f.name}`;
  if (f.type === 'select') {
    const el = h('select', { id }, f.options.map(([v, l]) => h('option', { value: String(v), selected: String(v) === String(value ?? '') }, l)));
    return { el, get: () => el.value || null };
  }
  if (f.type === 'textarea') { const el = h('textarea', { id, value: value ?? '', placeholder: f.placeholder }); return { el, get: () => el.value }; }
  if (f.type === 'check') { const el = h('input', { id, type: 'checkbox', checked: !!value }); return { el, get: () => (el.checked ? 1 : 0) }; }
  if (f.type === 'custom') return f.make(value); // своё поле: {el, get(), sync(values)}
  if (f.type === 'range') {
    const out = h('output.num', `${value ?? 0}%`);
    const el = h('input', { id, type: 'range', min: 0, max: 100, step: 5, value: value ?? 0, style: { '--p': `${value ?? 0}%` }, oninput: () => { out.textContent = `${el.value}%`; el.style.setProperty('--p', `${el.value}%`); } });
    return { el: h('div.row', el, out), get: () => Number(el.value) };
  }
  if (f.type === 'weekdays' || f.type === 'icon' || f.type === 'color') {
    const multi = f.type === 'weekdays';
    const all = multi ? WD.map((_, i) => String(i)) : f.type === 'icon' ? AREA_ICONS : COLORS;
    const chosen = new Set(multi ? (value || '').split(',').filter(Boolean) : [value || all[0]]);
    const el = h(multi ? 'div.chips' : 'div.picks', { role: 'group', 'aria-label': f.label }, all.map((v) => h(multi ? 'button.chip' : 'button', {
      type: 'button', 'aria-label': v, 'aria-pressed': String(chosen.has(v)), 'data-v': v,
      onclick: () => { if (multi) chosen.has(v) ? chosen.delete(v) : chosen.add(v); else { chosen.clear(); chosen.add(v); } [...el.children].forEach((b) => b.setAttribute('aria-pressed', String(chosen.has(b.dataset.v)))); },
    }, multi ? WD[v] : f.type === 'icon' ? icon(v) : h('span.dot', { style: { '--c': `var(--c-${v})` } }))));
    return { el, get: () => [...chosen].sort().join(',') };
  }
  // Дробные числа: и запятая, и точка, без подсказок браузера про шаг
  if (f.type === 'decimal') { const el = h('input', { id, type: 'text', inputmode: 'decimal', value: value == null ? '' : String(value).replace('.', ','), placeholder: f.placeholder, required: f.required, pattern: '\\s*\\d+([.,]\\d+)?\\s*', title: 'Число, например 81,25', autocomplete: 'off' }); return { el, get: () => el.value.trim().replace(',', '.') || null }; }
  const el = h('input', { id, type: f.type || 'text', value: value ?? '', placeholder: f.placeholder, required: f.required, min: f.min, max: f.max, step: f.type === 'number' ? f.step || 'any' : null, inputmode: f.type === 'number' ? 'decimal' : null, autocomplete: 'off', maxlength: f.type ? null : 300 });
  return { el, get: () => el.value || (f.type ? null : '') };
}

// fields: [{name, label, type, half, show(values)}]. save(values) сохраняет, remove() удаляет.
export function form({ title, fields, value = {}, save, remove, action = 'Сохранить' }) {
  const err = h('p.err', { role: 'alert', hidden: true });
  const list = fields.map((f) => {
    const c = control(f, value[f.name] ?? f.value);
    const node = f.type === 'check' ? h('label.check', c.el, f.label) : h('div.f', { style: f.half ? {} : { gridColumn: '1/-1' } }, ['weekdays', 'icon', 'color', 'custom'].includes(f.type) ? f.label && h('span.lb', f.label) : h('label', { for: `f-${f.name}` }, f.label), c.el);
    if (f.type === 'check') node.style.gridColumn = '1/-1';
    return { ...f, ...c, node };
  });
  const values = () => Object.fromEntries(list.flatMap((f) => (f.spread ? Object.entries(f.get()) : [[f.name, f.get()]])));
  const sync = () => { const v = values(); list.forEach((f) => { if (f.show) f.node.hidden = !f.show(v); f.sync?.(v); }); };
  let busy = false;
  const el = dialog(title, h('form', {
    oninput: sync,
    onsubmit: async (e) => {
      e.preventDefault();
      if (busy) return;
      busy = true;
      try { await save(values()); el.close(); } catch (x) { err.textContent = x.message; err.hidden = false; }
      busy = false;
    },
  }, h('div.two', list.map((f) => f.node)), err, h('footer', remove && btn('Удалить', async () => { el.close(); await remove(); }, { kind: 'plain danger' }), h('button.btn.primary', action))));
  sync();
  return el;
}
