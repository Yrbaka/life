// «Сколько сделал на самом деле»: окно после галочки.
import { S, h, btn, ib, icon, dialog, dur } from './ui.js';

export const wants = (minutes) => S.settings.ask_time === '1' && minutes > 0;
// plan: минуты по плану, value: что уже известно (таймер). save(минуты). Закрыл окно: остаётся как было.
export function askTook({ title, plan, value, save }) {
  let v = Math.max(1, value || plan), typed = '';
  const top = Math.max(plan, v, 10), out = h('input', { type: 'number', min: 1, max: 1440, step: 1, inputmode: 'numeric', 'aria-label': 'Сколько минут сделал', oninput: () => { typed = out.value; v = Math.max(0, Math.min(1440, Math.round(Number(out.value) || 0))); paint(true); } });
  const range = h('input', { type: 'range', min: 1, max: top, step: 1, 'aria-label': 'Сделано минут', oninput: () => { v = Number(range.value); typed = ''; paint(); } });
  const note = h('p.muted.small'), chips = h('div.chips');
  const marks = [...new Set([0.25, 0.5, 0.75, 1].map((k) => Math.max(1, k < 1 && plan >= 20 ? Math.round(plan * k / 5) * 5 : Math.round(plan * k))))];
  const paint = (own) => {
    if (!own) out.value = v;
    range.value = Math.min(v, top); range.style.setProperty('--p', `${(Math.min(v, top) - 1) / Math.max(1, top - 1) * 100}%`);
    note.textContent = v > plan ? `На ${dur(v - plan)} больше, чем в плане` : v === plan ? 'Ровно по плану' : v ? `Это ${Math.round(v / plan * 100)}% от плана` : 'Ноль минут: галочка снимется';
    chips.replaceChildren(...marks.map((m) => h('button.chip', { type: 'button', 'aria-pressed': String(m === v), onclick: () => { v = m; paint(); } }, m === plan ? `Всё, ${dur(m)}` : dur(m))));
  };
  const step = (n) => { v = Math.max(1, Math.min(1440, v + n)); paint(); };
  const el = dialog(title, h('form', { onsubmit: async (e) => { e.preventDefault(); el.close(); await save(typed === '' || out.value !== '' ? v : plan); } },
    h('p.muted', `Сколько из ${dur(plan)} сделал?`), h('div.bigstep', ib('minus', 'Меньше на 5', () => step(-5)), h('label', out, h('span.muted', 'мин')), ib('plus', 'Больше на 5', () => step(5))),
    range, chips, note, h('footer', btn('Как в плане', () => el.close(), { kind: 'plain' }), h('button.btn.primary', 'Записать'))), { cls: 'took' });
  paint(); out.focus(); out.select();
}
