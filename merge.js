// Слияние изменений с разных устройств. Время хранится у каждого поля, побеждает более позднее.
// Запись: { v: {поле: значение}, t: когда создана, m?: {поле: когда изменено}, d?: когда удалена }
export const alive = (r) => !!r && !(r.d >= r.t);
const stamp = (r, k) => (k in r.v ? r.m?.[k] ?? r.t : -1);
export function mergeRow(a, b) {
  if (!a) return b;
  if (!b) return a;
  const d = Math.max(a.d || 0, b.d || 0);
  if (a.t !== b.t) { // запись создана заново: старая жизнь записи больше не влияет
    const { d: _, ...late } = a.t > b.t ? a : b;
    return d >= late.t ? { v: {}, t: late.t, d } : d ? { ...late, d } : late;
  }
  const v = {}, m = {}, t = a.t;
  for (const k of new Set([...Object.keys(a.v), ...Object.keys(b.v)])) {
    const x = stamp(a, k), y = stamp(b, k);
    // При равном времени обе стороны выберут одно и то же значение
    const first = x !== y ? x > y : JSON.stringify(a.v[k]) >= JSON.stringify(b.v[k]);
    v[k] = first ? a.v[k] : b.v[k];
    const at = Math.max(x, y);
    if (at !== t) m[k] = at;
  }
  const out = { v, t };
  if (Object.keys(m).length) out.m = m;
  if (d) out.d = d;
  if (out.d >= t) out.v = {}, delete out.m; // от удалённой записи остаётся только отметка
  return out;
}
export const mergeRows = (a, b) => { const out = { ...a }; for (const [id, r] of Object.entries(b)) out[id] = mergeRow(a[id], r); return out; };
const canon = (r) => (Array.isArray(r) || r === null || typeof r !== 'object' ? r : Object.fromEntries(Object.keys(r).sort().map((k) => [k, canon(r[k])])));
export const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
