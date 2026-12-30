// Рисование поверх фото: карандаш, стрелка, рамка, текст. Всё происходит на устройстве.
import { h, btn, icon, dialog, form, toast } from './ui.js';

const COLORS = [['#ff4d4f', 'Красный'], ['#ffd21f', 'Жёлтый'], ['#2fd36b', 'Зелёный'], ['#3b9cff', 'Синий'], ['#ffffff', 'Белый'], ['#111111', 'Чёрный']], TOOLS = [['pen', 'Карандаш', 'pen-line'], ['arrow', 'Стрелка', 'move-up-right'], ['box', 'Рамка', 'square'], ['text', 'Текст', 'type']];
let color = COLORS[0][0], tool = 'pen', thick = 1;

function paint(pen, s) {
  pen.strokeStyle = pen.fillStyle = s.color; pen.lineWidth = s.w; pen.lineCap = pen.lineJoin = 'round'; const [a] = s.at, b = s.at.at(-1);
  if (s.tool === 'text') { pen.font = `700 ${s.w * 6}px ${getComputedStyle(document.body).fontFamily}`; pen.textBaseline = 'middle'; pen.lineWidth = s.w; pen.strokeStyle = /ff{5}|ffd21f|2fd36b/.test(s.color) ? 'rgba(0,0,0,.75)' : 'rgba(255,255,255,.85)'; s.text.split('\n').forEach((line, i) => { pen.strokeText(line, a[0], a[1] + i * s.w * 7.4); pen.fillText(line, a[0], a[1] + i * s.w * 7.4); }); return; }
  pen.beginPath();
  if (s.tool === 'box') { pen.strokeRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); return; }
  if (s.tool === 'arrow') { const t = Math.atan2(b[1] - a[1], b[0] - a[0]), n = Math.min(s.w * 5, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.6); pen.moveTo(...a); pen.lineTo(...b); for (const k of [-0.5, 0.5]) { pen.moveTo(...b); pen.lineTo(b[0] - n * Math.cos(t + k), b[1] - n * Math.sin(t + k)); } pen.stroke(); return; }
  pen.moveTo(...a); if (s.at.length === 1) pen.lineTo(a[0] + 0.1, a[1]);
  for (let i = 1; i < s.at.length; i++) { const p = s.at[i], q = s.at[i + 1]; if (q) pen.quadraticCurveTo(...p, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); else pen.lineTo(...p); }
  pen.stroke();
}
// Открыть картинку для рисования. Ответ: новый файл или null, если передумал.
export async function sketch(url, name = 'Фото.png') {
  const img = new Image(); img.src = url; try { await img.decode(); } catch { toast('Эту картинку открыть не получилось'); return null; }
  // Мелкие скриншоты увеличиваются, иначе линии выйдут грубыми
  const k = Math.min(Math.max(1, Math.min(3, 1100 / img.naturalWidth)), 2400 / Math.max(img.naturalWidth, img.naturalHeight)), W = Math.round(img.naturalWidth * k), H = Math.round(img.naturalHeight * k), base = Math.max(3, Math.round(Math.max(W, H) / 260));
  return new Promise((ok) => {
    const canvas = h('canvas', { width: W, height: H, 'aria-label': 'Рисуй здесь', tabindex: 0 }), pen = canvas.getContext('2d'), done = []; let cur = null, out = null;
    pen.imageSmoothingQuality = 'high';
    const draw = () => { pen.fillStyle = '#fff'; pen.fillRect(0, 0, W, H); pen.drawImage(img, 0, 0, W, H); for (const s of done) paint(pen, s); if (cur) paint(pen, cur); undo.disabled = clear.disabled = !done.length; };
    const at = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    canvas.addEventListener('pointerdown', (e) => { if (e.button || cur) return; e.preventDefault(); const p = at(e), s = { tool, color, w: Math.max(base, 3.5 * W / canvas.getBoundingClientRect().width) * thick, at: [p] };
      if (tool === 'text') { form({ title: 'Подпись на фото', action: 'Поставить', fields: [{ name: 'text', label: 'Текст', type: 'textarea', required: true }], save: async (v) => { done.push({ ...s, text: v.text.trim() }); draw(); } }); return; }
      canvas.setPointerCapture(e.pointerId); cur = s; draw(); });
    canvas.addEventListener('pointermove', (e) => { if (!cur) return; if (cur.tool === 'pen') for (const x of e.getCoalescedEvents?.() || [e]) cur.at.push(at(x)); else cur.at[1] = at(e); draw(); });
    const end = () => { if (cur && (cur.tool === 'pen' || cur.at.length > 1)) done.push(cur); cur = null; draw(); };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', () => { cur = null; draw(); });
    const pickers = (list, now, set, make) => { const box = h('div.dtools', { role: 'group' }); const show = () => box.replaceChildren(...list.map((x) => { const b = make(x); b.setAttribute('aria-pressed', String(x[0] === now())); b.addEventListener('click', () => { set(x[0]); show(); }); return b; })); show(); return box; };
    const undo = btn('Отменить', () => { done.pop(); draw(); }, { ic: 'undo-2', kind: 'plain' }), clear = btn('Стереть всё', () => { done.length = 0; draw(); }, { ic: 'eraser', kind: 'plain' });
    const el = dialog('Нарисуй на фото', h('div.sketch', h('div.dbar', pickers(TOOLS, () => tool, (v) => { tool = v; }, ([, label, ic]) => h('button', { type: 'button', title: label, 'aria-label': label }, icon(ic), h('small', label))), pickers(COLORS, () => color, (v) => { color = v; }, ([c, label]) => h('button.ink', { type: 'button', title: label, 'aria-label': label, style: { '--k': c } })), pickers([[1, 'Тонко'], [2, 'Толсто']], () => thick, (v) => { thick = v; }, ([n, label]) => h('button.fat', { type: 'button', title: label, 'aria-label': label, style: { '--n': `${n * 5}px` } }))),
      h('div.stagebox', canvas), h('footer', undo, clear, h('span.grow'), btn('Готово', async () => { if (!done.length) { el.close(); return; } const jpg = W * H > 2.5e6; const blob = await new Promise((r) => { canvas.toBlob(r, jpg ? 'image/jpeg' : 'image/png', 0.9); }); if (!blob) { toast('Не получилось сохранить рисунок'); return; } out = new File([blob], `${name.replace(/\.\w+$/, '')}.${jpg ? 'jpg' : 'png'}`, { type: blob.type }); el.close(); }, { ic: 'check', kind: 'primary' }))), { cls: 'photo', onclose: () => ok(out) });
    el.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); done.pop(); draw(); } });
    draw();
  });
}
