// Точка входа: навигация, обновление экрана, синхронизация, напоминания.
import { S, h, icon, menu, toast, today } from './ui.js';
import { api, t } from './api.js';
import { status, onChange, sync, boot as openStore } from './store.js';
import { isEmpty } from './transfer.js';
import { startDevices } from './devices.js';
import { setupView, unlockView, welcomeView } from './setup.js';
import { quickAdd } from './forms.js';
import { brand, drawScene } from './scene.js';
import { todayView } from './view-today.js';
import { calendarView } from './view-calendar.js';
import { areasView, areaView } from './view-areas.js';
import { goalsView, goalView } from './view-goals.js';
import { habitsView } from './view-habits.js';
import { listsView } from './view-lists.js';
import { historyView } from './view-history.js';
import { settingsView } from './view-settings.js';
import { folderView } from './view-folder.js';
import { gymView } from './view-gym.js';
import { thoughtsView, thoughtView } from './view-thoughts.js';
import { unsaved, flush } from './page.js';
import { pageView } from './stuff.js';
import { startMusic } from './music.js';
import { startBot } from './telegram.js';

const VIEWS = { today: todayView, calendar: calendarView, areas: areasView, area: areaView, goals: goalsView, habits: habitsView, lists: listsView, history: historyView, settings: settingsView, folder: folderView, gym: gymView, thoughts: thoughtsView, thought: thoughtView, page: pageView, goal: goalView };
// путь, подпись, иконка, есть ли в нижней панели телефона
const NAV = [['today', 'Сегодня', 'sun', 1], ['calendar', 'Календарь', 'calendar-days', 1], ['habits', 'Привычки', 'repeat', 1], ['areas', 'Направления', 'layers'], ['goals', 'Цели', 'target'], ['gym', 'Зал', 'dumbbell'], ['thoughts', 'Мысли', 'feather'], ['lists', 'Входящие', 'inbox'], ['history', 'История', 'chart-column'], ['settings', 'Настройки', 'settings']];
const HOME = { area: 'areas', folder: 'areas', page: 'areas', thought: 'thoughts', goal: 'goals' }; // экран -> раздел, к которому он относится
const main = document.getElementById('main'), nav = document.getElementById('nav');
let turn = 0, sliding = false;

function drawNav(section, inbox) {
  const link = ([path, label, ic, phone]) => h('a', { href: `#/${path}`, class: phone ? '' : 'side', 'aria-current': (HOME[section] || section) === path ? 'page' : null }, icon(ic), h('span', label), path === 'lists' && inbox > 0 && h('span.count.num', inbox));
  const add = h('button.btn.primary.add', { type: 'button', 'aria-label': 'Добавить', onclick: () => quickAdd() }, icon('plus'), h('span', 'Добавить'));
  const more = h('button.more', { type: 'button', style: { color: NAV.slice(3).some((n) => n[0] === (HOME[section] || section)) ? 'var(--ink)' : null }, onclick: () => menu('Разделы', NAV.slice(3).map(([p, label, ic]) => ({ ic, label, run: () => { location.hash = `#/${p}`; } }))) }, icon('menu'), h('span', 'Ещё'));
  const dot = h('button.cloud', { type: 'button', onclick: () => { sync(); location.hash = '#/settings'; } }, h('i'), h('span'));
  const phone = matchMedia('(max-width: 760px)').matches;
  nav.replaceChildren(brand(), ...(phone ? [link(NAV[0]), link(NAV[1]), add, link(NAV[2]), more] : [add, ...NAV.map(link), dot]));
  drawStatus();
}

const STATE = { idle: 'Готово', ok: 'Синхронизировано', sending: 'Отправляю…', offline: 'Сохранено здесь', broken: 'Нужно внимание' };
function drawStatus() {
  const dot = nav.querySelector('.cloud'), bar = document.getElementById('offline'), broken = status.state === 'broken';
  if (dot) { dot.dataset.state = status.state; dot.lastChild.textContent = STATE[status.state]; dot.title = status.text; }
  bar.hidden = !broken; if (broken) bar.textContent = `Обмен остановлен: ${status.text} Записи сохраняются на этом устройстве.`;
}

let gate = null; // пока не вошли, вместо экранов показывается вход
async function render(moved = false) {
  if (!gate && isEmpty()) gate = () => welcomeView(enter);
  if (gate) { nav.replaceChildren(); document.body.classList.add('gate'); main.replaceChildren(gate()); return; }
  document.body.classList.remove('gate');
  const my = ++turn;
  await flush(); // недописанная страница сохраняется раньше, чем откроется другой экран
  if (my !== turn) return;
  const [name = '', ...args] = location.hash.replace(/^#\/?/, '').split('/');
  try {
    const boot = await api('boot');
    Object.assign(S, { settings: boot.settings, areas: boot.areas, medals: boot.medals, bgs: boot.bgs });
    document.documentElement.dataset.theme = S.settings.theme === 'light' ? 'light' : 'dark';
    const section = VIEWS[name] ? name : VIEWS[S.settings.start] ? S.settings.start : 'today';
    if (S.settings.accent !== 'energy') document.documentElement.dataset.accent = S.settings.accent;
    else if (section !== 'today') document.documentElement.dataset.accent = (await api(`day/${today()}`)).day.energy || 'normal';
    const [view, inbox] = await Promise.all([VIEWS[section](args.filter(Boolean)), t('tasks').list({ inbox: 1, done: 0 })]);
    if (my !== turn) return; // пока грузили, открыли другой экран
    const focus = document.activeElement?.dataset?.f, y = scrollY;
    if (!['thought', 'page'].includes(section)) document.body.classList.remove('zen');
    drawNav(section, inbox.length);
    main.replaceChildren(view);
    drawScene(section === 'today');
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    document.title = section === 'today' ? 'LIFE' : `${NAV.find((n) => n[0] === (HOME[section] || section))[1]} – LIFE`;
    if (moved) scrollTo(0, 0);
    else { scrollTo(0, y); if (focus) main.querySelector(`[data-f="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true }); }
  } catch (e) {
    if (my !== turn) return;
    if (!main.children.length || moved) main.replaceChildren(h('div', h('h1', 'Не получилось открыть'), h('p.muted', { style: { margin: '10px 0 18px' } }, e.message), h('button.btn', { type: 'button', onclick: () => render(true) }, 'Попробовать ещё раз')));
    else toast(e.message);
  }
}
S.refresh = () => render(false);
addEventListener('hashchange', () => { if (gate) return; document.getElementById('tip')?.remove(); render(true); });
matchMedia('(max-width: 760px)').addEventListener('change', () => render(false));

// ---------- синхронизация ----------
// Экран перерисовывается, когда пришли данные с другого устройства, но не под руками: дождёмся конца ввода.
let shownDay = today(), stale = false;
document.addEventListener('pointerdown', (e) => { sliding = e.target.type === 'range'; });
addEventListener('pointerup', () => { sliding = false; });
addEventListener('pointercancel', () => { sliding = false; });
const quiet = () => !S.busy && !sliding && !document.querySelector('dialog[open]') && !(/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !['range', 'checkbox'].includes(document.activeElement.type));
async function settle() {
  if (document.hidden || gate) return;
  if ((stale || shownDay !== today()) && quiet()) { stale = false; shownDay = today(); await render(false); }
}
onChange((what) => { if (what === 'status') drawStatus(); else if (what !== 'devices' || location.hash.startsWith('#/settings')) { stale = true; settle(); } });
setInterval(settle, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { settle(); sync(); } });
addEventListener('online', () => sync());

// ---------- новая версия ----------
// sw.js сравнивает файлы с контрольными суммами и подменяет их разом. Страница обновляется, когда ты ничего не вводишь.
let fresh = false;
async function updates() {
  if (!('serviceWorker' in navigator)) return;
  let had = !!navigator.serviceWorker.controller; // самая первая установка ещё не обновление
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) fresh = true; had = true; });
  const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => null);
  if (reg) setInterval(() => { if (!document.hidden) reg.update().catch(() => {}); }, 60000);
  if (reg) document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
}
setInterval(() => { if (fresh && quiet() && !unsaved() && status.state !== 'sending') { try { sessionStorage.setItem('life-updated', '1'); } catch { /* не страшно */ } location.reload(); } }, 1500);

// ---------- напоминания ----------
// Работают, пока приложение открыто. Каждое напоминание показывается на устройстве один раз.
async function remind() {
  if (gate) return;
  try {
    const list = await api(`reminders/${today()}`), now = new Date(), minute = now.getHours() * 60 + now.getMinutes();
    let seen = []; try { seen = JSON.parse(localStorage.getItem('life-seen') || '[]'); } catch { /* пусто */ }
    for (const r of list) {
      const [a, b] = r.time.split(':').map(Number), late = minute - a * 60 - b;
      if (late < 0 || late > 10 || seen.includes(r.key)) continue;
      seen.push(r.key);
      const reg = 'Notification' in window && Notification.permission === 'granted' && await navigator.serviceWorker?.getRegistration();
      if (reg) await reg.showNotification(r.title, { body: r.body, icon: 'icon-192.png', tag: r.key });
      else toast(`${r.title}. ${r.body}`);
    }
    try { localStorage.setItem('life-seen', JSON.stringify(seen.slice(-200))); } catch { /* не страшно */ }
  } catch { /* попробуем через полминуты */ }
}
setInterval(remind, 30000);

// N открывает быстрое добавление
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  if (e.code === 'KeyN') { e.preventDefault(); quickAdd(); }
});

async function enter() { gate = null; if (!location.hash || location.hash.startsWith('#c=')) history.replaceState(null, '', '#/today'); await render(true); sync(); remind(); startDevices(); startMusic(); startBot(); }
async function begin() {
  updates();
  let state;
  try { state = await openStore(); } catch (e) { main.replaceChildren(h('div', h('h1', 'Не получилось открыть записи'), h('p.muted', e.message))); return; }
  if (state === 'new') gate = () => setupView(enter);
  if (state === 'locked') gate = () => unlockView(enter);
  if (gate) { render(); return; }
  await enter();
  try { if (sessionStorage.getItem('life-updated')) { sessionStorage.removeItem('life-updated'); toast('LIFE обновился'); } } catch { /* не страшно */ }
}
begin();
