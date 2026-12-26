// Запросы к данным. t('tasks').add({...}), t('tasks').set(id, {...}), t('tasks').del(id)
import { S, toast } from './ui.js';
import { handle } from './backend.js';

export const api = (path, method = 'GET', body) => handle(path, method, body);

export const t = (name) => ({
  list: (q = {}) => api(`t/${name}?${new URLSearchParams(q)}`),
  add: (row) => api(`t/${name}`, 'POST', row),
  set: (id, row) => api(`t/${name}/${id}`, 'PATCH', row),
  del: (id) => api(`t/${name}/${id}`, 'DELETE'),
});

// Сделать что-то, обновить экран, показать ошибку, если она случилась
export async function act(fn) {
  try { const r = await fn(); await S.refresh(); return r; } catch (e) { toast(e.message); return null; }
}
export const removeRow = (name, id, text = 'Удалено') => act(async () => {
  const row = await t(name).del(id);
  toast(text, () => act(() => t(name).add(row)));
});
