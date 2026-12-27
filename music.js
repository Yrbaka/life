// Что сейчас играет. Spotify спрашиваем сами, YouTube Music рассказывает расширение для браузера.
import { S, h, icon, btn, dialog, toast } from './ui.js';
import { api } from './api.js';
import { secret } from './store.js';

const AUTH = 'https://accounts.spotify.com', here = () => location.origin + location.pathname.replace(/index\.html$/, '');
let spot = null, tube = null, saved = null, timer = null, note = '', loaded = false;
const box = h('div.player', { hidden: true });

// ---------- показ ----------
const alive = (x) => x && x.playing && Date.now() - x.seen < (x.from === 'tube' ? 90000 : 60000);
const at = (x) => (x.length ? Math.min(x.length, x.pos + (x.playing ? Date.now() - x.seen : 0)) : 0);
function draw() {
  const x = [spot, tube].filter(alive).sort((a, b) => b.since - a.since)[0];
  box.hidden = !x; if (!x) { box.dataset.key = ''; return; }
  const key = `${x.from}|${x.title}|${x.artist}`;
  if (box.dataset.key !== key) {
    box.dataset.key = key;
    box.replaceChildren(...[x.art ? h('img', { src: x.art, alt: '' }) : h('span.cover', icon('music')), h('span.what', h('b', x.title), h('span', x.artist)), h('span.eq', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
      x.url && h('a.ib', { href: x.url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Открыть в Spotify', title: 'Открыть в Spotify' }, icon('external-link')), h('span.done')].filter(Boolean));
    box.title = x.from === 'tube' ? 'Играет в YouTube Music' : 'Играет в Spotify';
  }
  box.lastChild.style.width = x.length ? `${at(x) / x.length * 100}%` : 0;
}
setInterval(draw, 1000);
export const player = () => { draw(); return box; };

// ---------- YouTube Music ----------
// Расширение живёт в этом же браузере и передаёт только название и исполнителя
addEventListener('message', (e) => {
  if (e.source !== window || e.origin !== location.origin || e.data?.life !== 'music') return;
  const x = e.data.now, cut = (s) => String(s ?? '').slice(0, 200);
  tube = x && x.title ? { from: 'tube', title: cut(x.title), artist: cut(x.artist), playing: !!x.playing, seen: Number(x.at) || 0, since: tube?.title === cut(x.title) && tube.playing ? tube.since : Date.now(), length: Number(x.length) || 0, pos: Number(x.pos) || 0 } : null;
  helper = true; draw();
});
let helper = false;
postMessage({ life: 'music?' }, location.origin);

// ---------- Spotify ----------
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function connectSpotify(client) {
  const verifier = b64(crypto.getRandomValues(new Uint8Array(48))), state = b64(crypto.getRandomValues(new Uint8Array(12)));
  await secret('spotify-try', JSON.stringify({ verifier, state, client }));
  const hash = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  location.assign(`${AUTH}/authorize?${new URLSearchParams({ client_id: client, response_type: 'code', redirect_uri: here(), scope: 'user-read-currently-playing', state, code_challenge_method: 'S256', code_challenge: hash })}`);
}
async function token(body) {
  let res;
  try { res = await fetch(`${AUTH}/api/token`, { method: 'POST', referrerPolicy: 'no-referrer', body: new URLSearchParams(body) }); } catch { throw Object.assign(new Error('Нет связи со Spotify'), { soft: true }); }
  const x = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(x.error === 'invalid_client' ? 'Spotify не узнал Client ID' : x.error === 'invalid_grant' ? 'Вход в Spotify устарел, подключи ещё раз' : `Spotify ответил ошибкой ${res.status}`), { soft: res.status >= 500 || res.status === 429 });
  saved = { client: body.client_id, access: x.access_token, refresh: x.refresh_token || saved?.refresh, till: Date.now() + (x.expires_in - 60) * 1000 };
  await secret('spotify', JSON.stringify(saved));
}
// Spotify вернул нас обратно с кодом в адресе. Код сразу убираем из строки.
const back = new URLSearchParams(location.search);
if (back.has('state') && (back.has('code') || back.has('error'))) history.replaceState(null, '', here() + (location.hash || '#/today')); else back.delete('state');
export async function startMusic() {
  if (!loaded) {
    loaded = true;
    try { saved = JSON.parse(await secret('spotify')); } catch { saved = null; }
    if (back.has('state')) {
      let was = null; try { was = JSON.parse(await secret('spotify-try')); } catch { /* пусто */ }
      await secret('spotify-try', null);
      if (back.get('error')) toast('Spotify не подключён');
      else if (was?.state === back.get('state')) { try { await token({ grant_type: 'authorization_code', code: back.get('code'), redirect_uri: here(), client_id: was.client, code_verifier: was.verifier }); toast('Spotify подключён'); S.refresh(); } catch (e) { toast(e.message); } }
    }
  }
  poll();
}
async function poll() {
  clearTimeout(timer);
  if (!saved || document.hidden) return;
  let wait = 10000;
  // Две вкладки не должны обновлять ключ одновременно: старый после обновления не действует
  const renew = () => navigator.locks.request('life-spotify', async () => { try { saved = JSON.parse(await secret('spotify')) || saved; } catch { /* остаётся прежний */ } if (Date.now() > saved.till) await token({ grant_type: 'refresh_token', refresh_token: saved.refresh, client_id: saved.client }); });
  try {
    if (Date.now() > saved.till) await renew();
    const res = await fetch('https://api.spotify.com/v1/me/player/currently-playing', { headers: { Authorization: `Bearer ${saved.access}` }, cache: 'no-store', referrerPolicy: 'no-referrer' });
    if (res.status === 200) {
      const x = await res.json(), it = x.item, art = it?.album?.images || it?.images || [], pic = art.at(-1)?.url;
      note = '';
      spot = it ? { from: 'spot', title: it.name, artist: (it.artists || []).map((a) => a.name).join(', ') || it.show?.name || '', art: /^https:\/\/i\.scdn\.co\//.test(pic || '') ? pic : null, url: /^https:\/\/open\.spotify\.com\//.test(it.external_urls?.spotify || '') ? it.external_urls.spotify : null, playing: !!x.is_playing, seen: Date.now(), since: spot?.title === it.name && spot.playing ? spot.since : Date.now(), length: it.duration_ms || 0, pos: x.progress_ms || 0 } : null;
      if (spot?.playing && spot.length) wait = Math.max(2000, Math.min(10000, spot.length - spot.pos + 800));
    } else if (res.status === 204) { spot = null; note = ''; wait = 15000; }
    else if (res.status === 401) { saved.till = 0; await secret('spotify', JSON.stringify(saved)); wait = 2000; note = 'Обновляю вход в Spotify'; }
    else if (res.status === 429) wait = Math.max(10, Number(res.headers.get('Retry-After')) || 60) * 1000;
    else { spot = null; wait = 120000; note = res.status === 403 ? 'Spotify отказал. Проверь, что у аккаунта есть Premium и он тот же, где создано приложение.' : `Spotify ответил ошибкой ${res.status}`; }
  } catch (e) { note = e.message || ''; wait = 30000; if (e.message && !e.soft && !(e instanceof TypeError)) { saved = null; spot = null; await secret('spotify', null); } }
  draw(); clearTimeout(timer); timer = setTimeout(poll, wait);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && loaded) poll(); });

// ---------- настройки ----------
export function musicSettings() {
  const id = S.settings.sp_client;
  return h('div', h('p', h('b', 'Spotify. '), saved ? h('span.resttext', 'Подключён на этом устройстве') : 'Не подключён'), saved && note && h('p.muted.small', note),
    h('div.row.wrap', { style: { margin: '10px 0 18px' } }, saved ? btn('Отключить', async () => { saved = null; spot = null; clearTimeout(timer); await secret('spotify', null); draw(); S.refresh(); }, { kind: 'plain' }) : id ? [btn('Подключить', () => connectSpotify(id), { ic: 'music' }), btn('Сменить Client ID', spotifyGuide, { kind: 'plain' })] : btn('Подключить', spotifyGuide, { ic: 'music' })),
    h('p', h('b', 'YouTube Music. '), helper ? h('span.resttext', 'Расширение работает') : 'Нужно расширение LIFE-music в браузере ноутбука. На телефоне так не получится.'));
}
function spotifyGuide() {
  const input = h('input', { id: 'sp', autocomplete: 'off', value: S.settings.sp_client, placeholder: '32 символа' }), err = h('p.err', { hidden: true }), step = (t, ...x) => h('li', h('b', t), ...x);
  const give = (text) => h('div.give', h('code.code', text), btn('Копировать', async () => { try { await navigator.clipboard.writeText(text); toast('Скопировано'); } catch { toast('Выдели и скопируй вручную'); } }));
  const el = dialog('Подключить Spotify', h('form.guide', { onsubmit: async (e) => { e.preventDefault(); const v = input.value.trim(); if (!/^[0-9a-f]{32}$/i.test(v)) { err.textContent = 'Client ID состоит из 32 цифр и латинских букв. Client secret не нужен.'; err.hidden = false; return; } await api('settings', 'PATCH', { sp_client: v }); connectSpotify(v); } },
    h('p', 'Нужен Spotify Premium: без него Spotify не даёт создать своё приложение. Делается один раз.'),
    h('ol', step('Открой ', h('a', { href: 'https://developer.spotify.com/dashboard', target: '_blank', rel: 'noopener noreferrer' }, 'панель Spotify'), ' и войди в свой аккаунт.'), step('Create app. ', 'Название и описание любые, например LIFE.'), step('Redirect URI: ', 'вставь этот адрес и нажми Add.', give(here())), step('Which API: ', 'отметь Web API и нажми Save.'), step('Client ID ', 'скопируй и вставь сюда. Client secret никуда вставлять не нужно.')),
    h('div.f', h('label', { for: 'sp' }, 'Client ID'), input), err, h('p.muted.small', 'LIFE сможет только видеть, что играет. На каждом устройстве подключается отдельно.'), h('footer', h('button.btn.primary', 'Войти в Spotify'))), { cls: 'wide' });
  return el;
}
