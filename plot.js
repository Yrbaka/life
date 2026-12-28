// Линия по датам: силовые и показатели. Наведи или нажми на точку, чтобы увидеть значение.
import { h, short } from './ui.js';
const NS = 'http://www.w3.org/2000/svg';
const put = (svg, n, a, text) => { const e = document.createElementNS(NS, n); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); if (text != null) e.textContent = text; svg.append(e); return e; };
const num = (n) => new Intl.NumberFormat('ru', { maximumFractionDigits: 2 }).format(n);
export function plot(points, { unit = '', color = 'var(--accent)', label = '', height = 260, tight = false } = {}) {
  const box = h('div.plotbox', { style: { height: `${height}px` } }), tip = h('div.plottip', { hidden: true });
  const draw = () => {
    const W = Math.max(260, box.clientWidth), H = height, L = 44, R = 18, T = 26, B = 28;
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `${label}: ${points.map((p) => `${short(p.date)} ${num(p.value)}`).join(', ')}`);
    const vals = points.map((p) => p.value), top = Math.max(...vals), low = Math.min(...vals), span = tight ? Math.max(top - low, 0.8) : Math.max(top - low, top * 0.08, 1), step = [...(tight ? [0.2, 0.5] : []), 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 500].find((s) => span / s <= 4) || 1000;
    const lo = Math.max(0, Math.floor((low - span * 0.15) / step) * step), hi = Math.ceil((top + span * 0.1) / step) * step, t0 = Date.parse(points[0].date), t1 = Date.parse(points.at(-1).date);
    const x = (p, i) => (t1 > t0 ? L + 8 + (Date.parse(p.date) - t0) / (t1 - t0) * (W - L - R - 8) : (W + L) / 2), y = (v) => H - B - (v - lo) / (hi - lo) * (H - T - B);
    for (let v = lo; v <= hi + 1e-9; v += step) { put(svg, 'line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: 'var(--line)' }); put(svg, 'text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end', fill: 'var(--soft)', 'font-size': 13 }, num(v)); }
    put(svg, 'text', { x: L + 8, y: H - 6, fill: 'var(--soft)', 'font-size': 13 }, short(points[0].date));
    if (t1 > t0) put(svg, 'text', { x: W - R, y: H - 6, 'text-anchor': 'end', fill: 'var(--soft)', 'font-size': 13 }, short(points.at(-1).date));
    const at = points.map((p, i) => [x(p, i), y(p.value)]);
    put(svg, 'polyline', { points: at.map((p) => p.join()).join(' '), fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round' });
    const last = at.at(-1), sky = Math.min(...at.filter((p) => p[0] > last[0] - 70).map((p) => p[1])); put(svg, 'text', { x: last[0], y: Math.max(14, sky - 12), 'text-anchor': points.length > 1 ? 'end' : 'middle', fill: 'var(--ink)', 'font-size': 15, 'font-weight': 600 }, `${num(vals.at(-1))} ${unit}`);
    const dots = at.map(([cx, cy]) => put(svg, 'circle', { cx, cy, r: at.length > 60 ? 2.5 : 4, fill: color, stroke: 'var(--bg)', 'stroke-width': 2 }));
    const near = (e) => { const r = svg.getBoundingClientRect(), mx = e.clientX - r.left; let k = 0; at.forEach((p, i) => { if (Math.abs(p[0] - mx) < Math.abs(at[k][0] - mx)) k = i; }); dots.forEach((d, i) => d.setAttribute('r', i === k ? 6 : at.length > 60 ? 2.5 : 4)); tip.hidden = false; tip.textContent = `${short(points[k].date)}: ${points[k].note || `${num(points[k].value)} ${unit}`}`; tip.style.left = `${Math.max(0, Math.min(W - tip.offsetWidth, at[k][0] - tip.offsetWidth / 2))}px`; tip.style.top = `${Math.max(0, at[k][1] - 44)}px`; };
    svg.addEventListener('pointermove', near); svg.addEventListener('pointerdown', near); svg.addEventListener('pointerleave', () => { tip.hidden = true; });
    box.replaceChildren(svg, tip);
  };
  let was = 0; new ResizeObserver(() => { if (box.clientWidth && box.clientWidth !== was) { was = box.clientWidth; draw(); } }).observe(box);
  return box;
}
