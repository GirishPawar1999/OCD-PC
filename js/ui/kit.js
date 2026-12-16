import { el } from './components.js';
import { mailto, CONTACT } from '../config.js';
const PATHS = { close: 'M6 6l12 12M18 6L6 18', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', send: 'M3 11l18-8-8 18-2-8z', stop: 'M6 6h12v12H6z', eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 10a2 2 0 100 4 2 2 0 000-4', min: 'M5 18h14', max: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4', help: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9.5a2.5 2.5 0 115 .5c-1.5 1-2.5 1.5-2.5 3M12 17h0', up: 'M12 16V4M7 9l5-5 5 5M5 20h14', down: 'M12 4v12M7 11l5 5 5-5M5 20h14', plus: 'M12 5v14M5 12h14', undo: 'M4 12a8 8 0 103-6M4 4v4h4' };
export function svg(name) {
  const make = t => document.createElementNS('http://www.w3.org/2000/svg', t), s = make('svg'), p = make('path');
  s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', PATHS[name]); s.append(p); return s;
}
export const iconButton = (name, label, onclick, props = {}) => el('button', { className: 'icon', title: label, ariaLabel: label, onclick, ...props }, svg(name));
export function record(text) {
  try { localStorage.setItem('activity', JSON.stringify([...activity(), { time: Date.now(), text }].slice(-500))); } catch { /* storage full or blocked */ }
}
export const activity = () => { try { return JSON.parse(localStorage.getItem('activity')) || []; } catch { return []; } };
export const clearActivity = () => localStorage.removeItem('activity');
export const ask = (message, { yes = 'Yes, continue', danger = false } = {}) => new Promise(done => {
  const end = ok => { record(`${ok ? 'Confirmed' : 'Declined'}: ${message}`); d.close(); d.remove(); done(ok); };
  const d = el('dialog', { oncancel: () => end(false), ariaLabel: 'Confirm' }, el('p', { textContent: message }),
    el('div', { className: 'dialog-actions' }, el('button', { textContent: 'Cancel', onclick: () => end(false) }), el('button', { className: danger ? 'primary danger' : 'primary', textContent: yes, onclick: () => end(true) })));
  document.body.append(d); d.showModal();
});
// Collapse, maximise and drag the corner to resize. The layout is remembered.
let layout = {}; try { layout = JSON.parse(localStorage.getItem('layout')) || {}; } catch { /* use defaults */ }
export function panel(id, title, ...kids) {
  const state = layout[id] ||= {}, save = () => { try { localStorage.setItem('layout', JSON.stringify(layout)); } catch { /* not remembered */ } };
  const apply = () => { box.classList.toggle('min', !!state.min); box.classList.toggle('max', !!state.max); if (state.w) box.style.width = state.w; if (state.h) box.style.height = state.h; };
  const toggle = k => { state[k] = !state[k]; state[k === 'min' ? 'max' : 'min'] = false; apply(); save(); };
  const box = el('section', { id }, el('header', {}, el('h3', { textContent: title }), iconButton('min', 'Minimise or restore', () => toggle('min')), iconButton('max', 'Maximise or restore', () => toggle('max'))), el('div', { className: 'body' }, ...kids));
  box.onpointerup = () => { if (box.style.width || box.style.height) { state.w = box.style.width; state.h = box.style.height; save(); } };
  apply(); return box;
}

// Guided tour: each step lights up the real control it explains. Steps whose control is not on screen yet
// (the panels appear after a folder is scanned) still show, with a note about when they appear.
const STEPS = [
  { title: 'Tidy a folder in four steps', text: 'OCD-PC reads a folder, suggests where each file belongs, and moves files only after you approve. Everything stays in your browser. This tour points at the controls that matter.' },
  { to: '#pick', title: 'Start here', text: 'Select the folder you want to organise. Chrome and Edge can move files; other browsers read only.' },
  { to: '#search', title: 'Search names and contents', text: 'Matches in file names and inside documents are highlighted in both folder trees.' },
  { to: 'nav', title: 'Five places to go', text: 'Workspace is where you review and act. Insights summarises the folder. Rules sets your sorting. Activity & Undo records every move. Settings controls privacy.', side: 'right' },
  { to: '#view .chips', miss: 'These buttons appear once a folder is scanned.', title: 'Act on what you reviewed', text: 'Sort as organised moves approved files. Delete duplicates sends extra copies to a restorable trash folder. Review old and large files first if you like.' },
  { to: '#plan', miss: 'This panel appears once a folder is scanned.', title: 'Approve each suggestion', text: 'Every file shows where it would go, how confident the match is and why. Untick to skip a file, or type a different folder.' },
  { to: 'nav a[href="#activity"]', title: 'Everything can be undone', text: 'Each move is recorded before it happens. Open Activity & Undo to put any file back.', side: 'right' },
  { to: 'nav a[href="#rules"]', title: 'Sort your way', text: 'Upload your own rules as CSV, Excel or JSON, or download a sample to start from.', side: 'right' },
  { to: '#chat', title: 'Ask your files', text: 'The assistant runs on your device. Ask where something is, or switch to Change the plan to adjust suggestions in plain words.', side: 'left' },
  { to: '#bell', title: 'Progress and help', last: true, text: 'The bell shows scans and errors. The ? button replays this tour.' }
];
export function tour(force) {
  if (!force && localStorage.getItem('toured2')) return;
  if (document.querySelector('.tour-card')) return;
  const opener = document.activeElement;
  if (location.hash !== '#overview' && location.hash !== '') location.hash = '#overview';
  let i = 0;
  const block = el('div', { className: 'tour-block' }), spot = el('div', { className: 'tour-spot' });
  const title = el('h3', { id: 'tour-title' }), text = el('p', { id: 'tour-text' }), miss = el('p', { className: 'miss' }), dots = el('div', { className: 'dots' }, ...STEPS.map(() => el('i')));
  const mail = el('p', {}, 'Suggestions or bugs: ', el('a', { href: mailto('Suggestion'), textContent: CONTACT }));
  const back = el('button', { textContent: 'Back', onclick: () => go(i - 1) }), next = el('button', { className: 'primary', onclick: () => (i === STEPS.length - 1 ? end() : go(i + 1)) }), skip = el('button', { textContent: 'Skip', onclick: () => end() });
  const card = el('div', { className: 'tour-card', role: 'dialog', ariaModal: 'true', ariaLabelledby: 'tour-title', ariaDescribedby: 'tour-text' }, title, text, miss, mail, el('div', { className: 'tour-foot' }, dots, skip, back, next));
  const place = () => {
    const s = STEPS[i], t = s.to && document.querySelector(s.to), r = t && t.offsetParent !== null || t === document.body ? t.getBoundingClientRect() : null;
    const vw = innerWidth, vh = innerHeight, pad = 6, cw = card.offsetWidth, ch = card.offsetHeight;
    miss.hidden = !(s.miss && !r); mail.hidden = !s.last;
    if (!r) { spot.style.opacity = 0; card.style.left = `${(vw - cw) / 2}px`; card.style.top = `${Math.max(12, (vh - ch) / 2)}px`; return; }
    Object.assign(spot.style, { opacity: 1, left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
    // Prefer the side that fits: below, right, left, then above. Clamp to the screen.
    const room = { below: vh - r.bottom, above: r.top, right: vw - r.right, left: r.left };
    const order = s.side ? [s.side, 'below', 'above'] : ['below', 'above', 'right', 'left'];
    const pick = order.find(k => (k === 'below' || k === 'above' ? room[k] >= ch + 24 : room[k] >= cw + 24)) || 'below';
    let x, y;
    if (pick === 'below' || pick === 'above') { x = r.left + r.width / 2 - cw / 2; y = pick === 'below' ? r.bottom + 16 : r.top - ch - 16; }
    else { y = r.top + r.height / 2 - ch / 2; x = pick === 'right' ? r.right + 16 : r.left - cw - 16; }
    card.style.left = `${Math.min(Math.max(12, x), vw - cw - 12)}px`; card.style.top = `${Math.min(Math.max(12, y), vh - ch - 12)}px`;
  };
  const go = n => {
    i = Math.max(0, Math.min(STEPS.length - 1, n)); const s = STEPS[i], t = s.to && document.querySelector(s.to);
    title.textContent = s.title; text.textContent = s.text; back.hidden = i === 0; skip.hidden = i === STEPS.length - 1; next.textContent = i === STEPS.length - 1 ? 'Done' : i === 0 ? 'Start tour' : 'Next';
    dots.childNodes.forEach((d, k) => d.classList.toggle('on', k === i));
    if (t?.scrollIntoView) t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    requestAnimationFrame(place); next.focus({ preventScroll: true });
  };
  const key = e => {
    if (e.key === 'Escape') { e.preventDefault(); end(); }
    else if (e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowLeft') go(i - 1);
    else if (e.key === 'Tab') { const f = [...card.querySelectorAll('button:not([hidden]),a')]; const k = f.indexOf(document.activeElement); e.preventDefault(); f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
  };
  function end() { localStorage.setItem('toured2', '1'); removeEventListener('keydown', key, true); removeEventListener('resize', place); block.remove(); spot.remove(); card.remove(); opener?.focus?.(); }
  addEventListener('keydown', key, true); addEventListener('resize', place);
  document.body.append(block, spot, card); setTimeout(() => go(0), 60);
}
