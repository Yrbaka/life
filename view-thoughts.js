// Мысли: запись, лента по дням, собрание за год.
import { S, h, icon, btn, ib, seg, section, form, dialog, toast, today, addDays, addMonths, fmt, dayName, long, near, monthName, toDate, plural, brief, areaField, areaOf } from './ui.js';
import { t, act, removeRow } from './api.js';
import { photoField, filesOf, strip, fromPaste } from './media.js';

const paste = (el, photos) => el.addEventListener('paste', (e) => { const l = fromPaste(e).filter((f) => /^(image|video)\//.test(f.type)); if (l.length) { e.preventDefault(); photos.add(l); } });
const now = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export async function thoughtForm(row, value = {}) {
  const photos = photoField('thoughts', row, row ? await t('files').list({ owner: 'thoughts', owner_id: row.id }) : []);
  const el = form({ title: row ? 'Мысль' : 'Новая мысль', value: row || { date: today(), ...value }, fields: [{ name: 'text', label: 'О чём думаешь', type: 'textarea' }, { name: 'date', label: 'К какому дню', type: 'date', half: true, required: true }, { ...areaField(), half: true }, { name: 'star', label: 'Важная', type: 'check' }, photos.field],
    save: async (v) => { if (!v.text.trim()) throw new Error('Напиши хотя бы слово'); const r = row ? await t('thoughts').set(row.id, v) : await t('thoughts').add({ ...v, at: v.date === today() ? now() : null }); try { await photos.commit(r.id); } finally { await S.refresh(); } }, remove: row && (() => removeRow('thoughts', row.id, 'Мысль удалена')) });
  el.classList.add('wide', 'tall'); paste(el, photos); if (!row) el.querySelector('textarea').focus();
}
const star = (x) => ib('star', x.star ? 'Больше не важная' : 'Отметить важной', () => act(() => t('thoughts').set(x.id, { star: x.star ? 0 : 1 })), { class: x.star ? 'starred' : '', 'data-f': `s${x.id}`, 'aria-pressed': String(!!x.star) });
export const card = (x, files = [], day = false) => h('article.thought', { class: x.star ? 'big' : '' }, h('button.main.wide', { type: 'button', onclick: () => thoughtForm(x) }, h('p.words', x.text)), strip(files, 6), h('p.muted.small', [day && x.date && near(x.date), x.at, areaOf(x.area_id)?.name].filter(Boolean).join(', ')), star(x));
export const dayThoughts = (list, date) => section('Мысли', ib('plus', 'Записать мысль', () => thoughtForm(null, { date })), list.length ? list.map((x) => card(x)) : h('p.empty', 'Запиши важное, и оно останется с этим днём.'));

const draft = { text: '', star: 0 }; // недописанное не пропадает при переходе между разделами
export const unsaved = () => !!draft.text.trim();
let find = '', only = false, shown = 40;
function composer() {
  let date = today(); const photos = photoField('thoughts');
  const box = h('textarea', { value: draft.text, placeholder: 'О чём думаешь?', 'aria-label': 'Новая мысль', 'data-f': 'new', oninput: () => { draft.text = box.value; fit(); } }), fit = () => { box.style.height = 'auto'; box.style.height = `${Math.min(520, Math.max(112, box.scrollHeight + 2))}px`; };
  const when = h('input', { type: 'date', value: date, max: today(), 'aria-label': 'К какому дню', onchange: () => { date = when.value || today(); } });
  const mark = h('button.chip', { type: 'button', 'aria-pressed': String(!!draft.star), onclick: () => { draft.star = draft.star ? 0 : 1; mark.setAttribute('aria-pressed', String(!!draft.star)); } }, icon('star'), 'Важная');
  const save = async () => { const text = box.value.trim(); if (!text) { box.focus(); return; } const ok = await act(async () => { const r = await t('thoughts').add({ text, date, star: draft.star, at: date === today() ? now() : null }); draft.text = ''; draft.star = 0; await photos.commit(r.id); return r; }); if (ok) toast('Мысль записана'); };
  const el = h('div.composer', box, photos.box, h('div.row.wrap', when, mark, h('span.grow'), btn('Записать', save, { kind: 'primary' })));
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); } });
  paste(el, photos); requestAnimationFrame(fit);
  return el;
}
function feed(list, files) {
  const days = [...new Set(list.map((x) => x.date))];
  return days.map((d) => h('section.tday', h('h3', d ? `${dayName(d)}, ${long(d)}${d.slice(0, 4) !== today().slice(0, 4) ? ` ${d.slice(0, 4)}` : ''}` : 'Без дня'), list.filter((x) => x.date === d).map((x) => card(x, files[x.id] || []))));
}
export async function thoughtsView([year]) {
  const [all, files] = await Promise.all([t('thoughts').list(), filesOf('thoughts')]), years = [...new Set(all.map((x) => x.date?.slice(0, 4)).filter(Boolean))].sort().reverse();
  if (/^\d{4}$/.test(year || '')) return yearView(year, all.filter((x) => x.date?.startsWith(year)), files, years);
  const body = h('div'), old = [[1, 'Год назад'], [2, 'Два года назад'], [0, 'Месяц назад']].flatMap(([n, name]) => { const d = n ? `${Number(today().slice(0, 4)) - n}${today().slice(4)}` : (() => { const m = addMonths(today(), -1).slice(0, 7); return `${m}${today().slice(7)}`; })(); return all.filter((x) => x.date === d).slice(0, 2).map((x) => [name, x]); });
  const draw = () => {
    const q = find.trim().toLowerCase(), list = all.filter((x) => (!only || x.star) && (!q || x.text.toLowerCase().includes(q)));
    body.replaceChildren(...(list.length ? feed(list.slice(0, shown), files) : [h('p.empty', all.length ? 'Ничего не нашлось.' : 'Здесь появятся твои мысли, день за днём.')]), ...(list.length > shown ? [btn(`Показать ещё, осталось ${list.length - shown}`, () => { shown += 40; draw(); })] : []));
  };
  const search = h('input', { type: 'search', value: find, placeholder: 'Найти мысль', 'aria-label': 'Найти мысль', 'data-f': 'find', oninput: () => { find = search.value; shown = 40; draw(); } });
  const random = () => { const x = all[Math.floor(Math.random() * all.length)]; const el = dialog(x.date ? `${long(x.date)} ${x.date.slice(0, 4)}` : 'Мысль', h('div', h('p.words', x.text), strip(files[x.id] || [], 6), h('footer', btn('Другая', () => { el.close(); random(); }, { ic: 'shuffle' })))); };
  draw();
  return h('div', h('div.head', h('h1', 'Мысли'), all.length > 2 && btn('Случайная', random, { ic: 'shuffle' })),
    h('div.cols.tcols', h('div', composer(), all.length > 0 && h('div.row', { style: { margin: '22px 0 6px' } }, search, h('button.chip', { type: 'button', 'aria-pressed': String(only), 'data-f': 'only', onclick: (e) => { only = !only; e.currentTarget.setAttribute('aria-pressed', String(only)); draw(); } }, icon('star'), 'Важные')), body),
      h('div', years.length > 0 && section('По годам', null, years.map((y) => yearCard(y, all.filter((x) => x.date?.startsWith(y))))), old.length > 0 && section('В этот день раньше', null, old.map(([name, x]) => h('div', h('p.muted.small', { style: { marginTop: '10px' } }, name), card(x, files[x.id] || [])))))));
}
export const yearCard = (y, list) => { const stars = list.filter((x) => x.star).length; return h('a.folder', { href: `#/thoughts/${y}`, style: { marginBottom: '10px' } }, h('span.row', icon('folder', 'var(--accent)'), h('span.grow', h('span.t', `Мысли за ${y}`), h('small.muted', [plural(list.length, 'мысль', 'мысли', 'мыслей'), stars && `важных ${stars}`].filter(Boolean).join(', '))), icon('chevron-right'))); };
function yearView(y, list, files, years) {
  const months = Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`), by = Object.fromEntries(months.map((m) => [m, list.filter((x) => x.date.startsWith(m) && (!only || x.star)).reverse()])), peak = Math.max(1, ...months.map((m) => by[m].length)), days = new Set(list.map((x) => x.date)).size;
  const save = () => { const text = `Мысли за ${y}\n\n${months.flatMap((m) => by[m]).map((x) => `${long(x.date)}${x.at ? `, ${x.at}` : ''}${x.star ? ' ★' : ''}\n${x.text}\n`).join('\n')}`, a = h('a', { href: URL.createObjectURL(new Blob([`\ufeff${text}`], { type: 'text/plain;charset=utf-8' })), download: `Мысли ${y}.txt` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
  return h('div', h('div.head', ib('chevron-left', 'Все мысли', () => { location.hash = '#/thoughts'; }), h('h1', `Мысли за ${y}`), years.length > 1 && seg(years.slice(0, 5).map((v) => ({ value: v, label: v })), y, (v) => { location.hash = `#/thoughts/${v}`; }), h('button.chip', { type: 'button', 'aria-pressed': String(only), 'data-f': 'only', onclick: () => { only = !only; S.refresh(); } }, icon('star'), 'Важные'), list.length > 0 && btn('Сохранить файлом', save, { ic: 'download', kind: 'plain' })),
    list.length ? [h('div.tiles', h('div', h('b.num', list.length), h('span.muted', 'записано')), h('div', h('b.num', list.filter((x) => x.star).length), h('span.muted', 'важных')), h('div', h('b.num', days), h('span.muted', 'дней с мыслями'))),
      h('div.tmonths', months.map((m) => h('button', { type: 'button', disabled: !by[m].length, 'aria-label': `${monthName(`${m}-01`)}: ${by[m].length}`, onclick: () => document.getElementById(`m-${m}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, h('span', h('i', { style: { height: `${by[m].length / peak * 100}%` } })), h('b.num', by[m].length || ''), h('small', fmt(`${m}-01`, { month: 'short' }).slice(0, 3))))),
      h('div.book', months.filter((m) => by[m].length).map((m) => h('section', { id: `m-${m}` }, h('h2', monthName(`${m}-01`)), by[m].map((x) => h('div.page', h('b.num', toDate(x.date).getDate()), card(x, files[x.id] || []))))))] : h('p.empty', 'За этот год мыслей нет.'));
}
