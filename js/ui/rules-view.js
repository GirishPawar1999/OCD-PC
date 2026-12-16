import { el, pageHead, group, item } from './components.js';
import { iconButton, record, ask, svg } from './kit.js';
import { parts } from '../organisation/executor.js';
import { getRules, saveRules, DEFAULTS, SAMPLE } from '../organisation/rules.js';
const COLS = ['name', 'ext', 'words', 'folder', 'on'], MAX_RULES = 500;
let source = 'Built-in rules', mode = 'replace', flash = null;
const EXCEL = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
const excel = () => window.ExcelJS ? Promise.resolve() : new Promise((res, rej) => document.head.append(Object.assign(document.createElement('script'), { src: EXCEL, onload: res, onerror: () => rej(new Error('The Excel reader could not be downloaded. Check your connection, or use CSV or JSON.')) })));
const csvRows = text => {
  const rows = [[]]; let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',' || c === '\n') { rows.at(-1).push(cell); cell = ''; if (c === '\n') rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  rows.at(-1).push(cell); return rows;
};
const fromRows = ([head = [], ...rows]) => rows.filter(r => r.some(v => String(v).trim())).map(r => Object.fromEntries(head.map((h, i) => [String(h).trim().toLowerCase(), r[i] ?? ''])));
const folderError = folder => { if (!folder.trim()) return ''; try { parts(folder.replace(/\{year\}/g, '2000')); return ''; } catch { return 'Folder names cannot contain \\ : * ? " < > | or empty parts'; } };
// Returns the rules found and a list of row problems; rows with problems are skipped, never half-applied.
export function parseRules(list) {
  const rules = [], problems = [];
  list.forEach((r, i) => {
    const n = i + 1; if (!r || typeof r !== 'object') return problems.push(`Row ${n} is not a rule`);
    const name = String(r.name ?? '').trim(), ext = String(r.ext ?? '').trim(), words = String(r.words ?? '').trim(), folder = String(r.folder ?? '').trim();
    if (!name) return problems.push(`Row ${n} needs a name`);
    if (!ext && !words) return problems.push(`Row ${n} (${name}) needs file types or keywords`);
    const bad = folderError(folder); if (bad) return problems.push(`Row ${n} (${name}): ${bad}`);
    rules.push({ name: name.slice(0, 80), ext: ext.slice(0, 200), words: words.slice(0, 400), folder: folder.slice(0, 300), on: !/^(false|0|no|off)$/i.test(String(r.on ?? 'true').trim()) });
  });
  return { rules, problems };
}
async function read(file) {
  if (file.size > 1e6) throw new Error('Rule files must be under 1 MB.');
  const type = file.name.split('.').pop().toLowerCase();
  let list;
  if (type === 'json') { const j = JSON.parse(await file.text()); list = Array.isArray(j) ? j : j?.rules; }
  else if (type === 'csv') list = fromRows(csvRows((await file.text()).replace(/^\uFEFF/, '')));
  else if (type === 'xlsx') {
    await excel(); const book = new window.ExcelJS.Workbook(); await book.xlsx.load(await file.arrayBuffer());
    const rows = []; book.worksheets[0]?.eachRow(r => rows.push(Array.from(r.values.slice(1), v => String(v?.result ?? v?.text ?? v ?? '')))); list = fromRows(rows);
  } else throw new Error('Use a .csv, .xlsx or .json file.');
  if (!Array.isArray(list) || !list.length) throw new Error('No rules found. The first row needs the headings: name, ext, words, folder, on.');
  if (list.length > MAX_RULES) throw new Error(`Too many rules (${list.length}). The limit is ${MAX_RULES}.`);
  return parseRules(list);
}
const guard = v => /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
async function download(type, rules, name) {
  const rows = [COLS, ...rules.map(r => COLS.map(k => String(r[k])))];
  let data;
  if (type === 'json') data = JSON.stringify(rules, null, 2);
  else if (type === 'csv') data = '\uFEFF' + rows.map(r => r.map(v => `"${guard(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  else { await excel(); const book = new window.ExcelJS.Workbook(), sheet = book.addWorksheet('Rules'); sheet.addRows(rows.map((r, i) => i ? r.map(guard) : r)); sheet.getRow(1).font = { bold: true }; sheet.columns.forEach((c, i) => c.width = [26, 22, 30, 40, 8][i]); data = await book.xlsx.writeBuffer(); }
  const url = URL.createObjectURL(new Blob([data])), a = el('a', { href: url, download: `${name}.${type}` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  record(`Downloaded ${name}.${type}`);
}
export function rulesView(v, { render }) {
  const rules = getRules(), msg = el('p', { className: 'note-line', role: 'status' });
  const say = (text, kind = '') => { msg.className = `note-line ${kind}`; msg.textContent = text; };
  if (flash) { say(...flash); flash = null; } else say(`In use: ${source}. The first matching rule wins, top to bottom.`);
  const save = what => { saveRules(rules); record(what); };
  const fail = e => { say(`Could not use that file. ${e.message}`, 'bad'); record(`Rules file rejected: ${e.message}`); };

  const take = async file => {
    if (!file) return;
    try {
      const { rules: found, problems } = await read(file);
      if (!found.length) throw new Error(problems.slice(0, 3).join('. ') || 'No usable rules');
      saveRules(mode === 'add' ? [...found, ...rules].slice(0, MAX_RULES) : found);
      source = `${file.name}${mode === 'add' ? ' (added to existing rules)' : ''}`; record(`Uploaded ${found.length} rules from ${file.name} (${mode})`);
      flash = [`${found.length} ${found.length === 1 ? 'rule' : 'rules'} ${mode === 'add' ? 'added' : 'loaded'} from ${file.name}.${problems.length ? ` ${problems.length} skipped: ${problems.slice(0, 3).join('; ')}${problems.length > 3 ? '…' : ''}` : ''}`, problems.length ? '' : 'ok']; render();
    } catch (e) { fail(e); }
  };
  const pick = el('input', { type: 'file', accept: '.csv,.xlsx,.json', hidden: true, ariaLabel: 'Choose a rules file', onchange: () => { const f = pick.files[0]; pick.value = ''; take(f); } });
  const drop = el('div', { className: 'dropzone', ondragover: e => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: e => { e.preventDefault(); drop.classList.remove('over'); take(e.dataTransfer.files[0]); } },
    el('b', { textContent: 'Upload your rules' }), el('p', { textContent: 'Drop a CSV, Excel or JSON file here. Columns: name, ext, words, folder, on.' }),
    el('div', { className: 'item-actions' }, el('button', { className: 'primary', onclick: () => pick.click() }, svg('up'), ' Choose file'),
      el('div', { className: 'seg', role: 'group', ariaLabel: 'When uploading' }, ...[['replace', 'Replace current'], ['add', 'Add to current']].map(([k, t]) => el('button', { textContent: t, ariaPressed: String(mode === k), onclick: e => { mode = k; e.target.parentNode.childNodes.forEach(b => b.ariaPressed = String(b === e.target)); } })))), pick);

  const dl = (label, name, list) => ['csv', 'xlsx', 'json'].map(t => el('button', { textContent: `${label} ${t.toUpperCase()}`, ariaLabel: `${label} as ${t.toUpperCase()}`, onclick: () => download(t, list, name).then(() => say(`Downloaded ${name}.${t}`, 'ok')).catch(fail) }));
  const field = (r, k, i) => { const bad = k === 'folder' && folderError(r[k]);
    return el('input', { value: r[k], placeholder: { name: 'Rule name', ext: 'any type', words: 'any name', folder: 'stays in place' }[k], ariaLabel: `${k} for rule ${i + 1}`, ariaInvalid: bad ? 'true' : 'false', title: bad || '', oninput: e => { e.target.ariaInvalid = String(!!(k === 'folder' && folderError(e.target.value))); },
      onchange: e => { if (k === 'folder' && folderError(e.target.value)) return say(folderError(e.target.value), 'bad'); r[k] = e.target.value.trim(); save(`Changed rule "${r.name}"`); say('Saved.', 'ok'); } }); };
  const remove = async i => { const r = rules[i]; if (await ask(`Delete the rule “${r.name || 'Untitled'}”? Files it matched will use the next matching rule.`, { yes: 'Delete rule', danger: true })) { rules.splice(i, 1); save(`Deleted rule "${r.name}"`); flash = [`Deleted “${r.name || 'Untitled'}”. ${rules.length} ${rules.length === 1 ? 'rule' : 'rules'} left.`, 'ok']; render(); } };
  const list = rules.length ? el('div', { className: 'card rules' }, el('div', { className: 'head' }, el('span'), ...['Name', 'File types', 'Keywords', 'Folder'].map(t => el('span', { textContent: t })), el('span')),
    ...rules.map((r, i) => el('div', { className: 'rule' }, el('input', { type: 'checkbox', checked: r.on, ariaLabel: `Turn ${r.name} on or off`, onchange: e => { r.on = e.target.checked; save(`${r.on ? 'Enabled' : 'Disabled'} rule "${r.name}"`); } }),
      ...['name', 'ext', 'words', 'folder'].map(k => field(r, k, i)), iconButton('trash', `Delete rule ${r.name}`, () => remove(i), { className: 'icon danger' }))))
    : el('div', { className: 'card' }, el('p', { className: 'muted', textContent: 'No rules. Files are sorted by their contents, or placed in “To Review”. Upload rules, add one, or restore the defaults.' }));

  v.append(el('div', { className: 'page' },
    pageHead('Sorting rules', 'Rules decide where files go. A folder name can use {year}. Leave the folder empty to protect matching files.',
      el('button', { onclick: () => { if (rules.length >= MAX_RULES) return say(`The limit is ${MAX_RULES} rules.`, 'bad'); rules.unshift({ name: 'New rule', ext: '', words: '', folder: '', on: true }); save('Added a rule'); render(); }, textContent: 'Add rule' })),
    msg, drop,
    group('Sample and export',
      el('div', { className: 'card' },
        item('Download sample rules', 'Seven example rules with every column filled in. Edit it, then upload it back.', ...dl('Sample', 'ocd-rules-sample', SAMPLE)),
        item('Export my current rules', `${rules.length} rule${rules.length === 1 ? '' : 's'} in use`, ...dl('Export', 'ocd-rules', rules)))),
    group(`Your rules (${rules.length})`, list),
    group('Reset', el('div', { className: 'card' },
      item('Restore default rules', 'Replaces everything above with the built-in set.', el('button', { textContent: 'Restore defaults', onclick: async () => { if (await ask('Replace all your rules with the defaults?', { yes: 'Restore defaults' })) { saveRules(structuredClone(DEFAULTS)); source = 'Built-in rules'; record('Restored default rules'); flash = ['Default rules restored.', 'ok']; render(); } } })),
      item('Delete all rules', 'Removes every rule. Nothing happens to your files.', el('button', { className: 'danger', textContent: 'Delete all', disabled: !rules.length, onclick: async () => { if (await ask(`Delete all ${rules.length} rules?`, { yes: 'Delete all rules', danger: true })) { saveRules([]); source = 'No rules'; record('Deleted all rules'); flash = ['All rules deleted.', 'ok']; render(); } } }))))));
}
