// Настройки: внешний вид, уведомления, телефон, копия данных.
import { S, h, btn, form, icon, section, seg, ask, toast } from './ui.js';
import { api, act } from './api.js';
import { SCALES, badge } from './ranks.js';
import * as store from './store.js';
import { copy } from './transfer.js';
import { deviceList } from './devices.js';
import { sceneSettings } from './scene.js';
import { pingList } from './pings.js';
import { stepsGuide, mailNote } from './steps.js';
import { musicSettings } from './music.js';
import { botSettings } from './telegram.js';
import { importFile, passwordAsk, showInvite } from './setup.js';

const save = (data) => act(() => api('settings', 'PATCH', data));
const check = (key, label) => h('label.check', h('input', { type: 'checkbox', checked: S.settings[key] === '1', 'data-f': key, onchange: (e) => save({ [key]: e.target.checked ? '1' : '0' }) }), label);
const field = (key, label, props = {}) => h('div.f', h('label', { for: `s-${key}` }, label), h('input', { id: `s-${key}`, ...props, value: S.settings[key], maxlength: 60, 'data-f': key, onchange: (e) => save({ [key]: e.target.value }) }));

// Часы для каждого уровня сил. В базе лежат минуты.
const hoursField = (key, label) => h('div.f', h('label', { for: `s-${key}` }, label), h('input', { id: `s-${key}`, type: 'number', min: 0, max: 16, step: 0.25, value: S.settings[key] / 60, 'data-f': key, onchange: (e) => e.target.value !== '' && save({ [key]: Math.round(Number(e.target.value) * 60) }) }));

function permission() {
  if (!('Notification' in window)) return h('p.muted.small', 'Здесь системные уведомления недоступны, напоминания появляются внутри открытого LIFE.');
  if (Notification.permission === 'granted') return h('p.muted.small', 'Уведомления включены. Они приходят, пока LIFE открыт.');
  if (Notification.permission === 'denied') return h('p.muted.small', 'Уведомления запрещены в браузере. Разрешить их можно рядом с адресной строкой.');
  return btn('Разрешить уведомления', async () => { await Notification.requestPermission(); S.refresh(); }, { ic: 'calendar-clock' });
}
const NOTE = { idle: 'Жду первого обмена', ok: 'Всё синхронизировано', sending: 'Отправляю изменения', offline: 'Нет связи. Записи сохранены здесь и уйдут позже', broken: 'Обмен остановлен' };
function devices() {
  const { state, text, at } = store.status;
  return section('Устройства', null,
    h('p', NOTE[state], state === 'ok' && at ? h('span.muted', `, ${at.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })}`) : ''), text && state !== 'ok' && h('p.muted.small', text),
    deviceList(),
    h('p.muted.small', { style: { margin: '10px 0 14px', overflowWrap: 'anywhere' } }, `Хранилище: ${store.where()}. Туда уходят только зашифрованные файлы.`),
    h('div.row.wrap', btn('Подключить устройство', () => passwordAsk('Подключить устройство', 'Введи пароль LIFE, чтобы показать код.', async (p) => showInvite(await store.invite(p))), { ic: 'smartphone' }),
      btn('Сменить токен', () => form({ title: 'Новый токен GitHub', fields: [{ name: 'token', label: 'Токен', type: 'password', required: true }], save: async (v) => { await store.setToken(v.token.trim()); toast('Токен принят'); S.refresh(); } }), { kind: 'plain' })),
    h('label.check', { style: { marginTop: '10px' } }, h('input', { type: 'checkbox', checked: !store.remembers(), 'data-f': 'ask', onchange: (e) => act(() => store.setRemember(!e.target.checked)) }), 'Спрашивать пароль при каждом открытии на этом устройстве'),
    h('p.muted.small', 'Без этого LIFE откроет любой, кто войдёт в твой ноутбук или разблокирует телефон.'),
    btn('Отключить это устройство', async () => { if (await ask('Отключить устройство?', store.pending() ? 'Есть записи, которые ещё не ушли на другие устройства. Они пропадут.' : 'LIFE удалит записи и ключ отсюда. На других устройствах всё останется.', 'Отключить')) { await store.forget(); location.reload(); } }, { kind: 'plain danger' }));
}
function save_copy() {
  const a = h('a', { href: URL.createObjectURL(new Blob([copy()], { type: 'application/json' })), download: `life-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// Картинка ужимается до 192 точек прямо здесь: подойдёт любой формат и размер
async function sendMedal(n, file) {
  const img = await createImageBitmap(file).catch(() => { throw new Error('Не получилось открыть эту картинку'); });
  const k = Math.min(1, 192 / Math.max(img.width, img.height)), c = h('canvas', { width: Math.max(1, Math.round(img.width * k)), height: Math.max(1, Math.round(img.height * k)) });
  const pen = c.getContext('2d'); pen.imageSmoothingQuality = 'high'; pen.drawImage(img, 0, 0, c.width, c.height);
  await api(`medal/${n}`, 'PUT', { png: c.toDataURL('image/png') });
}
function medals() {
  const slot = (x, i) => {
    const input = h('input', { type: 'file', accept: 'image/*', hidden: true, onclick: (e) => e.stopPropagation(), onchange: () => input.files[0] && act(() => sendMedal(i + 1, input.files[0])) });
    return h('button', { type: 'button', 'aria-label': `Картинка: ${x.name}`, onclick: () => input.click() }, badge('dota', x.at, { class: 'dota plain' }), h('small', x.name), input);
  };
  return section('Медали Dota 2', null, h('p.muted.small', { style: { marginBottom: '10px' } }, 'Нажми на медаль и выбери для неё картинку. Лучше PNG с прозрачным фоном.'), h('div.tiers.dota', SCALES.dota.tiers.map(slot)),
    Object.keys(S.medals).length > 0 && btn('Убрать свои картинки', async () => { if (await ask('Убрать картинки медалей?', 'Вернутся простые щиты.', 'Убрать')) act(() => api('medals', 'DELETE')); }, { kind: 'plain' }));
}

export async function settingsView() {
  return h('div', h('div.head', h('h1', 'Настройки')), h('div.halves',
    h('div',
      section('Внешний вид', null, h('div', { style: { display: 'grid', gap: '16px' } }, h('div', seg([{ value: 'dark', label: 'Тёмная' }, { value: 'light', label: 'Светлая' }], S.settings.theme, (theme) => save({ theme }), { 'aria-label': 'Тема' })),
        h('div.f', h('span.lb', 'Цвет интерфейса'), h('div.chips', [['energy', 'По состоянию дня'], ['high', 'Янтарь'], ['normal', 'Мята'], ['low', 'Лаванда'], ['azure', 'Лазурь'], ['rose', 'Роза']].map(([v, l]) => h('button.chip', { type: 'button', 'aria-pressed': String(S.settings.accent === v), 'data-f': `ac-${v}`, onclick: () => save({ accent: v }) }, v !== 'energy' && h('span', { style: { width: '14px', height: '14px', borderRadius: '50%', background: `var(--${v})` } }), l)))),
        field('name', 'Как к тебе обращаться', { placeholder: 'Имя' }),
        h('div.f', h('label', { for: 's-start' }, 'Что открывать при запуске'), h('select', { id: 's-start', 'data-f': 'start', onchange: (e) => save({ start: e.target.value }) }, [['today', 'Сегодня'], ['calendar', 'Календарь'], ['areas', 'Направления'], ['habits', 'Привычки'], ['thoughts', 'Мысли'], ['lists', 'Входящие']].map(([v, l]) => h('option', { value: v, selected: S.settings.start === v }, l)))),
        field('currency', 'Валюта в покупках'))),
      section('Фон «Сегодня» и время года', null, sceneSettings()),
      section('Сколько времени обычно есть, часов', null, h('p.muted.small', { style: { marginBottom: '12px' } }, 'Подставляется, когда выбираешь силы на экране дня.'), h('div.three', hoursField('t_high', 'Много сил'), hoursField('t_normal', 'Обычно'), hoursField('t_low', 'Мало сил'))),
      section('Большие часы', null, check('clock', 'Показывать на «Сегодня»')),
      section('После галочки', null, check('ask_time', 'Спрашивать, сколько минут сделал на самом деле'), h('p.muted.small', { style: { margin: '12px 0 8px' } }, 'Как выглядит сделанное в полосе дня'), seg([{ value: 'check', label: 'Зелёное с галочкой' }, { value: 'green', label: 'Просто зелёное' }, { value: 'off', label: 'Как раньше' }], S.settings.done_look, (done_look) => save({ done_look }), { 'aria-label': 'Вид сделанного' })),
      section('Сон', null, h('div', { style: { maxWidth: '220px' } }, hoursField('sleep_goal', 'Сколько часов хочешь спать'))),
      section('Напоминания', null, await pingList(), check('n_pings', 'Мои напоминания'), check('n_events', 'События календаря'), check('n_deadlines', 'Сроки дел, накануне и в тот же день'), check('n_habits', 'Привычки, где указано время'), check('n_plan', 'Занятия плана, где указано время'), h('div', { style: { margin: '12px 0' } }, field('deadline_time', 'Во сколько напоминать о сроках', { type: 'time' })), permission(), h('p.muted.small', { style: { marginTop: '8px' } }, 'Когда LIFE закрыт, сам он напомнить не может. Для этого добавь напоминания в календарь телефона.'), h('p.muted.small', { style: { marginTop: '8px' } }, 'О незакрытых делах без времени LIFE не напоминает.'))),
    h('div',
      devices(),
      section('Шаги с айфона', null, h('div', { style: { maxWidth: '220px' } }, field('steps_goal', 'Цель на день', { type: 'number', min: 1000, max: 100000, step: 500 })), mailNote(), btn('Как подключить', stepsGuide, { ic: 'smartphone', style: { marginTop: '10px' } })),
      section('Бот в Telegram', null, botSettings()),
      section('Музыка', null, musicSettings()),
      medals(),
      section('Копия', null, h('p.muted', { style: { marginBottom: '14px' } }, 'Копия нужна на случай, если потеряешь пароль или доступ к GitHub. Она не зашифрована: храни её там, где никто не увидит. Фото и файлы в копию не входят, они есть в хранилище и на устройствах.'),
        h('div.row.wrap', btn('Сохранить копию', async () => { if (await ask('Сохранить копию?', 'В файле все записи открытым текстом.', 'Сохранить')) save_copy(); }, { ic: 'download' }), btn('Загрузить копию', () => importFile(() => S.refresh(), true), { kind: 'plain' }))))));
}
