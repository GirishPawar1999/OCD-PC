// Remembered file contents ("memory"), kept safe:
//  - encrypted at rest (AES-GCM, key is non-extractable and lives only in this browser profile)
//  - secrets and card numbers are masked before anything is stored
//  - expires after the retention period you choose, and is swept regularly
//  - the in-memory copy is dropped after a period of inactivity
// Honest limit: this protects stored data from casual copying of browser files. Code running on this same
// page could still ask the browser to decrypt it, which is why the page's Content-Security-Policy is strict.
import { getItem, setItem, delItem, allKeys } from '../filesystem/folder-access.js';
import { redact } from '../ai/guard.js';
export const OPTIONS = [[0, 'Don’t keep'], [60, '1 hour'], [1440, '1 day'], [10080, '7 days']];
export const IDLE_MINUTES = 30, SWEEP_MINUTES = 5;
const PREFIX = 'know:', KEY = 'cache-key';
export const retention = () => { const raw = localStorage.getItem('retention'), v = Number(raw); return raw !== null && OPTIONS.some(o => o[0] === v) ? v : 1440; };
export const setRetention = m => localStorage.setItem('retention', String(m));

let keyPromise;
const key = () => keyPromise ||= (async () => {
  let k = await getItem(KEY).catch(() => null);
  if (!k) { k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await setItem(KEY, k); }
  return k;
})();
const enc = new TextEncoder(), dec = new TextDecoder();
async function seal(obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { v: 1, iv, savedAt: Date.now(), data: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), enc.encode(JSON.stringify(obj))) };
}
async function open(rec) { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: rec.iv }, await key(), rec.data))); }
const expired = rec => !rec?.savedAt || Date.now() - rec.savedAt > retention() * 60000;

export async function save(root, files) {
  if (!retention()) return remove(root);
  const out = {};
  for (const f of files) if (f.text || f.idea) out[f.path] = { size: f.size, modified: f.modified, text: redact(f.text || ''), idea: f.idea };
  await setItem(PREFIX + root, await seal(out));
}
export async function load(root) {
  const rec = await getItem(PREFIX + root).catch(() => null);
  if (!rec) return null;
  if (expired(rec) || !rec.iv) { await remove(root); return null; }
  try { return await open(rec); } catch { await remove(root); return null; }
}
export const remove = root => delItem(PREFIX + root).catch(() => {});
export async function wipeAll() {
  const keys = (await allKeys().catch(() => [])).filter(k => String(k).startsWith(PREFIX));
  await Promise.all(keys.map(k => delItem(k).catch(() => {})));
  return keys.length;
}
export async function sweep() {
  let n = 0;
  for (const k of (await allKeys().catch(() => [])).filter(k => String(k).startsWith(PREFIX))) {
    const rec = await getItem(k).catch(() => null);
    if (!rec || expired(rec)) { await delItem(k).catch(() => {}); n++; }
  }
  return n;
}
export async function summary() {
  const keys = (await allKeys().catch(() => [])).filter(k => String(k).startsWith(PREFIX));
  const times = (await Promise.all(keys.map(k => getItem(k).then(r => r?.savedAt).catch(() => 0)))).filter(Boolean);
  return { count: keys.length, oldest: times.length ? Math.min(...times) : 0 };
}
// Runs a sweep now and every few minutes; calls onIdle once when you have been away for a while.
export function guard({ onSweep, onIdle }) {
  let timer;
  const arm = () => { clearTimeout(timer); timer = setTimeout(async () => { await wipeAll(); onIdle(); }, IDLE_MINUTES * 60000); };
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(e => addEventListener(e, arm, { passive: true }));
  const run = async () => { const n = await sweep(); if (n) onSweep(n); };
  run(); setInterval(run, SWEEP_MINUTES * 60000); arm();
  // "Don't keep" means nothing is left behind when the tab closes.
  addEventListener('pagehide', () => { if (!retention()) wipeAll(); });
}
