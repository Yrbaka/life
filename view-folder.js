// Папки внутри направления: вложенные папки, файлы, заметка и свой прогресс.
import { S, h, icon, btn, ib, section, form, ask, bar, areaOf, plural, toast } from './ui.js';
import { t, act } from './api.js';
import { pick, upload, grid, fromPaste } from './media.js';

export function folderForm(row, extra = {}) {
  form({ title: row ? 'Папка' : 'Новая папка', value: row || extra, fields: [
    { name: 'title', label: 'Название', required: true, placeholder: 'Билеты 1–10' }, { name: 'note', label: 'Заметка', type: 'textarea' }, row && { name: 'progress', label: 'Прогресс', type: 'range' },
  ].filter(Boolean), save: async (v) => { if (row) await t('folders').set(row.id, v); else { const f = await t('folders').add({ ...extra, ...v }); if (/^#\/folder\//.test(location.hash)) toast(`Папка «${f.title}» создана`); } await S.refresh(); },
  remove: row && (async () => { if (await ask('Удалить папку?', `«${row.title}» удалится вместе с файлами и вложенными папками.`, 'Удалить')) { await act(() => t('folders').del(row.id)); location.hash = row.parent_id ? `#/folder/${row.parent_id}` : `#/area/${row.area_id}`; } }) });
}
// Карточки папок. counts считает, что внутри.
export function folderCards(list, all, files) {
  const inside = (f) => { const sub = all.filter((x) => x.parent_id === f.id).length, n = files.filter((x) => x.owner_id === f.id).length; return [sub && plural(sub, 'папка', 'папки', 'папок'), n && plural(n, 'файл', 'файла', 'файлов')].filter(Boolean).join(', ') || 'Пусто'; };
  return h('div.folders', list.map((f) => h('a.folder', { href: `#/folder/${f.id}` }, h('span.row', icon('folder', `var(--c-${areaOf(f.area_id)?.color || 'blue'})`), h('span.grow', h('span.t', f.title), h('small.muted', inside(f))), h('span.num.small', `${f.progress}%`)), bar(f.progress))));
}

let drop = null;
export async function folderView([id]) {
  const all = await t('folders').list(), f = all.find((x) => x.id === Number(id));
  if (!f) return h('div', h('h1', 'Папки больше нет'), h('p', { style: { marginTop: '14px' } }, h('a.btn', { href: '#/areas' }, 'К направлениям')));
  const files = await t('files').list({ owner: 'folder' }), mine = files.filter((x) => x.owner_id === f.id), subs = all.filter((x) => x.parent_id === f.id), area = areaOf(f.area_id);
  const path = []; for (let x = all.find((y) => y.id === f.parent_id); x && path.length < 20; x = all.find((y) => y.id === x.parent_id)) path.unshift(x);
  const put = (list) => upload('folder', f.id, list);
  const value = h('output.num', `${f.progress}%`), range = h('input', { type: 'range', min: 0, max: 100, step: 5, value: f.progress, 'data-f': 'progress', 'aria-label': 'Прогресс папки', style: { '--p': `${f.progress}%` }, oninput: () => { value.textContent = `${range.value}%`; range.style.setProperty('--p', `${range.value}%`); }, onchange: () => act(() => t('folders').set(f.id, { progress: Number(range.value) })) });
  const page = h('div.dropzone', h('nav.crumbs', h('a', { href: `#/area/${f.area_id}` }, area?.name || 'Направление'), path.map((x) => [' / ', h('a', { href: `#/folder/${x.id}` }, x.title)])),
    h('div.head', { style: { marginBottom: '8px' } }, h('h1', f.title), btn('Изменить', () => folderForm(f), { ic: 'pencil', kind: 'plain' })),
    h('div.row', { style: { maxWidth: '520px', gap: '16px', marginBottom: '20px' } }, h('span.muted', 'Прогресс'), range, value),
    f.note && h('button.note', { type: 'button', onclick: () => folderForm(f), style: { margin: '6px 0 22px' } }, f.note),
    section('Папки внутри', btn('Папка', () => folderForm(null, { area_id: f.area_id, parent_id: f.id }), { ic: 'folder-plus' }), subs.length ? folderCards(subs, all, files) : h('p.empty', 'Можно завести отдельную ветку: тему, раздел или неделю.')),
    section('Файлы', btn('Добавить', async () => put(await pick()), { ic: 'paperclip' }), mine.length ? grid(mine) : h('p.empty', 'Перетащи сюда файлы или вставь скриншот через Ctrl+V. До 20 МБ каждый.')));
  page.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); page.classList.add('over'); } });
  page.addEventListener('dragleave', (e) => { if (!page.contains(e.relatedTarget)) page.classList.remove('over'); });
  page.addEventListener('drop', (e) => { e.preventDefault(); page.classList.remove('over'); put([...e.dataTransfer.files]); });
  drop = put;
  return page;
}
document.addEventListener('paste', (e) => { if (!location.hash.startsWith('#/folder/') || document.querySelector('dialog[open]')) return; const list = fromPaste(e); if (list.length && drop) { e.preventDefault(); drop(list); } });
