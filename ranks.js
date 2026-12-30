// Звания вместо процентов: уровни FACEIT и медали Dota 2. В базе лежат Elo или MMR, звание считается отсюда.
import { S, h, areaOf } from './ui.js';

// Границы FACEIT официальные. Границы медалей Valve не публикует, это принятые в сообществе значения на осень 2026.
const FACEIT = [100, 501, 751, 901, 1051, 1201, 1351, 1531, 1751, 2001];
const DOTA = [['Рекрут', 0], ['Страж', 770], ['Рыцарь', 1540], ['Герой', 2310], ['Легенда', 3080], ['Властелин', 3850], ['Божество', 4620], ['Титан', 5620]];
const heat = ['var(--soft)', 'var(--c-green)', 'var(--c-green)', 'var(--c-yellow)', 'var(--c-yellow)', 'var(--c-yellow)', 'var(--c-yellow)', 'var(--c-orange)', 'var(--c-orange)', 'var(--c-red)'];
const metal = ['var(--soft)', 'var(--c-orange)', 'var(--c-aqua)', 'var(--c-green)', 'var(--c-yellow)', 'var(--c-blue)', 'var(--c-violet)', 'var(--c-red)'];

// tiers: крупные ступени (уровень или медаль), ranks: каждое звание по отдельности
export const SCALES = {
  faceit: { label: 'Уровни FACEIT', unit: 'Elo', tiers: FACEIT.map((at, i) => ({ name: `LVL ${i + 1}`, mark: i + 1, at, color: heat[i] })) },
  dota: { label: 'Медали Dota 2', unit: 'MMR', tiers: DOTA.map(([name, at], i) => ({ name, at, color: metal[i], stars: i < 7 ? 5 : 0 })) },
};
for (const s of Object.values(SCALES)) {
  s.ranks = s.tiers.flatMap((tier, i) => (tier.stars ? [0, 1, 2, 3, 4].map((k) => ({ tier: i, star: k + 1, name: `${tier.name} ${k + 1}`, at: tier.at + Math.round((s.tiers[i + 1].at - tier.at) / 5) * k })) : [{ tier: i, name: tier.name, at: tier.at }]));
}
export const rankOf = (scale, points) => SCALES[scale].ranks.findLast((r) => points >= r.at) || SCALES[scale].ranks[0];
export const guessScale = (areaId) => { const n = areaOf(Number(areaId))?.name || ''; return /dota|дота/i.test(n) ? 'dota' : /cs ?2|counter|faceit|кс ?2/i.test(n) ? 'faceit' : 'percent'; };
export const isRanked = (g) => !!SCALES[g.scale] && g.rank_now != null && g.rank_to != null;
const num = (n) => new Intl.NumberFormat('ru').format(n);

export function badge(scale, points, props = {}) {
  const r = points == null ? null : rankOf(scale, points), tier = r && SCALES[scale].tiers[r.tier];
  const pic = scale === 'dota' && r && S.medals[r.tier + 1];
  if (pic) return h('span.badge.pic', { class: props.class?.includes('aim') ? 'aim' : '' }, h('img', { src: pic, alt: '' }));
  return h('span.badge', { class: scale, ...props, style: { '--c': tier?.color || 'var(--soft)' } }, h('b', !r ? '?' : tier.mark || r.star || '★'));
}

// Лестница от начала шкалы до цели: пройденное залито цветом своей ступени
export function ladder(g) {
  const { tiers, unit, ranks } = SCALES[g.scale], now = rankOf(g.scale, g.rank_now), to = rankOf(g.scale, g.rank_to), next = ranks[ranks.indexOf(now) + 1];
  const won = g.rank_now >= g.rank_to;
  const parts = tiers.filter((x) => x.at < g.rank_to).map((x) => {
    const full = tiers[tiers.indexOf(x) + 1]?.at ?? g.rank_to, end = Math.min(full, g.rank_to);
    return h('span', { title: x.name, style: { '--c': g.scale === 'dota' ? tiers[now.tier].color : x.color, flexGrow: (end - x.at) / (full - x.at) } }, h('i', { style: { width: `${Math.max(0, Math.min(1, (g.rank_now - x.at) / (end - x.at))) * 100}%` } }));
  });
  const note = won ? `${num(g.rank_now)} ${unit}, цель достигнута` : `${num(g.rank_now)} ${unit}, ${next && next.at < g.rank_to ? `до ${next.name} ещё ${num(next.at - g.rank_now)}, ` : ''}до цели ${num(g.rank_to - g.rank_now)}`;
  return h('div.rank', badge(g.scale, g.rank_now), h('div.grow', h('div.rankhead', h('strong', now.name), !won && h('span.muted.small', to.name)), h('div.ladder', { role: 'img', 'aria-label': `Сейчас ${now.name}, цель ${to.name}` }, parts), h('p.muted.small.num', note)), !won && badge(g.scale, g.rank_to, { class: `${g.scale} aim` }));
}

// ---------- цель числом: килограммы, километры, гривны ----------
export const isNum = (g) => g.scale === 'number' && g.num_to != null;
const n2 = (n) => String(Math.round(n * 100) / 100).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))(?<!,\d*)/g, ' ');
export const sayNum = (g, n) => `${n2(n)} ${g.unit || 'кг'}`;
export const numWon = (g) => g.num_now != null && (g.num_to < (g.num_from || 0) ? g.num_now <= g.num_to : g.num_now >= g.num_to);
// Ступени по дороге: каждые 10 кг, каждые 5 кг – столько, чтобы вышло не больше десяти
export function marks(g) { const a = g.num_from || 0, b = g.num_to, all = Math.abs(b - a); if (!all) return [b]; let step = 0.1; for (const m of [0.1, 1, 10, 100, 1000, 1e4, 1e5, 1e6]) { const f = [1, 2, 2.5, 5].map((x) => x * m).find((x) => all / x <= 10); if (f) { step = f; break; } } const out = [], dir = b > a ? 1 : -1; let x = dir > 0 ? Math.floor(a / step + 1 + 1e-9) * step : Math.ceil(a / step - 1 - 1e-9) * step; while (dir > 0 ? x < b - 1e-9 : x > b + 1e-9) { out.push(Math.round(x * 100) / 100); x += dir * step; } return [...out, b]; }
export const reached = (g, n, mark) => (g.num_to < (g.num_from || 0) ? n <= mark : n >= mark);
export function numLine(g) {
  const from = g.num_from || 0, now = g.num_now ?? from, list = [from, ...marks(g)];
  const parts = list.slice(1).map((b, i) => { const a = list[i]; return h('span', { title: sayNum(g, b), style: { flexGrow: Math.abs(b - a), '--c': 'var(--accent)' } }, h('i', { style: { width: `${Math.max(0, Math.min(1, (now - a) / (b - a))) * 100}%` } })); });
  return h('div.rank.numline', h('div.grow', h('div.rankhead', h('strong', sayNum(g, now)), h('span.muted.small', `цель ${sayNum(g, g.num_to)}`)), h('div.ladder', { role: 'img', 'aria-label': `Сейчас ${sayNum(g, now)}, цель ${sayNum(g, g.num_to)}` }, parts), h('p.muted.small.num', numWon(g) ? 'Цель достигнута' : `осталось ${sayNum(g, Math.abs(g.num_to - now))}${g.num_from ? `, начинал с ${sayNum(g, from)}` : ''}`)));
}

// Что изменилось за период, для «Истории»
export function rankDelta(g) {
  if (g.rank_from == null) return 'За период без изменений';
  const d = g.rank_till - g.rank_from, a = rankOf(g.scale, g.rank_from).name, b = rankOf(g.scale, g.rank_till).name;
  return `За период ${d < 0 ? '−' : '+'}${num(Math.abs(d))} ${SCALES[g.scale].unit}${a === b ? '' : `: ${a} → ${b}`}`;
}

// Поле формы: два звания, «сейчас» и «цель». Нажал на ступень, или ввёл точные Elo/MMR.
export function rankField(row) {
  return { name: 'rank', type: 'custom', spread: true, show: (v) => !!SCALES[v.scale], make: () => {
    const kept = SCALES[row?.scale] ? { [row.scale]: { rank_now: row.rank_now, rank_to: row.rank_to } } : {};
    let scale = null, side = 'rank_now';
    const box = h('div.ranks');
    const state = () => (kept[scale] ||= { rank_now: null, rank_to: scale === 'faceit' ? SCALES.faceit.tiers[(/\b(10|[1-9]) ?(?:lvl|level|лвл|уров)/i.exec(row?.title || '')?.[1] || 10) - 1].at : SCALES.dota.tiers.at(-1).at });
    function draw() {
      const { tiers, ranks, unit } = SCALES[scale], v = state(), points = v[side], cur = points == null ? null : rankOf(scale, points);
      const pick = (at) => { v[side] = at; draw(); };
      const tab = (key, label) => h('button', { type: 'button', 'aria-pressed': String(side === key), onclick: () => { side = key; draw(); } }, badge(scale, v[key]), h('span', h('small', label), h('strong', v[key] == null ? 'Выбери' : rankOf(scale, v[key]).name)));
      const exact = h('input', { id: 'f-exact', type: 'number', min: 0, max: 20000, step: 1, inputmode: 'numeric', value: points ?? '', placeholder: 'Необязательно', onchange: () => pick(exact.value === '' ? null : Math.max(0, Math.min(20000, Math.round(Number(exact.value))))) });
      box.replaceChildren(...[h('div.sides', tab('rank_now', 'Сейчас'), tab('rank_to', 'Цель')),
        h('div.tiers', { class: scale }, tiers.map((x, i) => h('button', { type: 'button', 'aria-label': x.name, 'aria-pressed': String(cur?.tier === i), onclick: () => pick(x.at) }, badge(scale, x.at, x.stars ? { class: `${scale} plain` } : {}), scale === 'dota' && h('small', x.name)))),
        cur?.star && h('div.seg.stars', { role: 'group', 'aria-label': 'Звёзды' }, ranks.filter((r) => r.tier === cur.tier).map((r) => h('button', { type: 'button', 'aria-label': r.name, 'aria-pressed': String(r === cur), onclick: () => pick(r.at) }, `★ ${r.star}`))),
        h('div.exact', h('label.muted.small', { for: 'f-exact' }, `Точный ${unit}`), exact)].filter(Boolean));
    }
    return { el: box, get: () => (SCALES[scale] ? { ...state() } : {}), sync: (v) => { if (SCALES[v.scale] && v.scale !== scale) { scale = v.scale; side = 'rank_now'; draw(); } } };
  } };
}
