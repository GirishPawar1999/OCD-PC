import { el, size, COLORS, empty, pageHead, group, item } from './components.js';
import { versions, similar, projects } from '../intelligence/relationships.js';
import { coverage } from '../intelligence/content.js';
const list = (rows, none) => el('div', { className: 'card' }, ...(rows.length ? rows : [el('p', { className: 'muted', textContent: none })]));
const stat = (value, label) => el('div', { className: 'stat' }, el('b', { textContent: value }), el('small', { textContent: label }));

export function insightsView(v, { data, dupes, scanning, reread, extra = [] }) {
  if (!data) return v.append(el('div', { className: 'page' }, pageHead('Insights'), empty(scanning ? 'Reading the folder…' : 'No folder yet', scanning ? 'Insights appear as soon as the scan finishes.' : 'Select a folder to see what is in it, what takes space, and how well its contents were read.')));
  const files = data.files, total = files.reduce((s, f) => s + f.size, 0), cats = {};
  for (const f of files) { const c = cats[f.category] ||= { n: 0, bytes: 0 }; c.n++; c.bytes += f.size; }
  const order = Object.entries(cats).sort((a, b) => b[1].bytes - a[1].bytes), big = [...files].sort((a, b) => b.size - a.size).slice(0, 5), top = big[0]?.size || 1;
  const cov = coverage(files), done = cov.total - cov.pending, reclaim = dupes ? dupes.groups.reduce((s, g) => s + g[0].size * (g.length - 1), 0) : null;
  const old = files.filter(f => Date.now() - f.modified > 365 * 864e5).length;
  const issues = [...(data.errors || []).map(e => `Not scanned: ${e}`), ...(dupes?.skipped || []).map(e => `Not compared: ${e}`)];
  const ver = versions(files), sim = similar(files), proj = projects(files);
  v.append(el('div', { className: 'page' },
    pageHead('Insights', 'What is in this folder, and how well OCD-PC understood it.', el('button', { textContent: 'Read contents again', disabled: !!scanning, onclick: reread })),
    el('div', { className: 'stats' }, stat(files.length.toLocaleString(), 'files'), stat(String(data.folders ?? 0), 'folders'), stat(size(total), 'total size'), stat(dupes ? size(reclaim) : '…', 'in duplicate copies'), stat(String(old), 'not changed in a year')),
    group('Storage by type', el('div', { className: 'card', style: 'padding:14px' }, el('div', { className: 'bar', role: 'img', ariaLabel: 'Storage by type' }, ...order.map(([k, c]) => Object.assign(el('i', { title: `${k}: ${size(c.bytes)}` }), { style: `flex-grow:${Math.max(1, c.bytes)};background:${COLORS[k] || COLORS.Other}` }))),
      el('div', { className: 'legend' }, ...order.map(([k, c]) => el('span', {}, Object.assign(el('i'), { style: `background:${COLORS[k] || COLORS.Other}` }), `${k} · ${c.n} · ${size(c.bytes)}`))))),
    group('Content reading', el('div', { className: 'card' },
      item(`${done.toLocaleString()} of ${cov.total.toLocaleString()} files checked`, `${cov.ok} read in full or in part · ${cov.metadata} by name and type only (images, audio, video, archives) · ${cov.empty} had no text · ${cov['too-large']} over 20 MB · ${cov.error} could not be read`),
      el('div', { style: 'padding:0 14px 14px' }, el('div', { className: 'meter' }, Object.assign(el('i'), { style: `width:${cov.total ? Math.round(done / cov.total * 100) : 0}%` }))),
      el('p', { className: 'muted', style: 'padding:0 14px 12px', textContent: 'PDF reading covers the first 10 pages. PDF, Word, Excel and PowerPoint readers download once, then work offline.' }))),
    group('Largest files', el('div', { className: 'card' }, ...big.map(f => el('div', { className: 'item' }, el('div', {}, el('b', { textContent: f.name }), el('small', { textContent: f.path }), el('div', { className: 'meter' }, Object.assign(el('i'), { style: `width:${Math.max(2, f.size / top * 100)}%` }))), el('b', { textContent: size(f.size) }))))),
    group('Possible versions', list(ver.map(g => el('p', { textContent: g.map(f => f.path).join('  ·  ') })), 'No files look like versions of each other.')),
    group('Similar text', list(sim.map(s => el('p', { textContent: `${Math.round(s.score * 100)}% similar: ${s.a}  ·  ${s.b}` })), 'No near-identical documents found.')),
    group('Code projects', list(proj.map(p => el('p', { textContent: `${p.root}: ${p.manifest}, ${p.count} files` })), 'No code projects found.')),
    ...(issues.length ? [group(`Could not process (${issues.length})`, list(issues.slice(0, 50).map(t => el('p', { textContent: t })), ''))] : []), ...extra));
}
