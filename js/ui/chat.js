import { el } from './components.js';
import { blocked, canned, PROMPTS, HELLO } from '../ai/guard.js';
import { preview } from './preview.js';
import { iconButton, record, ask } from './kit.js';
import * as ai from '../ai/assistant.js';
import { currentOps, keep } from './workspace.js';
export function initChat(state) {
  const log = el('div', { id: 'log' }), q = el('textarea', { rows: 2, placeholder: 'Ask about your files', ariaLabel: 'Message' });
  const mode = el('select', { ariaLabel: 'Mode' }, el('option', { value: 'ask', textContent: 'Ask' }), el('option', { value: 'plan', textContent: 'Change the plan' }));
  const bubble = (role, text) => { const b = el('div', { className: `msg ${role}`, textContent: text }); log.append(b); log.scrollTop = log.scrollHeight; return b; };
  let working = false;
  const send = async () => {
    const text = q.value.trim(), { data, dupes, render } = state();
    if (!text || working) return;
    record(`Chat message: ${blocked(text) ? '(blocked)' : text.slice(0, 80)}`);
    const quick = blocked(text) || canned(text, data?.files, dupes);
    if (quick || !data) { q.value = ''; bubble('user', text); bubble('assistant', quick || 'Select a folder first, then ask me about it.'); return; }
    working = true; q.value = ''; bubble('user', text);
    const thought = el('pre'), out = el('div', { textContent: 'Pondering…' }), think = el('details', { open: true, hidden: true }, el('summary', { textContent: 'Thinking' }), thought);
    bubble('assistant', '').append(think, out);
    try {
      if (mode.value === 'plan') {
        if (!ai.ready()) throw new Error('The model is still loading');
        const ops = currentOps(), n = await ai.revise(ops, text); keep(ops); render(); out.textContent = `Changed ${n} suggestions. Review them before applying.`;
      } else {
        const hits = ai.retrieve(data.files, text);
        if (ai.ready()) await ai.answer(data.files, text, hits, (t, a) => { think.hidden = !t; thought.textContent = t; out.textContent = a || 'Pondering…'; if (a) think.open = false; log.scrollTop = log.scrollHeight; });
        else out.textContent = hits.length ? 'The model is not ready. These files match:' : 'The model is not ready and no file matches.';
        if (hits.length) out.after(el('div', { className: 'sources' }, el('b', { textContent: 'Sources' }), ...hits.slice(0, 6).map(f => el('button', { textContent: f.path, onclick: () => preview(f, { files: data.files, dupes: state().dupes }) }))));
      }
    } catch (e) { out.textContent = `Could not answer: ${e.message}`; }
    working = false;
  };
  const clear = async () => {
    if (!await ask('Clear this chat? The messages cannot be brought back.', { yes: 'Clear chat', danger: true })) return;
    if (working) ai.stop();
    log.replaceChildren(); q.value = ''; bubble('assistant', HELLO); record('Chat cleared');
  };
  q.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
  bubble('assistant', HELLO);
  const prompts = el('div', { className: 'prompts' }, ...PROMPTS.map(p => el('button', { textContent: p, onclick: () => { q.value = p; send(); } })));
  document.querySelector('#chat').append(el('div', { className: 'chat-head' }, el('b', { textContent: 'Assistant' }), iconButton('trash', 'Clear chat', clear)), el('div', { className: 'muted' }, el('select', { id: 'name', ariaLabel: 'Model', onchange: e => { ai.choose(e.target.value); record(`Switched model to ${ai.MODELS[ai.chosen()]}`); window.dispatchEvent(new Event('model')); } }, ...Object.entries(ai.MODELS).map(([value, textContent]) => el('option', { value, textContent, selected: value === ai.chosen() }))), ' running locally in your browser. ', el('span', { id: 'model', textContent: 'Loading' })), log, prompts, mode, el('div', { className: 'compose' }, q, iconButton('send', 'Send', send, { className: 'icon primary' }), iconButton('stop', 'Stop', ai.stop)));
}
