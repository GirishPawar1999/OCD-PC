import { el, when, ago, empty, pageHead, group } from './components.js';
import { activity, clearActivity, ask, record, svg } from './kit.js';
const STATUS = { moved: ['Moved', 'ok'], undone: ['Restored', ''], failed: ['Failed', 'bad'], pending: ['Interrupted', 'warn'] };
export function historyView(v, { journal, undo, canWrite, render }) {
  const log = activity().reverse(), moves = [...journal].reverse();
  const row = j => { const [label, kind] = STATUS[j.status] || [j.status, ''];
    return el('div', { className: 'item' }, el('div', {}, el('b', { textContent: j.from.split('/').pop() }), el('small', { textContent: `${j.from}  →  ${j.to || j.folder}` }), el('small', { textContent: `${ago(j.time)} · ${j.root?.name || 'folder'}${j.error ? ` · ${j.error}` : ''}` })),
      el('div', { className: 'item-actions' }, el('span', { className: `badge ${kind}`, textContent: label }), j.status === 'moved' ? el('button', { textContent: 'Undo', disabled: !canWrite, title: canWrite ? 'Put this file back' : 'Open the folder it came from, with access allowed, to undo', onclick: () => undo(j) }) : null)); };
  v.append(el('div', { className: 'page' },
    pageHead('Activity & Undo', 'Every move is written down before it happens, so you can put any file back.'),
    group(`File changes (${moves.length})`, moves.length ? el('div', { className: 'card' }, ...moves.map(row)) : empty('No file changes yet', 'When you sort files or delete duplicates, each move shows up here with an Undo button.')),
    group(`Everything that happened (latest ${log.length})`, el('div', { className: 'card' }, ...(log.length ? log.map(a => el('p', {}, el('span', { className: 'muted', textContent: `${when(a.time)}  ` }), a.text)) : [el('p', { className: 'muted', textContent: 'Nothing recorded yet.' })])),
      log.length ? el('div', { className: 'item-actions' }, el('button', { className: 'danger', textContent: 'Clear activity log', onclick: async () => { if (await ask('Clear the activity log? File changes and Undo are kept.', { yes: 'Clear log', danger: true })) { clearActivity(); record('Activity log cleared'); render(); } } })) : null)));
}
