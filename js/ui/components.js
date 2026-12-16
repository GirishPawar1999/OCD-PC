// Names from disk are inserted as text nodes, never as HTML.
export function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(k => k != null));
  return n;
}
export const size = b => { const i = b ? Math.min(4, Math.floor(Math.log(b) / Math.log(1024))) : 0; return `${(b / 1024 ** i).toFixed(i ? 1 : 0)} ${['B','KB','MB','GB','TB'][i]}`; };
export function icon(kind) {
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
  s.setAttribute('viewBox', '0 0 24 24');
  p.setAttribute('d', kind === 'folder' ? 'M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z' : 'M7 3h7l5 5v11a2 2 0 01-2 2H7a2 2 0 01-2-2V5a2 2 0 012-2zM14 3v5h5');
  s.append(p); return s;
}
// marks: search hits. tags: path -> note for moved files. fresh: folders the plan creates.
export function tree(files, { marks = new Set(), tags = new Map(), fresh = new Set(), open = false, onPick, memory = new Map(), badges } = {}) {
  const root = { dirs: new Map(), files: [], size: 0 };
  for (const f of files) {
    const parts = f.path.split('/'), name = parts.pop();
    let n = root, path = '';
    for (const d of parts) { path += (path ? '/' : '') + d; if (!n.dirs.has(d)) n.dirs.set(d, { dirs: new Map(), files: [], size: 0, path }); n = n.dirs.get(d); n.size += f.size; if (marks.has(f.path) || tags.has(f.path)) n.hit = true; }
    n.files.push({ name, path: f.path, size: f.size });
  }
  const list = n => el('ul', {},
    ...[...n.dirs].sort((a, b) => a[0].localeCompare(b[0])).map(([name, d]) => {
      const box = el('details', {}, el('summary', { className: fresh.has(d.path) ? 'new' : '' }, icon('folder'), name, el('small', { textContent: fresh.has(d.path) ? 'New folder' : size(d.size) })));
      box.addEventListener('toggle', () => { memory.set(d.path, box.open); if (box.open && box.childElementCount === 1) box.append(list(d)); });
      if (memory.get(d.path) ?? (d.hit || open)) { box.open = true; box.append(list(d)); }
      return el('li', {}, box);
    }),
    ...n.files.sort((a, b) => a.name.localeCompare(b.name)).map(f => el('li', {}, el('span', { className: `${marks.has(f.path) ? 'hit' : ''} ${tags.has(f.path) ? 'moved' : ''}`, title: f.path, onclick: () => onPick?.(f.path) }, icon('file'), f.name, ...(badges?.(f.path) || []), el('small', { textContent: tags.get(f.path) || size(f.size) })))));
  return el('div', { className: 'tree' }, list(root));
}

export const COLORS = { Documents: '#8B7CFF', Images: '#39C5F0', Videos: '#F16B76', Audio: '#F0B95A', Development: '#35C98B', Archives: '#C57BDB', Other: '#929BAF' };
export const when = t => new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
export function ago(t) {
  const s = Math.max(0, (Date.now() - t) / 1000);
  return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86400)} d ago`;
}
// An empty screen tells the person what to do next.
export function empty(title, text, ...actions) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', 'M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z'); s.append(p);
  return el('div', { className: 'empty' }, s, el('b', { textContent: title }), el('p', { textContent: text }), ...actions);
}
export const pageHead = (title, text, ...actions) => el('div', { className: 'page-head' }, el('div', {}, el('h2', { textContent: title }), text ? el('p', { textContent: text }) : null), actions.length ? el('div', { className: 'item-actions' }, ...actions) : null);
export const group = (title, ...kids) => el('div', { className: 'group' }, title ? el('h3', { textContent: title }) : null, ...kids);
export const item = (title, sub, ...actions) => el('div', { className: 'item' }, el('div', {}, el('b', { textContent: title }), sub ? el('small', { textContent: sub }) : null), actions.length ? el('div', { className: 'item-actions' }, ...actions) : null);
