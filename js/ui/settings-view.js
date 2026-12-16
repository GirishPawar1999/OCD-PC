import { el, pageHead, group, item, ago } from './components.js';
import { ask, record, clearActivity } from './kit.js';
import { CONTACT, VERSION, mailto } from '../config.js';
import * as cache from '../security/cache.js';
export function settingsView(v, ctx) {
  const { theme, setTheme, disconnect, scanning, hasFolder, forgetMemory, tour, render } = ctx;
  const stored = el('small', { textContent: 'Checking…' });
  cache.summary().then(s => stored.textContent = s.count ? `${s.count} folder${s.count === 1 ? '' : 's'} remembered, oldest saved ${ago(s.oldest)}.` : 'Nothing is remembered right now.');
  const retention = el('select', { ariaLabel: 'Remember file contents for', onchange: async e => { cache.setRetention(Number(e.target.value)); record(`Memory retention set to ${e.target.selectedOptions[0].text}`); if (!Number(e.target.value)) await cache.wipeAll(); render(); } },
    ...cache.OPTIONS.map(([m, t]) => el('option', { value: String(m), textContent: t, selected: m === cache.retention() })));
  const seg = el('div', { className: 'seg', role: 'group', ariaLabel: 'Theme' }, ...[['dark', 'Dark'], ['light', 'Light']].map(([k, t]) => el('button', { textContent: t, ariaPressed: String(theme() === k), onclick: e => { setTheme(k); e.target.parentNode.childNodes.forEach(b => b.ariaPressed = String(b === e.target)); } })));
  v.append(el('div', { className: 'page' }, pageHead('Settings'),
    group('Appearance', el('div', { className: 'card' }, item('Theme', 'Applies everywhere, including the knowledge graph on its next draw.', seg))),
    group('Privacy and memory', el('div', { className: 'card' },
      item('Remember file contents', 'Text read from your files is encrypted, masked for passwords and card numbers, and deleted automatically after this time. It is checked every 5 minutes.', retention),
      item('What is remembered', undefined, el('button', { className: 'danger', textContent: 'Forget everything now', onclick: async () => { if (await ask('Delete all remembered file contents, including what is held in memory right now? You can rebuild it by reading the files again.', { yes: 'Forget now', danger: true })) { await forgetMemory(); render(); } } })),
      item('Away from the screen', `After ${cache.IDLE_MINUTES} minutes without use, remembered contents are erased from memory and from storage. Rescan or use “Read contents again” in Insights to rebuild.`)),
      el('p', { className: 'muted', textContent: 'Files never leave this computer. The assistant model runs in your browser and is cached by the browser after the first download.' })),
    group('Folder', el('div', { className: 'card' }, item('Disconnect folder', 'Forgets the folder permission and clears its remembered contents. Your files are not touched.', el('button', { textContent: 'Disconnect', disabled: !hasFolder || scanning, onclick: disconnect })),
      item('Activity log', 'Clears the list of what you did. File changes and Undo stay.', el('button', { textContent: 'Clear activity log', onclick: async () => { if (await ask('Clear the activity log?', { yes: 'Clear log', danger: true })) { clearActivity(); render(); } } })))),
    group('Help and feedback', el('div', { className: 'card' },
      item('Take the tour', 'A short walk through the controls that matter.', el('button', { textContent: 'Start tour', onclick: () => tour(true) })),
      item('Support OCD-PC', 'Buy me a coffee', el('a', { href: 'https://buymeacoffee.com/girishpawam', target: '_blank', rel: 'noopener noreferrer', textContent: 'Open website' })),
      item('Suggest an update or report a bug', CONTACT, el('a', { href: mailto('Suggestion'), textContent: 'Email a suggestion' }), el('a', { href: mailto('Bug report'), textContent: 'Report a bug' }), el('button', { textContent: 'Copy address', onclick: async e => { try { await navigator.clipboard.writeText(CONTACT); e.target.textContent = 'Copied'; } catch { e.target.textContent = CONTACT; } } })),
      item('Version', `OCD-PC ${VERSION}`)))));
  // The stored summary sits under the "What is remembered" title.
  v.querySelectorAll('.item').forEach(i => { if (i.querySelector('b')?.textContent === 'What is remembered') i.firstChild.append(stored); });
}
