// Мысли: список заголовков с датами, отдельная страница для каждой, собрание за год.
import { S, h, icon, btn, ib, seg, section, form, menu, toast, today, addMonths, fmt, long, near, short, monthName, toDate, plural, brief, areaField } from './ui.js';
import { t, act, removeRow } from './api.js';
import { filesOf } from './media.js';
import { editor, flush, forget, setKey, copyText } from './page.js';

const now = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
// У старых мыслей заголовка не было: им становится первая строка, если она короткая
export function split(x) {
  if (x.title) return { title: x.title, text: x.text };
  const lines = x.text.trim().split('\n'), first = lines[0].trim();
  return first.length <= 80 ? { title: first, text: lines.slice(1).join('\n').trim() } : { title: '', text: x.text };
}
export const nameOf = (x) => split(x).title || brief(x.text, 70) || 'Без названия';
const WHEN = { weekday: 'long' };
const row = (x, files, { full } = {}) => h('a.trow', { href: `#/thought/${x.id}`, 'data-f': `th${x.id}` }, h('span.tname', nameOf(x)), h('span.tmarks', files?.length > 0 && icon('image'), x.star ? h('span.starred', { title: 'Важная' }, icon('star')) : ''),
  h('span.muted.small', x.date ? `${full ? short(x.date) : `${long(x.date)}, ${fmt(x.date, WHEN)}`}` : 'без дня'));
export const thoughtRows = (list, files = {}) => h('div.trows', list.map((x) => row(x, files[x.id], { full: true })));
export const dayThoughts = (list, date) => section('Мысли', ib('plus', 'Записать мысль', () => { location.hash = `#/thought/new/${date}`; }), list.length ? thoughtRows(list) : h('p.empty', 'Запиши важное, и оно останется с этим днём.'));

const ASK = ['Что сегодня запомнится?', 'О чём думаю уже несколько дней?', 'Что меня сейчас радует?', 'Что хочется отпустить?', 'Что я понял о себе?', 'За что я благодарен?', 'Чего я на самом деле хочу?', 'Что бы я сказал себе год назад?'];
export async function thoughtView([id, day]) {
  const fresh = id === 'new';
  let x = fresh ? { title: '', text: '', date: /^\d{4}-\d\d-\d\d$/.test(day || '') ? day : today(), star: 0 } : (await t('thoughts').list()).find((r) => r.id === Number(id));
  if (!x) return h('div', h('h1', 'Этой мысли больше нет'), h('p', { style: { marginTop: '14px' } }, h('a.btn', { href: '#/thoughts' }, 'Все мысли')));
  const files = fresh ? [] : await t('files').list({ owner: 'thoughts', owner_id: x.id }), s = split(x);
  let made = fresh ? null : x.id;
  const born = async (v = {}) => { if (made) return made; const r = await t('thoughts').add({ title: '', text: '', date: x.date, star: x.star, at: x.date === today() ? now() : null, ...v }); made = r.id; x = r; setKey(`t${made}`); if (/^#\/thought\/new/.test(location.hash)) history.replaceState(null, '', `#/thought/${made}`); return made; };
  const change = (v) => act(async () => { await flush(); if (made) await t('thoughts').set(made, v); else { Object.assign(x, v); return; } });
  const when = h('input', { type: 'date', value: x.date, 'aria-label': 'К какому дню', 'data-f': 'pdate', onchange: () => { if (when.value) { if (made) change({ date: when.value }); else x.date = when.value; } } });
  const star = ib('star', x.star ? 'Больше не важная' : 'Отметить важной', () => { if (made) change({ star: x.star ? 0 : 1 }); else { x.star = x.star ? 0 : 1; star.classList.toggle('starred', !!x.star); } }, { class: x.star ? 'starred' : '', 'data-f': 'pstar' });
  const more = ib('ellipsis', 'Действия', () => menu('Мысль', [{ ic: 'paperclip', label: 'Скопировать текст', run: async () => { await flush(); const r = (await t('thoughts').list()).find((y) => y.id === made); if (r) { const v = split(r); copyText(v.title, v.text); } } }, made && { ic: 'layers', label: 'Направление', run: () => form({ title: 'Направление', value: x, fields: [areaField()], save: async (v) => { await flush(); await t('thoughts').set(made, v); await S.refresh(); } }) },
    { ic: 'trash-2', label: 'Удалить', danger: true, run: () => { const was = made; forget(); location.hash = '#/thoughts'; if (was) removeRow('thoughts', was, 'Мысль удалена'); } }]));
  const ask = fresh && h('button.pask', { type: 'button', onclick: (e) => { const box = document.querySelector('.ptitle'); box.value = ASK[Math.floor(Math.random() * ASK.length)]; document.querySelector('.ptext').focus(); e.currentTarget.remove(); } }, icon('shuffle'), 'Не знаю, с чего начать');
  const el = editor({ key: fresh ? 'tnew' : `t${x.id}`, ...s, hints: ['Заголовок', 'Пиши здесь…'], files, owner: 'thoughts', ensure: born, back: { label: 'Мысли', href: '#/thoughts' }, tools: [when, star, more], below: ask,
    save: async (v) => { if (made) await t('thoughts').set(made, v); else if (v.title.trim() || v.text.trim()) await born(v); } });
  el.classList.add('thoughtpage');
  return el;
}

let find = '', only = false, shown = 60;
export async function thoughtsView([year]) {
  const [all, files] = await Promise.all([t('thoughts').list(), filesOf('thoughts')]), years = [...new Set(all.map((x) => x.date?.slice(0, 4)).filter(Boolean))].sort().reverse();
  if (/^\d{4}$/.test(year || '')) return yearView(year, all.filter((x) => x.date?.startsWith(year)), files, years);
  const body = h('div'), old = [[1, 'Год назад'], [2, 'Два года назад'], [0, 'Месяц назад']].flatMap(([n, name]) => { const d = n ? `${Number(today().slice(0, 4)) - n}${today().slice(4)}` : `${addMonths(today(), -1).slice(0, 7)}${today().slice(7)}`; return all.filter((x) => x.date === d).slice(0, 2).map((x) => [name, x]); });
  const draw = () => {
    const q = find.trim().toLowerCase(), list = all.filter((x) => (!only || x.star) && (!q || `${x.title}\n${x.text}`.toLowerCase().includes(q))), part = list.slice(0, shown), months = [...new Set(part.map((x) => x.date?.slice(0, 7) || ''))];
    body.replaceChildren(...(list.length ? months.map((m) => h('section.tmonth', h('h3', m ? monthName(`${m}-01`) : 'Без дня'), h('div.trows', part.filter((x) => (x.date?.slice(0, 7) || '') === m).map((x) => row(x, files[x.id]))))) : [h('p.empty', all.length ? 'Ничего не нашлось.' : 'Здесь появятся заголовки твоих мыслей. Текст виден только внутри.')]), ...(list.length > shown ? [btn(`Показать ещё, осталось ${list.length - shown}`, () => { shown += 60; draw(); })] : []));
  };
  const search = h('input', { type: 'search', value: find, placeholder: 'Найти в заголовках и тексте', 'aria-label': 'Найти мысль', 'data-f': 'find', oninput: () => { find = search.value; shown = 60; draw(); } });
  draw();
  return h('div', h('div.head', h('h1', 'Мысли'), all.length > 2 && btn('Случайная', () => { location.hash = `#/thought/${all[Math.floor(Math.random() * all.length)].id}`; }, { ic: 'shuffle', kind: 'plain' })),
    h('div.cols.tcols', h('div', h('a.newthought', { href: '#/thought/new', 'data-f': 'newth' }, icon('feather'), h('span', h('b', 'Новая мысль'), h('small', 'Чистая страница: заголовок, текст и фото'))),
      all.length > 0 && h('div.row', { style: { margin: '20px 0 4px' } }, search, h('button.chip', { type: 'button', 'aria-pressed': String(only), 'data-f': 'only', onclick: (e) => { only = !only; e.currentTarget.setAttribute('aria-pressed', String(only)); draw(); } }, icon('star'), 'Важные')), body),
    h('div', years.length > 0 && section('По годам', null, years.map((y) => yearCard(y, all.filter((x) => x.date?.startsWith(y))))), old.length > 0 && section('В этот день раньше', null, old.map(([name, x]) => h('div', h('p.muted.small', { style: { marginTop: '10px' } }, name), row(x, files[x.id])))))));
}
export const yearCard = (y, list) => { const stars = list.filter((x) => x.star).length; return h('a.folder', { href: `#/thoughts/${y}`, style: { marginBottom: '10px' } }, h('span.row', icon('folder', 'var(--accent)'), h('span.grow', h('span.t', `Мысли за ${y}`), h('small.muted', [plural(list.length, 'мысль', 'мысли', 'мыслей'), stars && `важных ${stars}`].filter(Boolean).join(', '))), icon('chevron-right'))); };
function yearView(y, list, files, years) {
  const months = Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`), by = Object.fromEntries(months.map((m) => [m, list.filter((x) => x.date.startsWith(m) && (!only || x.star)).reverse()])), peak = Math.max(1, ...months.map((m) => by[m].length)), days = new Set(list.map((x) => x.date)).size;
  const save = () => { const text = `Мысли за ${y}\n\n${months.flatMap((m) => by[m]).map((x) => { const s = split(x); return `${long(x.date)}${x.at ? `, ${x.at}` : ''}${x.star ? ' ★' : ''}\n${[s.title, s.text].filter(Boolean).join('\n\n')}\n`; }).join('\n———\n\n')}`, a = h('a', { href: URL.createObjectURL(new Blob([`\ufeff${text}`], { type: 'text/plain;charset=utf-8' })), download: `Мысли ${y}.txt` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
  return h('div', h('div.head', ib('chevron-left', 'Все мысли', () => { location.hash = '#/thoughts'; }), h('h1', `Мысли за ${y}`), years.length > 1 && seg(years.slice(0, 5).map((v) => ({ value: v, label: v })), y, (v) => { location.hash = `#/thoughts/${v}`; }), h('button.chip', { type: 'button', 'aria-pressed': String(only), 'data-f': 'only', onclick: () => { only = !only; S.refresh(); } }, icon('star'), 'Важные'), list.length > 0 && btn('Сохранить файлом', save, { ic: 'download', kind: 'plain' })),
    list.length ? [h('div.tiles', h('div', h('b.num', list.length), h('span.muted', 'записано')), h('div', h('b.num', list.filter((x) => x.star).length), h('span.muted', 'важных')), h('div', h('b.num', days), h('span.muted', 'дней с мыслями'))),
      h('div.tmonths', months.map((m) => h('button', { type: 'button', disabled: !by[m].length, 'aria-label': `${monthName(`${m}-01`)}: ${by[m].length}`, onclick: () => document.getElementById(`m-${m}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, h('span', h('i', { style: { height: `${by[m].length / peak * 100}%` } })), h('b.num', by[m].length || ''), h('small', fmt(`${m}-01`, { month: 'short' }).slice(0, 3))))),
      h('div.book', months.filter((m) => by[m].length).map((m) => h('section', { id: `m-${m}` }, h('h2', monthName(`${m}-01`)), by[m].map((x) => h('div.page', h('b.num', toDate(x.date).getDate()), row(x, files[x.id]))))))] : h('p.empty', 'За этот год мыслей нет.'));
}
