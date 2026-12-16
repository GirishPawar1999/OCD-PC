import { picture, read, script as load } from '../intelligence/content.js';
const script = p => load('https://cdn.jsdelivr.net/npm/' + p);
import { el, size } from './components.js';
import { iconButton, record } from './kit.js';
import { describe, links } from '../intelligence/knowledge.js';
export function modal(title, ...kids) {
  const d = el('dialog', {}, iconButton('close', 'Close', () => d.close()), el('h3', { textContent: title }), ...kids);
  d.onclose = () => d.remove(); document.body.append(d); d.showModal(); return d;
}
export function preview(f, { files, dupes }, op) {
  record(`Previewed ${f.path}`); const k = describe(f), url = URL.createObjectURL(f.file);
  const media = el('div', { textContent: 'Loading preview…' }), extra = [];
  const fail = why => media.replaceChildren(el('p', { textContent: why }));
  const show = async () => {
    if (f.category === 'Images') { const b = await picture(f), src = b === f.file ? url : URL.createObjectURL(b); extra.push(src); return el('img', { src, alt: f.name, onerror: () => fail('This image is damaged or not supported here.') }); }
    if (f.category === 'Videos' || f.category === 'Audio') return el(f.category === 'Videos' ? 'video' : 'audio', { src: url, controls: true, onerror: () => fail('This browser cannot play this format.') });
    if (f.ext === 'pdf') return el('iframe', { src: url, title: f.name });
    if (f.ext === 'zip') { await script('jszip@3.10.1/dist/jszip.min.js'); return el('pre', { textContent: Object.keys((await window.JSZip.loadAsync(f.file)).files).slice(0, 200).join('\n') }); }
    return el('pre', { textContent: (f.text || await read(f))?.slice(0, 5000) || 'No preview for this type. Download a copy to open it.' });
  };
  show().then(n => media.replaceChildren(n)).catch(e => fail(`Preview could not be made: ${e.message}`));
  const save = el('a', { href: url, download: f.name, textContent: 'Download a copy' });
  const line = (a, b) => b ? el('p', {}, el('b', { textContent: `${a}: ` }), b) : null;
  const d = modal(f.path, media, save, line('Meaning', k.meaning), line('Context', `${k.kind}, ${size(f.size)}, changed ${new Date(f.modified).toLocaleDateString()}`), line('Key terms', k.terms), line('Dates', k.dates), line('Amounts', k.amounts),
    line('Plan', op ? `Move to ${op.folder}. ${op.reason}` : 'Stays where it is.'),
    line('Linked', links(files, dupes).filter(l => l.includes(f.path)).map(([a, b, t]) => `${t}: ${a === f.path ? b : a}`).join('; ')));
  d.addEventListener('close', () => [url, ...extra].forEach(u => URL.revokeObjectURL(u)));
}
