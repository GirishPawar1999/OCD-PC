import { el } from './components.js';
import { describe, links } from '../intelligence/knowledge.js';
const spot = new Map(); // positions survive redraws
let view = { x: 0, y: 0, z: 1 };
export function graph(files, dupes, query, onPick) {
  const c = el('canvas', { width: 1100, height: 700 }), x = c.getContext('2d'), nodes = new Map(), edges = [];
  const COLORS = ['#60a5fa', '#f472b6', '#34d399', '#fbbf24', '#a78bfa', '#fb7185', '#22d3ee', '#a3e635'];
  const shown = files.slice(0, 200), info = new Map(shown.map(f => [f.path, describe(f)])), kinds = [...new Set([...info.values()].map(k => k.kind))];
  const add = (id, props) => { nodes.set(id, Object.assign(spot.get(id) || {}, { id }, props, spot.has(id) ? {} : { x: props.x0, y: props.y0 })); spot.set(id, nodes.get(id)); };
  kinds.forEach((kind, i) => {
    const t = i / kinds.length * 6.283, hx = 550 + (kinds.length > 1 ? 330 * Math.cos(t) : 0), hy = 350 + (kinds.length > 1 ? 230 * Math.sin(t) : 0), color = COLORS[i % 8];
    const group = shown.filter(f => info.get(f.path).kind === kind);
    add('● ' + kind, { hub: true, color, r: 14, label: `${kind} (${group.length})`, x0: hx, y0: hy });
    group.forEach((f, j) => { const u = j * 2.4, d = 45 + 9 * Math.sqrt(j); add(f.path, { color, r: 6, label: f.name, x0: hx + d * Math.cos(u), y0: hy + d * Math.sin(u) }); edges.push([f.path, '● ' + kind]); });
  });
  for (const e of links(shown, dupes)) if (nodes.has(e[0]) && nodes.has(e[1])) edges.push(e);
  shown.forEach((a, i) => shown.slice(i + 1).forEach(b => { const other = info.get(b.path).terms.split(', '), both = info.get(a.path).terms.split(', ').filter(w => w && other.includes(w)); if (both.length > 2) edges.push([a.path, b.path, `shares ${both[0]}`]); }));
  const list = [...nodes.values()];
  const ink = getComputedStyle(document.documentElement).getPropertyValue('--text');
  let hover = null, drag = null, last = null, moved = false, heat = 0;
  const draw = () => {
    const near = new Set(hover ? edges.filter(e => e.includes(hover.id)).flat() : []);
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 1100, 700); x.setTransform(view.z, 0, 0, view.z, view.x, view.y);
    for (const [p, q, t] of edges) { const a = nodes.get(p), b = nodes.get(q); x.strokeStyle = hover && (a === hover || b === hover) ? '#3b82f6' : t ? '#f0a64b' : '#8884'; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); }
    for (const n of list) {
      const hit = query && n.id.toLowerCase().includes(query.toLowerCase()), dim = hover && n !== hover && !near.has(n.id);
      x.globalAlpha = dim ? .2 : 1; x.fillStyle = hit ? '#ffd60a' : n.color; x.beginPath(); x.arc(n.x, n.y, n.r, 0, 7); x.fill();
      if (n.hub || hit || n === hover || near.has(n.id) || list.length < 70) { x.font = n.hub ? 'bold 14px system-ui' : '11px system-ui'; x.fillStyle = ink; x.fillText(n.label.slice(0, 32), n.x + n.r + 4, n.y + 4); }
    }
    for (const [p, q, t] of edges) if (t && hover && (p === hover.id || q === hover.id)) { x.globalAlpha = 1; x.fillStyle = '#f0a64b'; x.fillText(t, (nodes.get(p).x + nodes.get(q).x) / 2, (nodes.get(p).y + nodes.get(q).y) / 2); }
    x.globalAlpha = 1;
  };
  const tick = () => {
    if (!c.isConnected) return;
    if (heat-- > 0) {
      if (drag && last) Object.assign(drag, last.world);
    }
    draw(); requestAnimationFrame(tick);
  };
  const side = el('div', { className: 'info' }, el('b', { textContent: 'Legend' }), ...list.filter(n => n.hub).map(n => { const i = el('p', { textContent: `● ${n.label}` }); i.style.color = n.color; return i; }), el('p', { className: 'muted', textContent: `${shown.length} files, ${edges.filter(e => e[2]).length} relationships. Click a file for details.` }));
  const show = id => { const k = info.get(id), rel = edges.filter(e => e[2] && e.includes(id)).map(([a, b, t]) => el('p', { textContent: `${t}: ${a === id ? b : a}` }));
    side.replaceChildren(el('b', { textContent: id }), el('p', { textContent: k.meaning }), el('p', { textContent: `Kind: ${k.kind}` }), el('p', { textContent: `Key terms: ${k.terms || 'none'}` }), el('b', { textContent: 'Related' }), ...(rel.length ? rel : [el('p', { textContent: 'No related files.' })]), el('button', { textContent: 'Preview', onclick: () => onPick(id) })); };
  const at = e => { const r = c.getBoundingClientRect(), s = Math.min(r.width / 1100, r.height / 700), sx = (e.clientX - r.left - (r.width - 1100 * s) / 2) / s, sy = (e.clientY - r.top - (r.height - 700 * s) / 2) / s; return { sx, sy, world: { x: (sx - view.x) / view.z, y: (sy - view.y) / view.z } }; };
  const find = w => list.find(n => Math.hypot(n.x - w.x, n.y - w.y) < 12);
  c.onpointerdown = e => { last = at(e); drag = find(last.world); moved = false; c.setPointerCapture(e.pointerId); };
  c.onpointermove = e => {
    const p = at(e);
    if (!last) return void (hover = find(p.world));
    moved ||= Math.hypot(p.sx - last.sx, p.sy - last.sy) > 3;
    if (!moved) return;
    if (drag) Object.assign(drag, p.world); else { view.x += p.sx - last.sx; view.y += p.sy - last.sy; }
    last = p;
  };
  c.onpointerup = () => { if (!moved && drag && !drag.hub) show(drag.id); drag = last = null; };
  c.onwheel = e => { e.preventDefault(); const p = at(e), z = Math.max(.3, Math.min(4, view.z * (e.deltaY < 0 ? 1.1 : .9))); view = { z, x: p.sx - p.world.x * z, y: p.sy - p.world.y * z }; };
  requestAnimationFrame(tick);
  return el('div', { className: 'graph' }, c, side);
}
