import { el } from './components.js';
import { record } from './kit.js';
let hide; const tasks = new Map(), box = () => document.querySelector('#notes');
function draw() {
  box().replaceChildren(el('b', { textContent: 'Notifications' }), el('button', { textContent: 'Close', onclick: () => { box().hidden = true; document.querySelector('#bell').focus(); } }),
    ...[...tasks].reverse().map(([name, t]) => el('div', { className: `note ${t.state}` }, el('b', { textContent: name }), el('small', { textContent: `${{ run: 'In progress', ok: 'Done', bad: 'Error' }[t.state]}: ${t.text}` }),
      t.state === 'run' ? el('progress', t.frac == null ? {} : { value: t.frac }) : null)));
  const n = [...tasks.values()].filter(t => t.state === 'run').length;
  const bad = [...tasks.values()].some(t => t.state === 'bad');
  document.querySelector('#bell').dataset.count = n || (bad ? '!' : '');
}
export function task(name) {
  const set = (state, text, frac) => { tasks.delete(name); tasks.set(name, { state, text, frac }); if (state !== 'run') record(`${name}: ${text}`); if (state === 'bad') { box().hidden = false; clearTimeout(hide); hide = setTimeout(() => { if (![...tasks.values()].some(x => x.state === 'run')) box().hidden = true; }, 8000); } draw(); };
  record(`${name} started`); set('run', 'Starting'); box().hidden = false;
  return { update: (t, f) => set('run', t, f), done: t => { set('ok', t); setTimeout(() => { if ([...tasks.values()].every(x => x.state === 'ok')) box().hidden = true; }, 4000); }, fail: t => set('bad', t) };
}
export const initNotes = () => document.querySelector('#bell').onclick = () => { box().hidden = !box().hidden; draw(); };
