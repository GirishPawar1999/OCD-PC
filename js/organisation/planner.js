import { matches } from './rules.js';
import { analyse } from '../intelligence/knowledge.js';
const PROJECT = /^(package\.json|requirements\.txt|pyproject\.toml|cargo\.toml|go\.mod|pom\.xml)$/i;
const TYPE_ONLY = /^(Photos|Graphics|Videos|Audio|Spreadsheets and data|Presentations|Other documents|Archives|Installers|Code snippets)$/;
// Only default names count as unnamed. Any folder you named is left alone.
const UNNAMED = /^(new folder|untitled folder)( ?\(?\d+\)?)?$/i;
export const inNamed = p => p.split('/').slice(0, -1).some(d => !UNNAMED.test(d));
export const inCode = (p, files) => files.some(f => PROJECT.test(f.name) && p.startsWith(f.path.slice(0, -f.name.length)));
const dirOf = p => p.slice(0, Math.max(0, p.lastIndexOf('/')));
// Weighs file name, contents, model idea, file type and where the file already is.
export function plan(files, rules) {
  const ops = [], stays = [];
  const roots = files.filter(f => PROJECT.test(f.name)).map(f => f.path.slice(0, -f.name.length));
  const dirs = [...new Set(files.map(f => dirOf(f.path)).filter(Boolean))];
  for (const f of files) {
    const stay = why => stays.push({ source: f.path, why });
    if (/(^|\/)\./.test(f.path)) { stay('Hidden file'); continue; }
    if (roots.some(r => f.path.startsWith(r))) { stay('Part of a code project'); continue; }
    if (inNamed(f.path)) { stay('Inside a folder you named'); continue; }
    const rule = rules.find(r => r.on && matches(r, f)), a = analyse(f), named = rule && !TYPE_ONLY.test(rule.name);
    if (rule && !rule.folder.trim()) { stay('Protected by your rule'); continue; }
    let [folder, score, reason] = named ? [rule.folder, a?.folder === rule.folder ? 97 : 88, `Name matches "${rule.name}"${a?.folder === rule.folder ? ' and contents agree' : ''}`]
      : a ? [a.folder, a.words.length > 2 ? 90 : 72, `Contents mention ${a.words.join(', ')}`]
      : f.idea?.folder ? [f.idea.folder, 65, `Model: ${f.idea.meaning}`]
      : rule ? [rule.folder, 78, `Sorted by file type (${rule.name})`] : ['To Review', 40, 'Nothing identifies this file'];
    folder = folder.replace('{year}', new Date(f.modified).getFullYear());
    folder = dirs.find(d => d.toLowerCase() === folder.toLowerCase()) || folder;
    const cur = dirOf(f.path), base = folder.replace(/\/\d{4}$/, '').toLowerCase();
    if (`${cur}/`.toLowerCase().startsWith(`${base}/`)) { stay('Already in the right place'); continue; }
    ops.push({ source: f.path, folder, reason, score, size: f.size, modified: f.modified, approved: score >= 75 });
  }
  return Object.assign(ops, { stays });
}
