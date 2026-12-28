// Материалы направления: папки, ссылки, тексты, скриншоты и файлы в одном месте.
import { S, h, icon, btn, ib, tick, section, form, menu, toast, safeUrl, brief, plural } from './ui.js';
import { t, act, removeRow } from './api.js';
import { calendarAdd } from './forms.js';
import { pick, upload, grid, fromPaste, thumb, filesOf } from './media.js';
import { editor, flush, forget, setKey, copyText } from './page.js';

const KIND = { book: 'book-open', video: 'video', link: 'link', notes: 'notebook-text' };
export function linkForm(row, place) {
  const el = form({ title: row ? 'Ссылка' : 'Новая ссылка', value: row || { kind: 'link' }, fields: [
    { name: 'url', label: 'Адрес', placeholder: 'https://' }, { name: 'title', label: 'Название', placeholder: 'Если пусто, возьму адрес' }, { name: 'kind', label: 'Что это', type: 'select', options: [['link', 'Сайт'], ['video', 'Видео'], ['book', 'Учебник'], ['notes', 'Конспект']] },
    { name: 'text', label: 'Заметка к ссылке', type: 'textarea' },
  ], save: async (v) => { if (!v.url && !v.title) throw new Error('Вставь адрес или напиши название'); if (!v.title) v.title = v.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').slice(0, 80); if (row) await t('materials').set(row.id, v); else await t('materials').add({ ...place, ...v }); await S.refresh(); }, remove: row && (() => removeRow('materials', row.id)) });
  return el;
}
const isText = (m) => m.kind === 'notes' && !m.url;
const edit = (m) => (isText(m) ? (location.hash = `#/page/${m.id}`) : linkForm(m));
// Выбор папки. where(id папки или null)
function chooseFolder(folders, area, now, where) {
  const own = folders.filter((f) => f.area_id === area.id), out = [], walk = (parent, deep) => own.filter((f) => (f.parent_id || null) === parent).forEach((f) => { out.push([f, deep]); if (deep < 12) walk(f.id, deep + 1); });
  walk(null, 0);
  menu('Куда переложить', [now && { ic: area.icon, label: `${area.name}, без папки`, run: () => where(null) }, ...out.filter(([f]) => f.id !== now).map(([f, d]) => ({ ic: 'folder', label: `${'— '.repeat(d)}${f.title}`, run: () => where(f.id) })), !out.length && { ic: 'folder-plus', label: 'Сначала создай папку', run: () => {} }]);
}

// Экран одной страницы
export async function pageView([id, area_id, folder_id]) {
  const fresh = id === 'new', [folders, mats] = await Promise.all([t('folders').list(), t('materials').list()]);
  const m = fresh ? { area_id: Number(area_id), folder_id: Number(folder_id) || null, title: '', text: '' } : mats.find((x) => x.id === Number(id)), area = m && S.areas.find((a) => a.id === m.area_id);
  if (!area) return h('div', h('h1', 'Этой страницы больше нет'), h('p', { style: { marginTop: '14px' } }, h('a.btn', { href: '#/areas' }, 'К направлениям')));
  const folder = folders.find((f) => f.id === m.folder_id), href = folder ? `#/folder/${folder.id}` : `#/area/${area.id}`, files = fresh ? [] : (await filesOf('materials'))[m.id] || [];
  let made = fresh ? null : m.id;
  const name = (v) => v.title.trim() || brief(v.text, 80) || 'Без названия';
  const born = async (v = { title: '', text: '' }) => { if (made) return made; const r = await t('materials').add({ kind: 'notes', area_id: m.area_id, folder_id: m.folder_id, text: v.text, title: name(v) }); made = r.id; setKey(`p${made}`); if (/^#\/page\/new/.test(location.hash)) history.replaceState(null, '', `#/page/${made}`); return made; };
  const more = ib('ellipsis', 'Действия', () => menu('Страница', [{ ic: 'paperclip', label: 'Скопировать текст', run: async () => { await flush(); const r = (await t('materials').list()).find((y) => y.id === made); if (r) copyText(r.title, r.text); } },
    made && { ic: 'folder-input', label: 'В папку', run: () => chooseFolder(folders, area, m.folder_id, (f) => act(async () => { await flush(); await t('materials').set(made, { folder_id: f }); toast('Переложено'); })) },
    { ic: 'trash-2', label: 'Удалить', danger: true, run: () => { const was = made; forget(); location.hash = href; if (was) removeRow('materials', was, 'Страница удалена'); } }]));
  const next = !fresh && mats.filter((x) => isText(x) && x.area_id === m.area_id && (x.folder_id || null) === (m.folder_id || null)).sort((a, b) => a.id - b.id), at = next && next.findIndex((x) => x.id === m.id);
  const jump = (n, ic, label) => next && next[at + n] && ib(ic, `${label}: ${next[at + n].title}`, () => { location.hash = `#/page/${next[at + n].id}`; });
  return editor({ key: fresh ? 'pnew' : `p${m.id}`, title: m.title === 'Без названия' ? '' : m.title, text: m.text, hints: ['Название', 'Текст страницы…'], files, owner: 'materials', ensure: born, back: { label: folder?.title || area.name, href },
    tools: [jump(-1, 'arrow-up', 'Предыдущая'), jump(1, 'arrow-down', 'Следующая'), made && tick(m.done, 'Изучено', () => act(async () => { await flush(); await t('materials').set(made, { done: m.done ? 0 : 1 }); }), { 'data-f': 'pdone', title: 'Изучено' }), more],
    save: async (v) => { if (made) await t('materials').set(made, { title: name(v), text: v.text }); else if (v.title.trim() || v.text.trim()) await born(v); } });
}

let drop = null;
// area: направление, folder: папка или null. cards: карточки вложенных папок, addFolder: окно новой папки.
export function stuffSection({ area, folder, materials, files, folders, cards, addFolder }) {
  const place = { area_id: area.id, folder_id: folder?.id || null }, owner = folder ? 'folder' : 'areas', owner_id = folder ? folder.id : area.id;
  const list = materials.filter((m) => m.area_id === area.id && (m.folder_id || null) === place.folder_id), mine = files.filter((f) => f.owner === owner && f.owner_id === owner_id);
  const put = (x) => upload(owner, owner_id, x), done = list.filter((m) => m.done).length;
  const moveRow = (m) => chooseFolder(folders, area, place.folder_id, (id) => act(async () => { await t('materials').set(m.id, { folder_id: id }); toast('Переложено', () => act(() => t('materials').set(m.id, { folder_id: m.folder_id }))); }));
  const moveFile = (f) => chooseFolder(folders, area, place.folder_id, (id) => act(async () => { await t('files').set(f.id, id ? { owner: 'folder', owner_id: id } : { owner: 'areas', owner_id: area.id }); toast('Переложено', () => act(() => t('files').set(f.id, { owner, owner_id }))); }));
  const pages = list.filter(isText), links = list.filter((m) => !isText(m)), newPage = () => { location.hash = `#/page/new/${area.id}${folder ? `/${folder.id}` : ''}`; };
  const acts = (m) => ib('ellipsis', `Действия: ${m.title}`, () => menu(m.title, [{ ic: 'pencil', label: isText(m) ? 'Открыть' : 'Изменить', run: () => edit(m) }, { ic: 'calendar-plus', label: 'В календарь', run: () => calendarAdd(m) }, { ic: 'folder-input', label: 'В папку', run: () => moveRow(m) }, { ic: 'trash-2', label: 'Удалить', danger: true, run: () => removeRow('materials', m.id, 'Удалено') }]));
  // Страница: карточка с названием, началом текста и первой картинкой
  const card = (m) => { const own = files.filter((f) => f.owner === 'materials' && f.owner_id === m.id), pic = own.find((f) => /^image\//.test(f.mime));
    return h('div.pcard', { class: m.done ? 'off' : '' }, h('a', { href: `#/page/${m.id}`, 'data-f': `pg${m.id}` }, pic && thumb(pic), h('b', m.title), h('span.muted', brief(m.text.replace(/\s*\n\s*/g, ' '), 150) || (own.length ? '' : 'Пустая страница')), own.length > 0 && h('small.muted', plural(own.length, 'файл', 'файла', 'файлов'))), h('div.row', tick(m.done, `Изучено: ${m.title}`, () => act(() => t('materials').set(m.id, { done: m.done ? 0 : 1 })), { 'data-f': `m${m.id}`, title: 'Изучено' }), h('span.muted.small.grow', m.done ? 'Изучено' : 'Не изучено'), acts(m))); };
  const row = (m) => h('div.li', { class: m.done ? 'off' : '' }, tick(m.done, `Изучено: ${m.title}`, () => act(() => t('materials').set(m.id, { done: m.done ? 0 : 1 })), { 'data-f': `m${m.id}`, title: 'Изучено' }), icon(KIND[m.kind]),
    h('button.main', { type: 'button', onclick: () => edit(m) }, h('span.t', m.title), m.text && h('span.s', brief(m.text, 110))),
    safeUrl(m.url) && h('a.ib', { href: safeUrl(m.url), target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Открыть: ${m.title}`, title: 'Открыть' }, icon('external-link')), acts(m));
  const el = section('Материалы', h('div.row.wrap.adds', list.length > 0 && h('span.muted.small.num', `изучено ${done} из ${list.length}`), btn('Папка', addFolder, { ic: 'folder-plus' }), btn('Страница', newPage, { ic: 'file-text' }), btn('Ссылка', () => linkForm(null, place), { ic: 'link' }), btn('Файл', async () => put(await pick()), { ic: 'paperclip' })),
    cards, pages.length > 0 && h('div.pcards', pages.map(card)), links.length > 0 && h('div.stuff', links.map(row)), mine.length > 0 && h('div', { style: { marginTop: '18px' } }, h('h3.grp', plural(mine.length, 'файл', 'файла', 'файлов')), grid(mine, moveFile)),
    !cards && !list.length && !mine.length ? h('p.empty', 'Страница: это тема со своим текстом, фото и файлами. Ещё сюда можно класть папки, ссылки и отдельные файлы. Скриншот можно вставить через Ctrl+V, файлы перетащить мышью. До 20 МБ каждый.') : h('p.muted.small.hintline', 'Скриншот вставляется через Ctrl+V, файлы можно перетащить сюда.'));
  el.classList.add('dropzone');
  el.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); el.classList.add('over'); } });
  el.addEventListener('dragleave', (e) => { if (!el.contains(e.relatedTarget)) el.classList.remove('over'); });
  el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('over'); put([...e.dataTransfer.files]); });
  drop = { put, at: location.hash };
  return el;
}
document.addEventListener('paste', (e) => { if (drop?.at !== location.hash || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; const list = fromPaste(e); if (list.length) { e.preventDefault(); drop.put(list); } });
