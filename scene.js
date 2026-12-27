// Фон экрана «Сегодня», время года и украшение у названия.
import { S, h, btn, icon, dialog, ask, toast } from './ui.js';
import { api, t, act } from './api.js';
import { blobUrl } from './store.js';
import { thumb, pick, upload } from './media.js';

const NAMES = { winter: 'Зима', spring: 'Весна', summer: 'Лето', autumn: 'Осень' };
export function season() { const s = S.settings.season; if (NAMES[s]) return s; if (s === 'off') return null; const m = new Date().getMonth(); return ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][m]; }
const box = document.getElementById('scene');
let shown = null;

// Снег, лепестки, светлячки или листья поверх нарисованного пейзажа
function falling(kind) {
  const n = innerWidth < 760 ? 16 : 34;
  return h('div.fall', { class: kind }, Array.from({ length: n }, () => { const s = Math.random(); return h('i', { style: { left: `${Math.random() * 104 - 2}%`, '--s': (0.5 + s).toFixed(2), '--t': `${(16 - s * 7).toFixed(1)}s`, '--d': `${(-Math.random() * 16).toFixed(1)}s`, '--x': `${Math.round(Math.random() * 160 - 60)}px`, top: kind === 'summer' ? `${45 + Math.random() * 50}%` : null } }); }));
}
export function brand() { const s = season(); return h('div.brand', h('span', 'LIFE'), s && h('img', { src: `logo-${s}.svg`, alt: '', width: 84, height: 56 })); }

export async function drawScene(on) {
  const root = document.documentElement, s = season();
  if (s) root.dataset.season = s; else delete root.dataset.season;
  let bg = S.settings.bg;
  if (bg === 'shuffle') { const d = new Date(), day = Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); bg = S.bgs.length ? String(S.bgs[day % S.bgs.length].id) : 'season'; }
  const file = S.bgs.find((f) => String(f.id) === bg);
  if (!file && bg !== 'none') bg = 'season';
  const active = on && bg !== 'none' && (!!file || !!s || S.settings.season === 'off');
  document.body.classList.toggle('scenic', active);
  box.hidden = !active;
  box.style.setProperty('--dim', `${S.settings.bg_dim}%`);
  const key = file ? `f${file.id}` : `s${s || 'winter'}`;
  if (!active || key === shown) return; // гифка не должна начинаться заново при каждой галочке
  shown = key;
  if (!file) { const k = s || 'winter'; box.replaceChildren(h('div.pic', { style: { backgroundImage: `url(scene-${k}.svg)` } }), falling(k)); return; }
  try {
    const url = await blobUrl(file.blob, file.mime);
    if (shown !== key) return;
    const v = /^video\//.test(file.mime) ? h('video.pic', { src: url, loop: true, playsinline: true, autoplay: true }) : h('img.pic', { src: url, alt: '' });
    if (v.tagName === 'VIDEO') { v.muted = true; v.play?.().catch(() => {}); }
    box.replaceChildren(v);
  } catch (e) { shown = null; box.replaceChildren(h('div.pic', { style: { backgroundImage: `url(scene-${s || 'winter'}.svg)` } })); }
}

const save = (data) => act(() => api('settings', 'PATCH', data));
export function sceneSettings(redraw = () => {}) {
  const set = async (data) => { await save(data); redraw(); };
  const tile = (value, label, pic, file) => h('div.bgtile', h('button', { type: 'button', 'aria-pressed': String(S.settings.bg === value), 'data-f': `bg-${value}`, onclick: () => set({ bg: value }) }, pic, h('small', label)),
    file && h('button.ib', { type: 'button', 'aria-label': `Удалить фон: ${file.name}`, onclick: async () => { if (!await ask('Удалить этот фон?', 'Он исчезнет на всех устройствах.', 'Удалить')) return; await act(async () => { if (S.settings.bg === value) await api('settings', 'PATCH', { bg: 'season' }); await t('files').del(file.id); }); redraw(); } }, icon('x')));
  const range = h('input', { type: 'range', min: 0, max: 85, step: 5, value: S.settings.bg_dim, 'aria-label': 'Затемнение фона', style: { '--p': `${S.settings.bg_dim / 0.85}%` }, oninput: () => { range.style.setProperty('--p', `${range.value / 0.85}%`); box.style.setProperty('--dim', `${range.value}%`); }, onchange: () => set({ bg_dim: Number(range.value) }) });
  return h('div', h('div.bgs', tile('season', 'Пейзаж по сезону', h('span.thumb', h('img', { src: `scene-${season() || 'winter'}.svg`, alt: '' }))), tile('none', 'Без фона', h('span.thumb.doc', icon('x'))),
    S.bgs.length > 1 && tile('shuffle', 'Каждый день новый', h('span.thumb.doc', icon('images'))), S.bgs.map((f) => tile(String(f.id), f.name.replace(/\.\w+$/, ''), thumb(f), f)),
    h('div.bgtile', h('button', { type: 'button', onclick: async () => { const made = await upload('bg', null, await pick({ accept: 'image/*,video/mp4,video/webm' })); if (made?.length) await set({ bg: String(made[0].id) }); } }, h('span.thumb.doc', icon('upload')), h('small', 'Добавить своё')))),
    h('p.muted.small', { style: { margin: '10px 0' } }, 'Подойдут гифки, картинки и короткие видео mp4 до 20 МБ. Видео легче гифки и меньше нагружает телефон.'),
    h('div.f', h('span.lb', 'Затемнение, чтобы текст читался'), range),
    h('div.f', h('label', { for: 's-season' }, 'Время года'), h('select', { id: 's-season', 'data-f': 'season', onchange: (e) => set({ season: e.target.value }) }, [['auto', 'Меняется само'], ...Object.entries(NAMES), ['off', 'Без сезонов']].map(([v, l]) => h('option', { value: v, selected: S.settings.season === v }, l)))));
}
export function sceneDialog() { const body = h('div'), draw = () => body.replaceChildren(sceneSettings(draw)); draw(); dialog('Фон', body, { cls: 'wide' }); }
