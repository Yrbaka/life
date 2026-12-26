// Вход: настройка первого устройства, подключение следующих, пароль, перенос записей.
import { h, btn, dialog, form, ask, toast } from './ui.js';
import * as store from './store.js';
import { makePassword } from './crypto.js';
import { readCopy, replaceAll, startFresh, count, isEmpty } from './transfer.js';

const link = (href, label) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, label);
const field = (id, label, props = {}, hint) => { const el = h('input', { id, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', ...props }); return { el, node: h('div.f', h('label', { for: id }, label), el, hint && h('p.muted.small', hint)) }; };
const phone = () => /iPhone|iPad|Android/i.test(navigator.userAgent);
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// Форма с кнопкой, которая показывает работу и ошибку
function submit(label, busyLabel, work, ...body) {
  const err = h('p.err', { role: 'alert', hidden: true }), go = h('button.btn.primary', label); let busy = false;
  return h('form', { onsubmit: async (e) => { e.preventDefault(); if (busy) return; busy = true; go.textContent = busyLabel; go.disabled = true; err.hidden = true; try { await work(); } catch (x) { err.textContent = x.message; err.hidden = false; } busy = false; go.textContent = label; go.disabled = false; } }, body, err, h('footer', go));
}

let page = null, code = null;
const box = h('div');
export function setupView(done) {
  code ??= /^#c=(.+)$/.exec(location.hash)?.[1] || null;
  if (code && location.hash) history.replaceState(null, '', location.pathname);
  page ??= code ? 'join' : 'start';
  draw(done);
  return box;
}
function draw(done) { box.replaceChildren(({ start, first, join })[page](done)); }
const back = (done) => btn('Назад', () => { page = 'start'; draw(done); }, { kind: 'plain' });

const start = (done) => h('div', h('h1', 'LIFE'), h('p.muted', 'Записи хранятся на твоих устройствах и шифруются до отправки. Прочитать их без пароля не может никто.'),
  h('div.acts', btn('Настроить впервые', () => { page = 'first'; draw(done); }, { kind: 'primary' }), btn('Подключить к уже настроенному', () => { page = 'join'; draw(done); })));

function first(done) {
  const owner = field('owner', 'Логин на GitHub', { required: true }), repo = field('repo', 'Имя хранилища', { value: 'life-data', required: true }), token = field('gh', 'Токен', { type: 'password', required: true }, 'Начинается с github_pat_');
  const pass = field('pass', 'Пароль LIFE', { required: true }, 'Не меньше 10 символов. Чем длиннее, тем надёжнее.'), wrote = h('input', { type: 'checkbox', required: true });
  return h('div', back(done), h('h1', 'Первая настройка'), h('p.muted', 'Нужна один раз. Остальные устройства подключатся по коду.'),
    h('details', { open: true }, h('summary', 'Что сделать на GitHub'), h('ol',
      h('li', 'Создай хранилище: ', link('https://github.com/new?name=life-data&visibility=private', 'открыть страницу'), '. Имя life-data, вид Private. Нажми Create repository.'),
      h('li', 'Создай токен: ', link('https://github.com/settings/personal-access-tokens/new', 'открыть страницу'), '. Token name: LIFE. Expiration: No expiration, а если его нет, самый долгий срок.'),
      h('li', 'Repository access: Only select repositories, выбери life-data.'),
      h('li', 'Permissions: добавь Contents и поставь Read and write. Больше ничего не включай.'),
      h('li', 'Нажми Generate token и скопируй его сюда.'))),
    submit('Готово, подключить', 'Проверяю…', async () => {
      const fresh = await store.connect({ owner: owner.el.value.trim(), repo: repo.el.value.trim(), token: token.el.value.trim(), password: pass.el.value });
      if (!fresh) toast('Нашёл твои записи и подключил это устройство');
      done();
    }, owner.node, repo.node, token.node, pass.node, btn('Придумать за меня', () => { pass.el.value = makePassword(); }, { kind: 'plain' }),
    h('div.warn', h('p', 'Если забудешь этот пароль, записи не восстановит никто. Запиши его на бумаге.'), h('label.check', wrote, 'Пароль записал'))));
}

function join(done) {
  const c = field('invite', 'Код подключения', { value: code || '', required: true }, 'На настроенном устройстве: «Настройки» → «Подключить устройство».'), pass = field('pass', 'Пароль LIFE', { type: 'password', required: true });
  const move = phone() && !installed();
  return h('div', back(done), h('h1', 'Подключить устройство'),
    move && h('div.warn', h('p', 'Сначала добавь LIFE на экран телефона и продолжи уже в нём: у приложения с иконкой своя память.'),
      h('p.muted.small', { style: { margin: '8px 0' } }, /Android/i.test(navigator.userAgent) ? 'Меню ⋮ → «Установить приложение» или «Добавить на главный экран».' : 'Safari: «Поделиться» → «На экран „Домой“».'),
      code && btn('Скопировать код', () => navigator.clipboard.writeText(code).then(() => toast('Код скопирован. Вставь его в LIFE с иконки.'), () => toast('Не получилось скопировать')))),
    submit('Подключить', 'Подключаю…', async () => { const text = c.el.value.trim(); await store.acceptInvite(/#c=(.+)$/.exec(text)?.[1] || text, pass.el.value, true); done(); }, c.node, pass.node));
}

export function unlockView(done) {
  const pass = field('pass', 'Пароль LIFE', { type: 'password', required: true, autofocus: true });
  return h('div', h('h1', 'LIFE закрыт'), submit('Открыть', 'Открываю…', async () => { await store.unlock(pass.el.value); done(); }, pass.node));
}

export const importFile = (then, sure) => {
  const input = h('input', { type: 'file', accept: '.db,.json,application/json', hidden: true, onchange: async () => {
    const file = input.files[0]; input.remove(); if (!file) return;
    try {
      const tables = await readCopy(file), n = count(tables);
      if (sure && !await ask('Заменить все записи?', `В файле записей: ${n}. Они заменят то, что сейчас в LIFE, на всех устройствах.`, 'Заменить')) return;
      toast('Переношу…'); await replaceAll(tables); toast(`Перенесено. Записей: ${n}`); store.sync(); then();
    } catch (e) { toast(e.message); }
  } });
  document.body.append(input); input.click();
};
export function welcomeView(done) {
  const go = async (fn) => { try { if (isEmpty()) await fn(); done(); } catch (e) { toast(e.message); } };
  return h('div', h('h1', 'Подключено'), h('p.muted', 'Перенести записи из прежней LIFE? В ней: «Настройки» → «Скачать копию». Получится файл life-….db.'),
    h('div.acts', btn('Выбрать файл с копией', () => importFile(done, false), { kind: 'primary', ic: 'download' }), btn('Начать с чистого листа', () => go(startFresh))));
}

export const passwordAsk = (title, note, work) => form({ title, action: 'Дальше', fields: [{ name: 'p', label: note, type: 'password', required: true }], save: async (v) => { await work(v.p); } });
export async function showInvite(text) {
  if (!window.qrcode) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = ok; s.onerror = () => no(new Error('Не получилось нарисовать код')); document.head.append(s); });
  const url = `${location.origin}${location.pathname}#c=${text}`, qr = window.qrcode(0, 'L'); qr.addData(url); qr.make();
  const n = qr.getModuleCount(), c = h('canvas.qrcode', { width: (n + 8) * 4, height: (n + 8) * 4, role: 'img', 'aria-label': 'QR-код подключения' }), pen = c.getContext('2d');
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, c.width, c.height); pen.fillStyle = '#111';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) pen.fillRect((x + 4) * 4, (y + 4) * 4, 4, 4);
  dialog('Подключить устройство', h('div', c, h('ol', { style: { paddingLeft: '20px', margin: '0 0 14px' } }, h('li', 'Телефон: наведи камеру на код.'), h('li', `Ноутбук: открой ${location.host}${location.pathname}, выбери «Подключить к уже настроенному» и вставь код.`), h('li', 'Введи тот же пароль LIFE.')),
    h('span.code', text), h('footer', btn('Скопировать код', () => navigator.clipboard.writeText(text).then(() => toast('Код скопирован'), () => toast('Выдели код и скопируй вручную')), { kind: 'primary' })), h('p.muted.small', { style: { marginTop: '12px' } }, 'Без пароля код бесполезен, но лучше его никому не показывать.')));
}
