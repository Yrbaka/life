// Устройства: кто подключён и кто открыт сейчас. Отметка уходит зашифрованной вместе с записями.
import { h, ib, icon, form, ask, near, iso } from './ui.js';
import { table, write, sync, device } from './store.js';
import { act } from './api.js';

const BEAT = 10 * 60000, FRESH = BEAT + 2 * 60000; // чаще отмечаться незачем: каждая отметка это запись в хранилище
const ua = navigator.userAgent, mobile = /iPhone|iPad|Android/i.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1);
const system = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (mobile && /Mac/.test(ua)) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Linux';
const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : 'Safari';
let me = null, off = null;

async function beat(on, push = false) {
  if (!me) return;
  const old = table('devices').get(me.id), now = Date.now();
  if (on && old?.on && now - old.seen < BEAT) return;
  if (!on && !old?.on) return;
  await write([{ table: 'devices', id: me.id, set: { ...(old ? {} : { name: me.name, mobile: mobile ? 1 : 0, added: now }), seen: now, on: on ? 1 : 0 } }]);
  if (push) sync();
}
export async function startDevices() {
  if (me) return;
  me = await device(mobile ? system : `${system}, ${browser}`);
  const safe = (...a) => beat(...a).catch(() => {});
  safe(!document.hidden);
  setInterval(() => { if (!document.hidden) safe(true); }, 60000);
  // Телефон усыпляет приложение сразу, а на ноутбуке свернуть окно на минуту не значит уйти
  document.addEventListener('visibilitychange', () => { clearTimeout(off); if (!document.hidden) safe(true); else if (mobile) safe(false, true); else off = setTimeout(() => safe(false, true), 120000); });
}

function when(t) {
  const m = Math.floor((Date.now() - t) / 60000), d = new Date(t), time = d.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' });
  return m < 1 ? 'только что' : m < 60 ? `${m} мин назад` : `${near(iso(d))}, ${time}`;
}
export function deviceList() {
  const now = Date.now(), open = (x) => x.id === me?.id || (x.on && now - x.seen < FRESH);
  const list = [...table('devices')].map(([id, v]) => ({ id, ...v })).sort((a, b) => (b.id === me?.id) - (a.id === me?.id) || open(b) - open(a) || b.seen - a.seen);
  const edit = (x) => form({ title: 'Название устройства', value: x, fields: [{ name: 'name', label: 'Как его называть', required: true }], save: async (v) => { await act(() => write([{ table: 'devices', id: x.id, set: { name: v.name.trim().slice(0, 40) || x.name } }])); } });
  const drop = async (x) => { if (await ask('Убрать из списка?', `«${x.name}» исчезнет из списка, но доступ не потеряет и при следующем открытии появится снова. Чтобы закрыть доступ потерянному устройству, удали токен на GitHub и нажми здесь «Сменить токен».`, 'Убрать')) act(() => write([{ table: 'devices', id: x.id, del: true }])); };
  return h('div.devices', list.map((x) => h('div.li', icon(x.mobile ? 'smartphone' : 'monitor'), h('span.main', h('span.t', x.name), h('span.s', { class: open(x) ? 'live' : '' }, x.id === me?.id ? 'Это устройство' : open(x) ? 'Открыто сейчас' : `Заходило: ${when(x.seen)}`)),
    ib('pencil', `Переименовать: ${x.name}`, () => edit(x)), x.id !== me?.id && ib('x', `Убрать из списка: ${x.name}`, () => drop(x)))));
}
