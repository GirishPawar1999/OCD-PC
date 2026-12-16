const open = () => new Promise((res, rej) => {
  const r = indexedDB.open('ocd-pc', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function run(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction('kv', mode), q = fn(t.objectStore('kv'));
    t.oncomplete = () => { db.close(); res(q.result); }; t.onerror = () => rej(t.error);
  });
}
export const saveHandle = h => run('readwrite', s => s.put(h, 'folder'));
export const loadHandle = () => run('readonly', s => s.get('folder'));
export const forgetHandle = () => run('readwrite', s => s.delete('folder'));
export const supported = () => 'showDirectoryPicker' in window;
export async function ensurePermission(handle) {
  const o = { mode: 'readwrite' };
  return (await handle.queryPermission(o)) === 'granted' || (await handle.requestPermission(o)) === 'granted';
}
export const saveJournal = j => run('readwrite', s => s.put(j, 'journal'));
export const loadJournal = () => run('readonly', s => s.get('journal'));
// Generic key-value helpers, used by the encrypted memory in security/cache.js.
export const getItem = k => run('readonly', s => s.get(k));
export const setItem = (k, v) => run('readwrite', s => s.put(v, k));
export const delItem = k => run('readwrite', s => s.delete(k));
export const allKeys = () => run('readonly', s => s.getAllKeys());
