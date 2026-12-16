import * as access from './filesystem/folder-access.js';
import { scan, record } from './filesystem/scanner.js';
import { findDuplicates, workerHasher } from './duplicates/hash-engine.js';

import { historyView } from './ui/history-view.js';
import { move } from './organisation/executor.js';
import { insightsView } from './ui/extra-views.js';
import { rulesView } from './ui/rules-view.js';
import { workspaceView } from './ui/workspace.js';
import { task, initNotes } from './ui/notify.js';
import { initChat } from './ui/chat.js';
import * as ai from './ai/assistant.js';
import { extract } from './intelligence/content.js';
import { settingsView } from './ui/settings-view.js';
import { svg, tour, record as record_activity } from './ui/kit.js';
import * as cache from './security/cache.js';
let step = 0, journal = [], bg = null, query = '', rootKey = '';
const $ = s => document.querySelector(s);
let data = null, dupes = null, handle = null, controller = null, paused = false, resume = () => {};

const status = t => $('#status').textContent = t;
const theme = () => document.documentElement.dataset.theme;
const setTheme = k => { const r = document.documentElement; r.classList.add('swap'); r.dataset.theme = k; requestAnimationFrame(() => requestAnimationFrame(() => r.classList.remove('swap'))); localStorage.setItem('look', k); record_activity(`Theme set to ${k}`); };
// Drops everything read from files: remembered copy in storage and the copy held in memory.
async function forgetMemory() {
  bg?.abort(); await cache.wipeAll();
  for (const f of data?.files || []) { delete f.text; delete f.idea; delete f.read; }
  record_activity('Remembered file contents deleted'); status('Remembered file contents deleted. Use “Read contents again” in Insights to rebuild.');
}
async function disconnect() {
  bg?.abort(); await cache.remove(handle?.name); await forgetMemory(); await access.forgetHandle();
  handle = data = dupes = null; rootKey = ''; $('#pick').textContent = 'Select folder'; $('#where').textContent = 'No folder selected'; status('Folder disconnected and its remembered contents deleted.'); render();
}
function reread() { if (data && !controller) analyse(rootKey); }
const views = {
  settings: v => settingsView(v, { theme, setTheme, disconnect, forgetMemory, tour, render, scanning: !!controller, hasFolder: !!handle })
};
Object.assign(views, {
  overview: v => workspaceView(v, { data, dupes, step, render, query, scanning: !!controller, apply, canWrite: !!handle && access.supported() && !controller && !data?.cancelled }),
  insights: v => insightsView(v, { data, dupes, scanning: !!controller, reread }),
  rules: v => rulesView(v, { render }),
  activity: v => historyView(v, { journal, undo, render, canWrite: !!handle && !!data && !controller })
});
const TRASH = 'OCD Trash/';
const saveJournal = () => access.saveJournal(journal);
async function apply(ops) {
  bg?.abort(); const t = task('Moving files');
  if (!await access.ensurePermission(handle)) return status('Permission denied.');
  controller = new AbortController(); const signal = controller.signal; busy(true); render();
  let ok = 0;
  try {
    for (const o of ops) {
      if (signal.aborted) break;
      t.update(o.source, ok / ops.length);
      const j = { root: handle, from: o.source, folder: o.folder, time: Date.now(), status: 'pending' };
      journal.push(j); await saveJournal(); // recorded before any change
      try { Object.assign(j, await move(handle, o.source, o.folder, o.source.split('/').pop(), o), { status: 'moved' }); ok++; }
      catch (e) { Object.assign(j, { status: 'failed', error: e.message }); }
      await saveJournal();
    }
  } catch (e) { status(`Stopped: ${e.message}`); }
  busy(false); t[ok === ops.length ? 'done' : 'fail'](`${ok} of ${ops.length} files moved and verified.`); await startScan();
}
async function undo(j) {
  if (!await j.root.isSameEntry(handle)) return status(`Open “${j.root.name}” to undo this move.`);
  if (!await access.ensurePermission(handle)) return status('Permission denied.');
  const back = j.from.split('/'), name = back.pop();
  bg?.abort(); controller = new AbortController(); busy(true); render();
  let message;
  try {
    // Files are only planned from the top level, so they return to the root.
    const r = await move(handle, j.to, back.join('/'), name, j);
    j.status = 'undone'; await saveJournal(); message = `Restored as ${r.to.replace(/^\//, '')}.`;
  } catch (e) { message = `Undo failed: ${e.message}`; }
  busy(false); task('Undo')[j.status === 'undone' ? 'done' : 'fail'](message); await startScan();
}
function render() {
  const name = views[location.hash.slice(1)] ? location.hash.slice(1) : 'overview';
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const keep = $('#view').dataset.name === name ? $('#view').scrollTop : 0;
  $('#view').dataset.name = name; $('#view').replaceChildren(); views[name]($('#view')); $('#view').scrollTop = keep;
  document.title = `${{ overview: 'Workspace', insights: 'Insights', rules: 'Rules', activity: 'Activity & Undo', settings: 'Settings' }[name]} · OCD-PC`;
}
// Scan and analysis progress only redraws pages that show it, so typing in Rules or Settings is never interrupted.
const soft = () => { if (['overview', 'insights'].includes($('#view').dataset.name)) render(); };
function busy(on) {
  $('#cancel').hidden = !on; $('#pick').disabled = on;
  if (!on) { controller = null; paused = false; $('#pause').hidden = true; $('#pause').textContent = 'Pause'; }
}
async function startScan() {
  bg?.abort(); step = 0; controller = new AbortController(); data = dupes = null; busy(true); $('#pause').hidden = false;
  $('#where').textContent = `${handle.name} /`; render();
  const t = task(`Scanning ${handle.name}`), signal = controller.signal, gate = () => paused ? new Promise(r => resume = r) : null;
  let last = 0;
  data = await scan(handle, { signal, gate, onProgress: (o, path) => {
    if (Date.now() - last < 600) return;
    last = Date.now(); data = { ...o, files: [...o.files] }; t.update(path); render();
  } });
  data.files = data.files.filter(f => !f.path.startsWith(TRASH));
  busy(false); t[data.cancelled ? 'fail' : 'done'](data.cancelled ? 'Scan cancelled.' : `${data.files.length} files, ${data.folders} folders${data.errors.length ? `, ${data.errors.length} could not be read` : ''}.`); render();
  if (!data.cancelled) analyse(handle.name);
}
// Runs in the background, so browsing, search and chat stay usable.
async function analyse(root) {
  bg?.abort(); const c = bg = new AbortController(), signal = c.signal, files = data.files;
  step = 1; soft(); const d = task('Finding duplicates'), h = workerHasher();
  try {
    const found = await findDuplicates(files, h.hash, { signal, onProgress: (n, all) => d.update(`${n} of ${all}`, n / all) });
    if (signal.aborted) return d.fail('Stopped.');
    dupes = found; d.done(`${found.groups.length} ${found.groups.length === 1 ? 'group' : 'groups'} of identical files.`); soft();
  } catch (e) { d.fail(e.message); } finally { h.stop(); }
  const r = task('Reading file contents');
  try {
    const saved = (await cache.load(root)) || {};
    for (const f of files) { const k = saved[f.path]; if (k && k.size === f.size && k.modified === f.modified && (k.text || f.category !== 'Images')) { f.text = k.text; f.idea = k.idea; } }
    const got = await extract(files, (n, all) => r.update(`${n} of ${all}`, n / all), signal);
    if (signal.aborted) return r.fail('Stopped.');
    const save = () => cache.save(root, files).catch(() => {});
    await save();
    const keep = cache.retention();
    r.done(`${got.ok + got.empty} of ${files.length} files read${got.metadata ? `, ${got.metadata} by name and type only` : ''}${got.failed ? `, ${got.failed} unreadable` : ''}. ${keep ? 'Memory clears automatically.' : 'Nothing is kept after you close this tab.'}`);
    if (ai.ready() || $('#model').dataset.state !== 'failed') {
      step = 1; soft(); const u = task('Understanding files');
      try {
        await ai.load(() => {});
        const todo = files.filter(f => f.text?.trim() && !f.idea);
        for (const [i, f] of todo.entries()) {
          if (signal.aborted) return u.fail('Stopped.');
          try { f.idea = await ai.understand(f); } catch { /* unusable reply, keep the rule result */ }
          u.update(f.name, i / todo.length);
        }
        await save(); u.done(`${todo.length} files read by the model.`);
      } catch (e) { u.fail(e.message); }
    }
    if (signal.aborted) return;
    step = 2; soft(); await new Promise(res => setTimeout(res, 50));
    step = 4; soft();
  } catch (e) { r.fail(e.message); }
}
$('#pick').onclick = async () => {
  if (!access.supported()) return $('#fallback').click();
  try {
    // A saved folder is reopened on the first click; afterwards the button picks a new one.
    if (!handle || data) handle = await window.showDirectoryPicker({ mode: 'readwrite' });
    if (!await access.ensurePermission(handle)) { handle = null; return status('Permission denied. Select the folder again and allow access.'); }
    await access.saveHandle(handle).catch(() => {});
    $('#pick').textContent = 'Select another folder';
    await startScan();
  } catch (e) { handle = null; busy(false); status(e.name === 'AbortError' ? 'No folder selected.' : `Could not open folder: ${e.message}`); }
};
$('#fallback').onchange = e => {
  const files = [...e.target.files].map(f => record(f, f.webkitRelativePath.split('/').slice(1).join('/') || f.name));
  const rootName = e.target.files[0]?.webkitRelativePath.split('/')[0] || 'Imported folder';
  const dirs = new Set(files.flatMap(f => f.path.split('/').slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join('/'))));
  data = { files, folders: Math.max(0, dirs.size - 1), errors: [] }; dupes = null; bg?.abort(); rootKey = `${rootName} (read-only)`; $('#where').textContent = `${rootName} / (read-only)`; task('Import').done(`${files.length} files.`); e.target.value = ''; render(); analyse(rootKey);
};
$('#pause').onclick = () => { paused = !paused; $('#pause').textContent = paused ? 'Resume' : 'Pause'; if (!paused) resume(); };
$('#cancel').onclick = () => { task('Cancel').done('Cancelled by you.'); controller?.abort(); paused = false; resume(); };
document.documentElement.dataset.theme = localStorage.getItem('look') || 'dark';
window.onhashchange = render; initNotes(); render();
$('#search').oninput = e => { query = e.target.value; render(); };
initChat(() => ({ data, dupes, render }));
function loadModel() {
const m = task('Language model'); const label = (state, t) => { $('#model').dataset.state = state; $('#model').textContent = t; };
ai.load((text, p) => { m.update(text, p); label('load', `Downloading ${Math.round((p || 0) * 100)}%`); }).then(() => { m.done('Ready.'); label('ok', 'Ready'); $('#name').value = ai.NAME.startsWith('Qwen') ? 'qwen' : 'gemma'; }).catch(e => (label('failed', 'Not available'), m.fail(`${e.message}. Chat will list matching files only.`)));
}
loadModel(); window.addEventListener('model', loadModel);
$('#bell').append(svg('bell')); $('#help').append(svg('help')); $('#help').onclick = () => tour(true);
cache.guard({ onSweep: n => record_activity(`Expired remembered contents deleted (${n})`), onIdle: () => { for (const f of data?.files || []) { delete f.text; delete f.idea; delete f.read; } bg?.abort(); status(`Remembered contents were cleared after ${cache.IDLE_MINUTES} minutes away. Use “Read contents again” in Insights to rebuild.`); soft(); } });
setTimeout(() => tour(), 400);
access.loadJournal().then(j => { journal = j || []; render(); }).catch(() => status('Activity history could not be loaded.'));
if (access.supported()) access.loadHandle().then(h => { if (h) { handle = h; $('#pick').textContent = `Reconnect “${h.name}”`; } }).catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js').catch(() => {});
if (!access.supported()) task('Browser support').fail(navigator.brave
  ? 'Brave blocks folder editing by default. Open brave://flags/#file-system-access-api, set it to Enabled and relaunch. Until then the folder is read-only.'
  : 'This browser can only read a folder. To move or delete files, use Chrome or Edge on a computer.');
