// Страница: заголовок, под ним текст, рядом фото и файлы. Общая для мыслей и страниц в папках.
// Сохраняется сама, пока пишешь.
import { S, h, ib, btn, icon, toast, plural } from './ui.js';
import { act } from './api.js';
import { pick, upload, grid, fromPaste } from './media.js';

// То, что сейчас открыто. save({title, text}) возвращает id записи
const live = { key: null, title: '', text: '', dirty: false, save: null };
let timer = 0, line = Promise.resolve(), note = null, drop = null;
export const unsaved = () => live.dirty;
const say = (t) => { if (note?.isConnected) note.textContent = t; };
export function flush() {
  clearTimeout(timer);
  if (!live.dirty) return line;
  live.dirty = false; const { save, title, text } = live;
  line = line.then(() => save({ title, text })).then(() => { if (!live.dirty) say('Сохранено'); }, (e) => { live.dirty = true; say('Не сохранилось'); toast(e.message); });
  return line;
}
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

const grows = CSS.supports('field-sizing', 'content');
const fit = (el) => { if (grows) return; const y = scrollY; el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; scrollTo(0, y); };

// key: чем страница отличается от других. ensure(): id записи, при нужде создаёт её.
export function editor({ key, title, text, hints, files, owner, ensure, save, back, tools, below, move }) {
  if (live.key !== key || !live.dirty) Object.assign(live, { key, title, text, dirty: false });
  live.save = save;
  const touch = () => { live.title = head.value; live.text = body.value; live.dirty = true; say('Пишу…'); clearTimeout(timer); timer = setTimeout(flush, 700); };
  const head = h('textarea.ptitle', { value: live.title, rows: 1, maxlength: 300, placeholder: hints[0], 'aria-label': 'Заголовок', 'data-f': 'ptitle', oninput: () => { if (head.value.includes('\n')) head.value = head.value.replace(/\n/g, ' '); fit(head); touch(); }, onblur: flush, onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); body.focus(); body.setSelectionRange(0, 0); } } });
  const body = h('textarea.ptext', { value: live.text, rows: 6, placeholder: hints[1], 'aria-label': 'Текст', 'data-f': 'ptext', oninput: () => { fit(body); touch(); }, onblur: flush });
  note = h('span.muted.small.psaved', { role: 'status' }, live.dirty ? 'Пишу…' : '');
  const put = async (list) => { if (!list.length) return; if (live.dirty) await flush(); const id = await ensure(); await upload(owner, id, list); };
  const zen = ib('monitor', 'Только текст, без меню. Выйти: Esc', () => { document.body.classList.toggle('zen'); (body.value ? body : head).focus(); }, { 'data-f': 'zen' });
  const el = h('article.sheet', h('div.pbar', btn(back.label, () => { location.hash = back.href; }, { ic: 'chevron-left', kind: 'plain' }), note, h('span.grow'), tools, zen),
    h('div.pcols', { class: files.length ? 'has' : '' }, h('div.pmain', head, below, body, !files.length && h('button.paddfile', { type: 'button', onclick: async () => put(await pick()) }, icon('image'), 'Добавить фото или файл')),
      files.length > 0 && h('aside.pside', h('div.row', h('h3.grow', plural(files.length, 'файл', 'файла', 'файлов')), ib('plus', 'Добавить фото или файл', async () => put(await pick()))), grid(files, move))));
  el.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); el.classList.add('over'); } });
  el.addEventListener('dragleave', (e) => { if (!el.contains(e.relatedTarget)) el.classList.remove('over'); });
  el.addEventListener('drop', (e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); el.classList.remove('over'); put([...e.dataTransfer.files]); });
  drop = { put, el };
  requestAnimationFrame(() => { fit(head); fit(body); if (!live.title && !live.text && matchMedia('(pointer: fine)').matches && !document.querySelector('dialog[open]')) head.focus(); });
  return el;
}
document.addEventListener('paste', (e) => { if (!drop?.el.isConnected || document.querySelector('dialog[open]')) return; const list = fromPaste(e); if (list.length) { e.preventDefault(); drop.put(list); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) document.body.classList.remove('zen'); });
// Запись удаляют или бросают: недописанное сохранять не надо
export const forget = () => { clearTimeout(timer); live.dirty = false; live.key = null; };
export const setKey = (key) => { live.key = key; };
export async function copyText(title, text) { try { await navigator.clipboard.writeText([title, text].filter(Boolean).join('\n\n')); toast('Скопировано'); } catch { toast('Не получилось скопировать'); } }
