// Фото и файлы: выбор, сжатие, показ, просмотр. Шифрование внутри store.js.
import { S, h, icon, btn, ib, dialog, form, menu, toast } from './ui.js';
import { t, act, removeRow } from './api.js';
import { putBlob, blobUrl } from './store.js';
import { sketch } from './draw.js';

const MAX = 20 * 1024 * 1024;
export const bytes = (n) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} КБ` : `${(n / 1048576).toFixed(1).replace('.', ',')} МБ`);
const isPic = (f) => /^image\/(png|jpe?g|webp|gif|avif)$/.test(f.mime);
const canDraw = (mime) => /^image\/(png|jpe?g|webp|avif)$/.test(mime);
const isVideo = (f) => /^video\//.test(f.mime);

// Фото с телефона ужимаются до разумного размера, гифки и мелкие картинки остаются как есть
async function prepare(file) {
  if (/^image\/(png|jpe?g|webp|heic|heif|avif|bmp)$/.test(file.type) && file.size > 700 * 1024) {
    const img = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
    if (img) {
      const k = Math.min(1, 2200 / Math.max(img.width, img.height)), c = h('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) }), pen = c.getContext('2d');
      pen.fillStyle = '#fff'; pen.fillRect(0, 0, c.width, c.height); pen.imageSmoothingQuality = 'high'; pen.drawImage(img, 0, 0, c.width, c.height); img.close();
      const out = await new Promise((ok) => { c.toBlob(ok, 'image/jpeg', 0.86); });
      if (out && out.size < file.size) return { blob: out, mime: 'image/jpeg', name: file.name.replace(/\.\w+$/, '') + '.jpg' };
    }
  }
  return { blob: file, mime: file.type || 'application/octet-stream', name: file.name };
}
export function pick({ accept = '', many = true } = {}) {
  return new Promise((ok) => {
    const input = h('input', { type: 'file', accept, multiple: many, hidden: true, onchange: () => { ok([...input.files]); input.remove(); }, oncancel: () => { ok([]); input.remove(); } });
    document.body.append(input); input.click();
  });
}
export async function attach(owner, owner_id, list) {
  const made = [];
  for (const file of list) {
    if (list.length > 1 || file.size > 3e6) toast(`Сохраняю: ${file.name || 'фото'}`);
    const x = await prepare(file);
    if (x.blob.size > MAX) throw new Error(`«${file.name}» больше 20 МБ. Такие файлы LIFE не хранит.`);
    const blob = await putBlob(new Uint8Array(await x.blob.arrayBuffer()));
    made.push(await t('files').add({ owner, owner_id, name: x.name || 'Скриншот.png', mime: x.mime, size: x.blob.size, blob }));
  }
  return made;
}
export const fromPaste = (e) => [...(e.clipboardData?.files || [])];

// Картинка появляется, когда расшифруется
export function thumb(f, props = {}) {
  if (!isPic(f) && !isVideo(f)) return h('span.thumb.doc', props, icon('file-text'), h('small', (f.name.split('.').pop() || '').slice(0, 5)));
  const el = isVideo(f) ? h('video', { muted: true, playsinline: true, preload: 'metadata' }) : h('img', { alt: '', decoding: 'async' }), box = h('span.thumb', props, el);
  blobUrl(f.blob, f.mime).then((u) => { el.src = u; }, (e) => { box.classList.add('miss'); box.title = e.message; box.replaceChildren(icon('wifi-off')); });
  return box;
}
async function save(f) {
  try {
    const url = await blobUrl(f.blob, f.mime);
    if (/iPhone|iPad|Android/i.test(navigator.userAgent) && navigator.canShare) {
      const file = new File([await (await fetch(url)).blob()], f.name, { type: f.mime });
      if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }).catch(() => {}); return; }
    }
    const a = h('a', { href: url, download: f.name }); document.body.append(a); a.click(); a.remove();
  } catch (e) { toast(e.message); }
}
export function view(list, at, move) {
  let i = at, el;
  const stage = h('div.stagebox'), name = h('p.muted.small'), pencil = btn('Рисовать', () => redraw(), { ic: 'brush' });
  // Рисунок встаёт на место прежнего фото, старое можно вернуть
  const redraw = async () => { const f = list[i], file = await sketch(await blobUrl(f.blob, f.mime), f.name); if (!file) return; el.close(); await act(async () => { const [n] = await attach(f.owner, f.owner_id, [file]); await t('files').set(n.id, { name: file.name }); await removeRow('files', f.id, 'Рисунок сохранён вместо прежнего фото'); }); };
  const show = async () => {
    const f = list[i]; pencil.hidden = !canDraw(f.mime); name.textContent = `${f.name}, ${bytes(f.size)}${list.length > 1 ? `, ${i + 1} из ${list.length}` : ''}`;
    stage.replaceChildren(h('p.muted', 'Открываю…'));
    try { const u = await blobUrl(f.blob, f.mime); if (list[i] === f) stage.replaceChildren(isVideo(f) ? h('video', { src: u, controls: true, playsinline: true }) : h('img', { src: u, alt: f.name })); } catch (e) { stage.replaceChildren(h('p.muted', e.message)); }
  };
  const go = (n) => { i = (i + n + list.length) % list.length; show(); };
  el = dialog('Просмотр', h('div', stage, h('div.row.wrap', { style: { marginTop: '12px' } }, list.length > 1 && [ib('chevron-left', 'Предыдущее', () => go(-1)), ib('chevron-right', 'Следующее', () => go(1))], h('div.grow', name), move && ib('folder-input', 'В папку', () => { el.close(); move(list[i]); }), pencil, ib('download', 'Скачать', () => save(list[i])),
    ib('trash-2', 'Удалить', () => { el.close(); removeRow('files', list[i].id, 'Файл удалён'); }))), { cls: 'photo' });
  el.addEventListener('keydown', (e) => { if (list.length > 1 && e.key === 'ArrowRight') go(1); if (list.length > 1 && e.key === 'ArrowLeft') go(-1); });
  show();
}
const openFile = (list, f, move) => { const pics = list.filter((x) => isPic(x) || isVideo(x)); if (pics.includes(f)) view(pics, pics.indexOf(f), move); else menu(f.name, [move && { ic: 'folder-input', label: 'В папку', run: () => move(f) }, { ic: 'download', label: `Открыть или скачать, ${bytes(f.size)}`, run: () => save(f) }, { ic: 'pencil', label: 'Переименовать', run: () => form({ title: 'Название файла', value: f, fields: [{ name: 'name', label: 'Название', required: true }], save: async (v) => { await t('files').set(f.id, v); await S.refresh(); } }) }, { ic: 'trash-2', label: 'Удалить', danger: true, run: () => removeRow('files', f.id, 'Файл удалён') }]); };

// Сетка файлов папки
export const grid = (list, move) => h('div.files', list.map((f) => h('button', { type: 'button', title: f.name, onclick: () => openFile(list, f, move) }, thumb(f), h('span.fn', f.name))));
// Маленькая полоска фото в строке идеи или на карточке покупки
export const strip = (list, max = 4) => list.length > 0 && h('div.strip', list.slice(0, max).map((f) => h('button', { type: 'button', 'aria-label': `Открыть: ${f.name}`, onclick: () => openFile(list, f) }, thumb(f))), list.length > max && h('span.muted.small', `+${list.length - max}`));
export async function filesOf(owner) { const out = {}; for (const f of await t('files').list({ owner })) (out[f.owner_id] ||= []).push(f); return out; }

// Снимок, который ещё не сохранён: посмотреть крупно до записи
function peek(x, changed) { const video = /^video\//.test(x.file.type); const el = dialog('Просмотр', h('div', h('div.stagebox', video ? h('video', { src: x.url, controls: true, playsinline: true }) : h('button.look', { type: 'button', 'aria-label': 'Рисовать на фото', onclick: () => edit() }, h('img', { src: x.url, alt: x.file.name || 'Фото' }))), h('div.row.wrap', { style: { marginTop: '10px' } }, h('p.muted.small.grow', `${x.file.name || 'Скриншот'}, ${bytes(x.file.size)}. Ещё не сохранено.`), canDraw(x.file.type) && btn('Рисовать', () => edit(), { ic: 'brush', kind: 'primary' }))), { cls: 'photo' });
  async function edit() { if (!canDraw(x.file.type)) return; const file = await sketch(x.url, x.file.name || 'Скриншот.png'); if (!file) return; URL.revokeObjectURL(x.url); x.file = file; x.url = URL.createObjectURL(file); el.close(); changed(); }
}
// Поле «Фото» в окне: новые снимки прикрепятся после сохранения записи
export function photoField(owner, row, have = []) {
  let fresh = [], gone = new Set();
  const box = h('div.photos');
  const draw = () => box.replaceChildren(...have.filter((f) => !gone.has(f)).map((f) => cell(thumb(f), () => gone.add(f), () => { const l = have.filter((y) => !gone.has(y)); view(l, l.indexOf(f)); })), ...fresh.map((x) => cell(h('span.thumb', !x.url ? icon('file-text') : /^video/.test(x.file.type) ? h('video', { src: x.url, muted: true, preload: 'metadata' }) : h('img', { src: x.url, alt: '' })), () => { fresh = fresh.filter((y) => y !== x); }, x.url && (() => peek(x, draw)))),
    h('button.addphoto', { type: 'button', onclick: async () => add(await pick({ accept: 'image/*,video/mp4,video/webm' })) }, icon('image'), h('small', 'Фото')), fresh.some((x) => canDraw(x.file.type)) ? h('p.muted.small.phint', 'Нажми на фото, чтобы рисовать на нём.') : '');
  const cell = (el, off, look) => h('span.cell', look ? h('button.look', { type: 'button', 'aria-label': 'Посмотреть крупно', onclick: look }, el) : el, h('button.off', { type: 'button', 'aria-label': 'Убрать фото', onclick: () => { off(); draw(); } }, icon('x')));
  const add = (list) => { fresh.push(...list.map((file) => ({ file, url: /^(image|video)\//.test(file.type) ? URL.createObjectURL(file) : null }))); draw(); };
  draw();
  return { files: () => fresh.map((x) => x.file), field: { name: '_photos', label: 'Фото', type: 'custom', spread: true, make: () => ({ el: box, get: () => ({}) }) }, box, add, any: () => fresh.length > 0,
    commit: async (id) => { for (const f of gone) await t('files').del(f.id); if (fresh.length) await attach(owner, id, fresh.map((x) => x.file)); fresh.forEach((x) => x.url && URL.revokeObjectURL(x.url)); } };
}
export const upload = (owner, id, list) => list.length && act(async () => { const made = await attach(owner, id, list); toast(made.length > 1 ? `Добавлено файлов: ${made.length}` : 'Файл добавлен'); return made; });
