// Приватный репозиторий как почтовый ящик для зашифрованных файлов. Содержимое GitHub прочитать не может.
const API = 'https://api.github.com';
export class RemoteError extends Error { constructor(text, code) { super(text); this.code = code; } }

export function github({ owner, repo, token }) {
  async function call(path, method = 'GET', body) {
    let res;
    try {
      res = await fetch(`${API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}${path}`, { method, cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(30000),
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) });
    } catch { throw new RemoteError('Нет интернета', 'offline'); }
    if (res.ok) return res.status === 204 ? null : res.json();
    const info = await res.json().catch(() => ({}));
    if (res.status === 401) throw new RemoteError('GitHub не принял токен. Возможно, он просрочен.', 'token');
    if (res.status === 403 && /rate limit/i.test(info.message || '')) throw new RemoteError('GitHub просит подождать, попробую позже', 'offline');
    if (res.status === 403) throw new RemoteError('У токена нет права записи: нужно Contents → Read and write', 'token');
    if (res.status === 404) throw new RemoteError('Хранилище не найдено. Проверь имя и что токен выдан именно на него.', 'missing');
    if (res.status === 409 || res.status === 422) throw new RemoteError(info.message || 'Конфликт', 'conflict');
    throw new RemoteError(`GitHub ответил ошибкой ${res.status}`, 'offline');
  }
  let branch = null;
  const readBlob = async (sha) => { const b = await call(`/git/blobs/${sha}`); return new TextDecoder().decode(Uint8Array.from(atob(b.content.replace(/\s/g, '')), (c) => c.charCodeAt(0))); };
  return {
    call,
    async check() { const r = await call(''); branch = r.default_branch; return { isPrivate: r.private === true, canWrite: r.permissions?.push !== false }; },
    // Пустой репозиторий ещё не имеет ни одной ветки
    async head() {
      if (!branch) await this.check();
      try { return (await call(`/git/ref/heads/${encodeURIComponent(branch)}`)).object.sha; } catch (e) { if (e.code === 'conflict' || e.code === 'missing') return null; throw e; }
    },
    async files(commit) {
      const { tree } = await call(`/git/commits/${commit}`), list = await call(`/git/trees/${tree.sha}?recursive=1`);
      return { tree: tree.sha, files: Object.fromEntries(list.tree.filter((x) => x.type === 'blob').map((x) => [x.path, x.sha])) };
    },
    read: readBlob,
    async firstFile(path, text) { await call(`/contents/${path}`, 'PUT', { message: 'LIFE', content: btoa(text) }); },
    // Один коммит на все изменённые файлы. Если кто-то успел раньше, GitHub ответит конфликтом и ничего не затрёт.
    async commit(parent, tree, files) {
      const next = await call('/git/trees', 'POST', { base_tree: tree, tree: Object.entries(files).map(([path, content]) => ({ path, mode: '100644', type: 'blob', content })) });
      const made = await call('/git/commits', 'POST', { message: 'LIFE', tree: next.sha, parents: [parent] });
      await call(`/git/refs/heads/${encodeURIComponent(branch)}`, 'PATCH', { sha: made.sha, force: false });
      return made.sha;
    },
  };
}
