// Шаги: кружок на «Сегодня», раздел «Истории» и настройка айфона.
import { S, h, btn, icon, form, dialog, section, toast, today, addDays, addMonths, toDate, fmt, short, WD, weekday, plural, near } from './ui.js';
import { api, act } from './api.js';
import { stepsMail } from './backend.js';
import { place } from './store.js';

const n0 = (n) => new Intl.NumberFormat('ru', { maximumFractionDigits: 0 }).format(n);
const NS = 'http://www.w3.org/2000/svg';
export function ring(share, size = 40, color = 'var(--c-aqua)') {
  const svg = document.createElementNS(NS, 'svg'), c = 2 * Math.PI * 16;
  svg.setAttribute('viewBox', '0 0 40 40'); svg.setAttribute('width', size); svg.setAttribute('height', size); svg.setAttribute('class', 'ring'); svg.setAttribute('aria-hidden', 'true');
  for (const [stroke, dash] of [['var(--press)', null], [color, `${Math.min(1, share) * c} ${c}`]]) { const e = document.createElementNS(NS, 'circle'); for (const [k, v] of Object.entries({ cx: 20, cy: 20, r: 16, fill: 'none', stroke, 'stroke-width': 5, transform: 'rotate(-90 20 20)', ...(dash && { 'stroke-dasharray': dash, 'stroke-linecap': share > 0 ? 'round' : 'butt' }) })) e.setAttribute(k, v); if (!dash || share > 0) svg.append(e); }
  return svg;
}
export const stepsForm = (date, n) => form({ title: `Шаги, ${near(date)}`, value: { n }, fields: [{ name: 'n', label: 'Сколько шагов', type: 'number', min: 0, max: 200000, step: 1 }], save: async (v) => { await api(`walk/${date}`, 'PUT', { n: v.n }); await S.refresh(); } });
export function stepsLine(date, n) {
  if (date > today() || (n == null && !stepsMail()?.ok)) return null;
  const goal = Number(S.settings.steps_goal) || 8000;
  return h('button.chip.sleep.walk', { type: 'button', 'data-f': 'walk', title: `Цель ${n0(goal)}. Нажми, чтобы поправить`, onclick: () => stepsForm(date, n) }, ring((n || 0) / goal, 30), h('span', n == null ? 'Шагов пока нет' : [h('strong.num', n0(n)), ` ${plural(n, 'шаг', 'шага', 'шагов').replace(/^\d+ /, '')}`]));
}

export async function stepsSection(mode, from, to, hover, openMonth) {
  const by = await api(`walk?from=${from}&to=${to}`), days = Object.keys(by), goal = Number(S.settings.steps_goal) || 8000, total = days.reduce((s, d) => s + by[d], 0), cols = [];
  if (!days.length) return section('Шаги', null, h('p.empty', 'Шаги появятся, когда подключишь айфон. Можно и записывать самому.'), h('div.row.wrap', btn('Подключить айфон', stepsGuide, { ic: 'smartphone' }), btn('Записать', () => stepsForm(today(), null), { kind: 'plain' })));
  if (mode === 'year') for (let i = 0; i < 12; i++) { const s = addMonths(from, i), l = days.filter((d) => d.startsWith(s.slice(0, 7))), sum = l.reduce((a, d) => a + by[d], 0), avg = l.length ? sum / l.length : 0, name = fmt(s, { month: 'long' }); cols.push({ v: avg, label: fmt(s, { month: 'short' }).slice(0, 3), tip: l.length ? `${name}: ${n0(sum)} шагов, в среднем ${n0(avg)} в день` : `${name}: нет записей`, run: () => openMonth(s) }); }
  else for (let d = from; d <= to; d = addDays(d, 1)) { const x = d, k = toDate(d).getDate(); cols.push({ v: by[d] || 0, off: d > today(), label: mode === 'week' ? WD[weekday(d)] : k === 1 || k % 5 === 0 ? k : '', tip: `${short(d)}: ${by[d] == null ? 'нет записи' : `${n0(by[d])} шагов`}`, run: () => stepsForm(x, by[x]) }); }
  const peak = Math.max(goal * 1.15, ...cols.map((c) => c.v)), best = days.reduce((a, b) => (by[b] > by[a] ? b : a)), hit = days.filter((d) => by[d] >= goal).length;
  return section('Шаги', h('span.muted.num', `в среднем ${n0(total / days.length)} в день`), h('div.tiles', { style: { marginBottom: '6px' } }, h('div', h('b.num', n0(total)), h('span.muted', { week: 'за неделю', month: 'за месяц', year: 'за год' }[mode])), h('div', h('b.num', `${hit} из ${days.length}`), h('span.muted', 'дней с выполненной целью')), h('div', h('b.num', n0(by[best])), h('span.muted', `лучший день, ${short(best)}`))),
    h('div.sleepchart.walkchart', { class: `by-${mode}`, style: { '--n': cols.length, '--goal': goal / peak } }, cols.map((c) => h('button', { type: 'button', disabled: c.off, 'aria-label': c.tip, ...hover(c.tip), onclick: c.run }, h('span.plot', c.v > 0 && h('i', { class: c.v >= goal ? 'full' : '', style: { height: `${c.v / peak * 100}%` } }, mode !== 'month' && c.v >= peak * 0.16 && h('span.num', (c.v / 1000).toFixed(1).replace('.', ',')))), h('small', c.label)))),
    h('p.muted.small', `Пунктир: цель, ${n0(goal)}.${mode === 'month' ? '' : ` На столбиках тысячи шагов${mode === 'year' ? ' в среднем за день' : ''}.`}`));
}

// ---------- настройка айфона ----------
const copyBtn = (text) => btn('Копировать', async (e) => { try { await navigator.clipboard.writeText(text); toast('Скопировано'); } catch { toast('Выдели текст и скопируй вручную'); } });
const give = (text) => h('div.give', h('code.code', text), copyBtn(text));
export function stepsGuide() {
  const { owner, repo } = place(), step = (title, ...body) => h('li', h('b', title), ...body);
  dialog('Шаги с айфона', h('div.guide',
    h('p', 'Настраивается один раз, минут за десять. Открой это окно на айфоне: так удобнее копировать.'),
    h('div.warn', h('p.small', 'Число шагов уходит в твоё закрытое хранилище обычным текстом, чтобы его мог отправить сам айфон. LIFE забирает его, шифрует и удаляет файл, но в истории хранилища след остаётся. Больше ничего открытым не отправляется.')),
    h('h3', '1. Отдельный ключ для айфона'),
    h('ol', step('Открой ', h('a', { href: 'https://github.com/settings/personal-access-tokens/new', target: '_blank', rel: 'noopener noreferrer' }, 'создание токена на GitHub'), '.'),
      step('Token name: ', 'шаги. Expiration: год.'), step('Repository access: ', `Only select repositories, выбери ${repo}.`), step('Permissions: ', 'Add permissions, Contents, затем Access: Read and write.'), step('Generate token. ', 'Скопируй ключ, он понадобится ниже. Никому его не показывай.')),
    h('h3', '2. Команда'),
    h('p.muted.small', 'Приложение «Команды», плюс в углу. Каждое действие ищи по названию через поиск внизу. В разных версиях iOS названия чуть отличаются, в скобках английские.'),
    h('ol', step('Найти образцы здоровья ', '(Find Health Samples). Тип: Шаги. Дата начала: за последние 7 дней. Группировать по: День.'),
      step('Повторить с каждым ', '(Repeat with Each). Внутрь повтора поставь следующее действие.'),
      step('Текст ', '(Text), внутри повтора. Вставь переменную «Объект повтора», нажми на неё и выбери «Дата начала», формат свой: ', give('yyyy-MM-dd'), 'Затем пробел и ещё раз «Объект повтора», у него выбери «Значение».'),
      step('Текст ', 'ещё один, уже после конца повтора. Вставь в него «Результаты повтора».'),
      step('Кодировать Base64 ', '(Base64 Encode). Переносы строк: нет.'),
      step('Текст ', 'с адресом. Вставь это: ', give(`https://api.github.com/repos/${owner}/${repo}/contents/steps/`), 'Сразу после последней косой черты вставь переменную «Текущая дата» со своим форматом:', give('yyyy-MM-dd-HHmmss'), 'и допиши в конце ', h('code', '.txt')),
      step('Получить содержимое URL ', '(Get Contents of URL). URL: текст из предыдущего шага. Нажми «Показать больше».', h('ul', h('li', 'Метод: PUT'), h('li', 'Заголовок ', h('code', 'Authorization'), ', значение: слово ', h('code', 'Bearer'), ', пробел и ключ из первой части'), h('li', 'Тело запроса: JSON. Поле ', h('code', 'message'), ', текст ', h('code', 'steps'), '. Поле ', h('code', 'content'), ', переменная «Закодировано в Base64»'))),
      step('Запусти команду ', 'кнопкой внизу и разреши доступ к шагам и сайту. Через минуту шаги появятся здесь.')),
    h('h3', '3. Чтобы работало само'),
    h('ol', step('Вкладка «Автоматизация», ', 'плюс, «Приложение». Выбери то, что открываешь каждый день, и «Открыто».'), step('Отметь «Немедленный запуск» ', 'и выбери команду.')),
    h('p.muted.small', 'Почему не по времени: пока айфон заблокирован, он не отдаёт данные о здоровье. А когда открываешь приложение, он точно разблокирован. Команда каждый раз отправляет неделю, поэтому пропущенные дни подтянутся. Если есть часы и шагов выходит больше, чем в «Здоровье», добавь в первое действие фильтр «Источник».'),
    mailNote()), { cls: 'wide' });
}
export function mailNote() {
  const m = stepsMail();
  if (!m) return h('p.muted.small', 'От айфона пока ничего не приходило.');
  const at = new Date(m.at).toLocaleString('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  return m.ok ? h('p.small.resttext', `Последний раз шаги пришли: ${at}.`) : h('div.warn', h('p.small', `${at} что-то пришло, но числа шагов там не видно. Проверь действия «Текст». Вот что пришло:`), h('code.code', m.raw || 'пусто'));
}
