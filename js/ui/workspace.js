import { el, size, tree, empty } from './components.js';
import { panel, ask, iconButton, record } from './kit.js';
import { plan, inNamed, inCode } from '../organisation/planner.js';
import { getRules } from '../organisation/rules.js';
import { retrieve } from '../ai/assistant.js';
import { describe } from '../intelligence/knowledge.js';
import { modal, preview } from './preview.js';
import { graph } from './graph.js';
const edits = new Map();
let ops = [], tab = 'folders';
const mine = new Map(), theirs = new Map();
export const currentOps = () => ops;
export const keep = list => list.forEach(o => edits.set(o.source, { folder: o.folder, approved: o.approved, reason: o.reason }));
const note = textContent => el('p', { className: 'muted', textContent });
export function workspaceView(v, ctx) {
  const { data, dupes, step, query, scanning, render, apply, canWrite } = ctx;
  if (!data) return v.append(scanning ? empty('Reading the folder…', 'Files appear here as they are found.') : empty('Choose a folder to tidy', 'Its files, a preview of the organised result, and any duplicates appear here. Nothing moves until you approve.', el('button', { className: 'primary', textContent: 'Select folder', onclick: () => document.querySelector('#pick').click() })));
  ops = plan(data.files, getRules()); ops.forEach(o => Object.assign(o, edits.get(o.source)));
  const redraw = () => { v.replaceChildren(); workspaceView(v, ctx); };
  const onPick = p => { const f = data.files.find(f => f.path === p); if (f) preview(f, { files: data.files, dupes }, ops.find(o => o.source === p)); };
  const chip = (t, c) => el('i', { className: `chip ${c}`, textContent: t }), q = query.toLowerCase();
  const badges = p => { if (!marks.has(p)) return []; const f = data.files.find(f => f.path === p); if (!f) return [];
    return [f.name.toLowerCase().includes(q) ? chip('Name', 'blue') : null, f.text?.toLowerCase().includes(q) ? chip('Content', 'violet') : null, chip(describe(f).kind, 'green')].filter(Boolean); };
  // Deleting moves files to "OCD Trash" inside the folder, so it can be undone.
  const remove = async list => { if (list.length && await ask(`Delete ${list.length} duplicate files? They move to "OCD Trash" and can be restored from Activity & Undo.`)) apply(list.map(f => ({ source: f.path, folder: ['OCD Trash', ...f.path.split('/').slice(0, -1)].join('/'), size: f.size, modified: f.modified }))); };
  // Bulk delete never takes a copy out of a named folder or code project.
  const extras = dupes?.groups.flatMap(g => { const free = g.filter(f => !inNamed(f.path) && !inCode(f.path, data.files)).sort((a, b) => a.path.length - b.path.length); return free.length === g.length ? free.slice(1) : free; }) || [];
  const old = data.files.filter(f => Date.now() - f.modified > 365 * 864e5), large = [...data.files].sort((a, b) => b.size - a.size).slice(0, 10);
  const review = (title, list) => modal(title, ...(list.length ? list.map(f => el('div', { className: 'row' }, el('span', { textContent: f.path }), el('small', { textContent: `${size(f.size)}, ${new Date(f.modified).toLocaleDateString()}` }), el('button', { textContent: 'Preview', onclick: () => onPick(f.path) }))) : [note('Nothing to review.')]));
  const sort = async () => { const list = ready; if (await ask(`Move ${list.length} files? Nothing is overwritten.`)) apply(list); };
  const marks = new Set(query ? retrieve(data.files, query).map(f => f.path) : []);
  const taken = new Set(data.files.map(f => f.path)), moved = new Map();
  for (const o of ops) if (o.folder) {
    const name = o.source.split('/').pop(); let to = `${o.folder}/${name}`;
    for (let i = 2; taken.has(to); i++) to = `${o.folder}/${name.replace(/(\.[^.]*)?$/, ` (${i})$1`)}`;
    taken.add(to); moved.set(o.source, to);
  }
  const ready = ops.filter(o => o.approved && o.folder);
  const after = data.files.map(f => ({ ...f, path: moved.get(f.path) || f.path }));
  const dirs = paths => new Set(paths.flatMap(p => p.split('/').slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join('/'))));
  const before = dirs(data.files.map(f => f.path)), fresh = new Set([...dirs(after.map(f => f.path))].filter(d => !before.has(d)));
  const tabs = el('div', { className: 'tabs' }, ...[['folders', 'Folders'], ['graph', 'Knowledge graph']].map(([k, t]) => el('button', { textContent: t, className: tab === k ? 'on' : '', ariaPressed: String(tab === k), onclick: () => { tab = k; redraw(); } })),
    el('span', { textContent: `${data.files.length} files, ${size(data.files.reduce((s, f) => s + f.size, 0))}. Suggestions: ${moved.size} (${ready.length} ready, ${moved.size - ready.length} to check), ${fresh.size} new folders.` }));
  const steps = el('div', { className: 'steps' }, ...['Structure', 'Context and meaning', 'Knowledge graph', 'Organised folder'].map((t, i) => el('span', { className: i < step ? 'done' : i === step ? 'now' : '', textContent: `${i < step ? '✓' : i + 1} ${t}` })));
  const chips = el('div', { className: 'chips' },
    el('button', { textContent: `Sort as organised (${ready.length})`, disabled: !canWrite || !ready.length || step < 4, title: !canWrite ? 'Needs a folder opened in Chrome or Edge with access allowed' : step < 4 ? 'Still analysing the files' : '', onclick: sort }),
    el('button', { textContent: `Delete duplicates (${extras.length})`, disabled: !canWrite || !extras.length, onclick: () => remove(extras) }),
    el('button', { textContent: `Review old files (${old.length})`, onclick: () => review('Not changed in over a year', old) }),
    el('button', { textContent: 'Review large files', onclick: () => review('Largest files', large) }));
  v.append(steps, chips);
  if (tab === 'graph') return v.append(tabs, note('Drag nodes, drag the background to pan, scroll to zoom, click a file to preview.'), graph(data.files, dupes, query, onPick));
  const change = (o, k, value) => { record(`Plan: ${o.source}, ${k} set to ${value}`); o[k] = value; keep([o]); redraw(); };
  v.append(tabs, el('div', { className: 'cols' },
    panel('mine', 'My folder', tree(data.files, { marks, onPick, badges, open: true, memory: mine, tags: new Map(ops.map(o => [o.source, o.approved ? 'Will move' : 'Check'])) })),
    panel('after', step < 4 ? 'Organised folder (draft, still analysing)' : 'Organised folder (suggested)', note('Green: new folder. Orange: moved, with its old place. “?” needs your OK.'), tree(after, { memory: theirs, marks: new Set([...marks].map(p => moved.get(p) || p)), fresh, open: true, tags: new Map([...moved].map(([from, to]) => [to, `${ops.find(o => o.source === from).approved ? '' : '? '}from ${from.includes('/') ? from.slice(0, from.lastIndexOf('/')) : 'top level'}`])), onPick: p => onPick([...moved].find(m => m[1] === p)?.[0] || p) })),
      panel('dupes', 'Duplicates', ...(!dupes ? [note('Checking…')] : dupes.groups.length ? [
          el('div', { className: 'summary' }, el('span', { textContent: `${dupes.groups.length} ${dupes.groups.length === 1 ? 'group' : 'groups'}, ${extras.length} extra ${extras.length === 1 ? 'copy' : 'copies'}, ${size(extras.reduce((s, f) => s + f.size, 0))} reclaimable` }), el('button', { className: 'primary', textContent: `Delete copies (${extras.length})`, disabled: !canWrite, onclick: () => remove(extras) })),
          ...dupes.groups.map(g => el('div', {}, note(`${g.length} identical, ${size(g[0].size)} each`), ...g.map(f => el('div', { className: 'row' }, el('span', { textContent: f.path, onclick: () => onPick(f.path) }), inCode(f.path, data.files) || g.length < 2 ? el('i', { className: 'chip green', textContent: 'Keep' }) : iconButton('trash', `Delete ${f.path}`, () => remove([f]), { disabled: !canWrite })))))] : [note('No exact duplicates.')])),
      panel('plan', 'Where each file should go', ...ops.map(o => el('div', { className: 'move' },
          el('div', { className: 'row' }, el('input', { type: 'checkbox', checked: o.approved, ariaLabel: `Approve ${o.source}`, onchange: e => change(o, 'approved', e.target.checked) }), el('span', { textContent: o.source, onclick: () => onPick(o.source) }), el('i', { className: `chip ${o.score >= 75 ? 'green' : 'amber'}`, textContent: `${o.score}%` })),
          el('input', { value: o.folder, ariaLabel: `Folder for ${o.source}`, onchange: e => change(o, 'folder', e.target.value.trim()) }), note(o.reason))),
        el('details', {}, el('summary', { textContent: `${ops.stays.length} files stay, and why` }), ...ops.stays.map(s => note(`${s.source}: ${s.why}`))),
        el('button', { className: 'primary', textContent: `Apply ${ready.length} moves`, disabled: !canWrite || !ready.length, onclick: sort }))));
}
