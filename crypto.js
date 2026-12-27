// Сквозное шифрование. Наружу (в GitHub и на диск) уходит только результат seal().
// Пароль -> PBKDF2 -> ключ-обёртка. Он открывает случайный главный ключ, а тот уже шифрует записи.
const enc = new TextEncoder(), dec = new TextDecoder();
export const ITER = 600000;
export const b64 = (buf) => { const a = new Uint8Array(buf); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s); };
export const unb64 = (s) => Uint8Array.from(atob(s.replace(/\s/g, '')), (c) => c.charCodeAt(0));
const random = (n) => crypto.getRandomValues(new Uint8Array(n));

async function wrapKey(password, salt, iter) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password.normalize('NFKC').trim()), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function box(key, bytes, label) { const iv = random(12); const out = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(label) }, key, bytes)); const all = new Uint8Array(12 + out.length); all.set(iv); all.set(out, 12); return all; }
const unbox = async (key, all, label) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12), additionalData: enc.encode(label) }, key, all.subarray(12)));

// Ключи не извлекаются из браузера: ими можно пользоваться, но нельзя прочитать
async function useMaster(raw) {
  const base = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
  const from = (info, algo, use) => crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: enc.encode(info) }, base, algo, false, use);
  return { data: await from('life-data', { name: 'AES-GCM', length: 256 }, ['encrypt', 'decrypt']), names: await from('life-names', { name: 'HMAC', hash: 'SHA-256', length: 256 }, ['sign']) };
}
export async function newVault(password) {
  const salt = random(16), master = random(32);
  const file = { life: 1, kdf: 'PBKDF2-SHA256', iter: ITER, salt: b64(salt), key: b64(await box(await wrapKey(password, salt, ITER), master, 'life-key')) };
  return { file, keys: await useMaster(master) };
}
export async function openVault(password, file) {
  if (file?.life !== 1 || !(file.iter >= 100000 && file.iter <= 5000000)) throw new Error('Файл ключа повреждён или от другой версии LIFE');
  const wrap = await wrapKey(password, unb64(file.salt), file.iter);
  let master;
  try { master = await unbox(wrap, unb64(file.key), 'life-key'); } catch { throw new Error('Пароль не подошёл'); }
  return useMaster(master);
}

// Сжать и зашифровать. label привязывает шифртекст к имени файла: подменить один файл другим не выйдет.
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
export const seal = async (keys, value, label) => b64(await box(keys.data, await pipe(enc.encode(JSON.stringify(value)), new CompressionStream('gzip')), label));
export const unseal = async (keys, text, label) => JSON.parse(dec.decode(await pipe(await unbox(keys.data, unb64(text), label), new DecompressionStream('gzip'))));
export const sealBytes = (keys, bytes, label) => box(keys.data, bytes, label);
export const unsealBytes = (keys, bytes, label) => unbox(keys.data, bytes, label);
export const randomName = () => [...random(16)].map((x) => x.toString(16).padStart(2, '0')).join('');
export const fileName = async (keys, name) => [...new Uint8Array(await crypto.subtle.sign('HMAC', keys.names, enc.encode(name)))].slice(0, 16).map((x) => x.toString(16).padStart(2, '0')).join('');

// Пароль, который не подобрать: 80 бит случайности, без похожих букв
export const makePassword = () => { const abc = 'abcdefghjkmnpqrstuvwxyz23456789x', r = random(16); return Array.from(r, (x, i) => (i && i % 4 === 0 ? '-' : '') + abc[x % 32]).join(''); };

// Код подключения второго устройства: адрес хранилища и токен, запертые паролем
export async function makeInvite(password, info) { const salt = random(16); return `LIFE1.${b64(salt)}.${b64(await box(await wrapKey(password, salt, ITER), enc.encode(JSON.stringify(info)), 'life-invite'))}`.replace(/\+/g, '-').replace(/\//g, '_'); }
export async function readInvite(password, code) {
  const [head, salt, body] = code.trim().replace(/-/g, '+').replace(/_/g, '/').split('.');
  if (head !== 'LIFE1' || !body) throw new Error('Это не похоже на код подключения LIFE');
  try { return JSON.parse(dec.decode(await unbox(await wrapKey(password, unb64(salt), ITER), unb64(body), 'life-invite'))); } catch { throw new Error('Пароль или код не подошёл'); }
}
