// Материалы направления: папки, ссылки, тексты, скриншоты и файлы в одном месте.
import { S, h, icon, btn, ib, tick, section, form, menu, dialog, toast, safeUrl, brief, plural } from './ui.js';
import { t, act, removeRow } from './api.js';
import { calBtn } from './forms.js';
import { pick, upload, grid, fromPaste } from './media.js';

const KIND = { book: 'book-open', video: 'video', link: 'link', notes: 'notebook-text' };
export function linkForm(row, place) {
  const el = form({ title: row ? 'Ссылка' : 'Новая ссылка', value: row || { kind: 'link' }, fields: [
    { name: 'url', label: 'Адрес', placeholder: 'https://' }, { name: 'title', label: 'Название', placeholder: 'Если пусто, возьму адрес' }, { name: 'kind', label: 'Что это', type: 'select', options: [['link', 'Сайт'], ['video', 'Видео'], ['book', 'Учебник'], ['notes', 'Конспект']] },
    { name: 'text', label: 'Заметка к ссылке', type: 'textarea' },
  ], save: async (v) => { if (!v.url && !v.title) throw new Error('Вставь адрес или напиши название'); if (!v.title) v.title = v.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').slice(0, 80); if (row) await t('materials').set(row.id, v); else await t('materials').add({ ...place, ...v }); await S.refresh(); }, remove: row && (() => removeRow('materials', row.id)) });
  return el;
}
export function textForm(row, place) {
  const el = form({ title: row ? 'Текст' : 'Новый текст', value: row || {}, fields: [{ name: 'title', label: 'Название', placeholder: 'Если пусто, возьму первую строку' }, { name: 'text', label: 'Текст', type: 'textarea' }],
    save: async (v) => { if (!v.title && !v.text.trim()) throw new Error('Напиши что-нибудь'); if (!v.title) v.title = brief(v.text, 80); if (row) await t('materials').set(row.id, v); else await t('materials').add({ kind: 'notes', ...place, ...v }); await S.refresh(); }, remove: row && (() => removeRow('materials', row.id)) });
  el.classList.add('wide', 'tall');
}
const isText = (m) => m.kind === 'notes' && !m.url;
const edit = (m) => (isText(m) ? textForm(m) : linkForm(m));
function read(m, move) {
  const el = dialog(m.title, h('div', h('div.reader', m.text || h('span.muted', 'Пусто')), h('footer', btn('Копировать', async () => { try { await navigator.clipboard.writeText(m.text); toast('Скопировано'); } catch { toast('Не получилось скопировать'); } }, { kind: 'plain' }), btn('В папку', () => { el.close(); move(); }, { ic: 'folder-input', kind: 'plain' }), btn('Изменить', () => { el.close(); edit(m); }, { ic: 'pencil', kind: 'primary' }))), { cls: 'wide' });
}
// Выбор папки. where(id папки или null)
function chooseFolder(folders, area, now, where) {
  const own = folders.filter((f) => f.area_id === area.id), out = [], walk = (parent, deep) => own.filter((f) => (f.parent_id || null) === parent).forEach((f) => { out.push([f, deep]); if (deep < 12) walk(f.id, deep + 1); });
  walk(null, 0);
  menu('Куда переложить', [now && { ic: area.icon, label: `${area.name}, без папки`, run: () => where(null) }, ...out.filter(([f]) => f.id !== now).map(([f, d]) => ({ ic: 'folder', label: `${'— '.repeat(d)}${f.title}`, run: () => where(f.id) })), !out.length && { ic: 'folder-plus', label: 'Сначала создай папку', run: () => {} }]);
}

let drop = null;
// area: направление, folder: папка или null. cards: карточки вложенных папок, addFolder: окно новой папки.
export function stuffSection({ area, folder, materials, files, folders, cards, addFolder }) {
  const place = { area_id: area.id, folder_id: folder?.id || null }, owner = folder ? 'folder' : 'areas', owner_id = folder ? folder.id : area.id;
  const list = materials.filter((m) => m.area_id === area.id && (m.folder_id || null) === place.folder_id), mine = files.filter((f) => f.owner === owner && f.owner_id === owner_id);
  const put = (x) => upload(owner, owner_id, x), done = list.filter((m) => m.done).length;
  const moveRow = (m) => chooseFolder(folders, area, place.folder_id, (id) => act(async () => { await t('materials').set(m.id, { folder_id: id }); toast('Переложено', () => act(() => t('materials').set(m.id, { folder_id: m.folder_id }))); }));
  const moveFile = (f) => chooseFolder(folders, area, place.folder_id, (id) => act(async () => { await t('files').set(f.id, id ? { owner: 'folder', owner_id: id } : { owner: 'areas', owner_id: area.id }); toast('Переложено', () => act(() => t('files').set(f.id, { owner, owner_id }))); }));
  const row = (m) => h('div.li', { class: m.done ? 'off' : '' }, tick(m.done, `Изучено: ${m.title}`, () => act(() => t('materials').set(m.id, { done: m.done ? 0 : 1 })), { 'data-f': `m${m.id}`, title: 'Изучено' }), icon(KIND[m.kind]),
    h('button.main', { type: 'button', onclick: () => (isText(m) ? read(m, () => moveRow(m)) : edit(m)) }, h('span.t', m.title), m.text && h('span.s', brief(brief(m.text, 80) === m.title ? m.text.trim().split('\n').slice(1).join(' ').trim() || (m.text.length > 80 ? m.text.trim().slice(79) : '') : m.text, 110))),
    safeUrl(m.url) && h('a.ib', { href: safeUrl(m.url), target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Открыть: ${m.title}`, title: 'Открыть' }, icon('external-link')), calBtn(m),
    ib('ellipsis', `Действия: ${m.title}`, () => menu(m.title, [{ ic: 'pencil', label: 'Изменить', run: () => edit(m) }, { ic: 'folder-input', label: 'В папку', run: () => moveRow(m) }, { ic: 'trash-2', label: 'Удалить', danger: true, run: () => removeRow('materials', m.id) }])));
  const el = section('Материалы', h('div.row.wrap.adds', list.length > 0 && h('span.muted.small.num', `изучено ${done} из ${list.length}`), btn('Папка', addFolder, { ic: 'folder-plus' }), btn('Ссылка', () => linkForm(null, place), { ic: 'link' }), btn('Текст', () => textForm(null, place), { ic: 'type' }), btn('Файл', async () => put(await pick()), { ic: 'paperclip' })),
    cards, list.length > 0 && h('div.stuff', list.map(row)), mine.length > 0 && h('div', { style: { marginTop: '18px' } }, h('h3.grp', plural(mine.length, 'файл', 'файла', 'файлов')), grid(mine, moveFile)),
    !cards && !list.length && !mine.length ? h('p.empty', 'Папки, ссылки, тексты, скриншоты и файлы. Скриншот можно вставить через Ctrl+V, файлы перетащить мышью. До 20 МБ каждый.') : h('p.muted.small.hintline', 'Скриншот вставляется через Ctrl+V, файлы можно перетащить сюда.'));
  el.classList.add('dropzone');
  el.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); el.classList.add('over'); } });
  el.addEventListener('dragleave', (e) => { if (!el.contains(e.relatedTarget)) el.classList.remove('over'); });
  el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('over'); put([...e.dataTransfer.files]); });
  drop = { put, at: location.hash };
  return el;
}
document.addEventListener('paste', (e) => { if (drop?.at !== location.hash || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; const list = fromPaste(e); if (list.length) { e.preventDefault(); drop.put(list); } });
