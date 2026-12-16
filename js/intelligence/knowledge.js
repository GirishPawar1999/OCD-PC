import { versions, similar } from './relationships.js';
const SIGNALS = [
  ['Invoice or receipt', 'Documents/Finance/Receipts/{year}', /\b(?:invoice|receipt|amount due|subtotal|total paid|gst|abn)s?\b/gi],
  ['Resume', 'Documents/Career', /\b(?:work experience|education|skills|references|curriculum vitae|employment)s?\b/gi],
  ['Contract', 'Documents/Legal and Certificates', /\b(?:agreement|hereby|parties|terms and conditions|signature|clause)s?\b/gi],
  ['Study', 'Documents/Study/{year}', /\b(?:assignment|lecture|university|semester|abstract|bibliography)s?\b/gi],
  ['Banking and tax', 'Documents/Finance/Tax and Banking/{year}', /\b(?:account number|statement period|opening balance|taxable|payslip|bsb)s?\b/gi],
  ['Medical', 'Documents/Health', /\b(?:patient|diagnosis|prescription|clinic|doctor|medicare)s?\b/gi],
  ['Travel', 'Documents/Travel', /\b(?:itinerary|boarding|flight|booking reference|passport|hotel)s?\b/gi],
  ['Insurance', 'Documents/Insurance', /\b(?:policy number|premium|insured|claim|cover period)s?\b/gi],
  ['Meeting notes', 'Documents/Work/Meetings', /\b(?:agenda|attendees|action items|minutes|meeting)s?\b/gi],
  ['Recipe', 'Documents/Recipes', /\b(?:ingredients|tablespoon|teaspoon|preheat|servings)s?\b/gi]];
export const analyse = f => /^(Development|Archives)$/.test(f.category) ? undefined : SIGNALS.map(([label, folder, re]) => ({ label, folder, words: [...new Set((f.text?.match(re) || []).map(w => w.toLowerCase()))] }))
  .filter(x => x.words.length > 1).sort((a, b) => b.words.length - a.words.length)[0];
export function links(files, dupes) {
  const out = [];
  const chain = (paths, type) => paths.slice(1).forEach(p => out.push([paths[0], p, type]));
  dupes?.groups.forEach(g => chain(g.map(f => f.path), 'identical'));
  versions(files).forEach(g => chain(g.map(f => f.path), 'version'));
  similar(files).forEach(s => out.push([s.a, s.b, 'similar text']));
  return out;
}
export function describe(f) {
  const t = f.text || '', find = re => [...new Set(t.match(re) || [])].slice(0, 3).join(', ');
  const count = {}; for (const w of t.toLowerCase().match(/[a-z]{5,}/g) || []) count[w] = (count[w] || 0) + 1;
  return { kind: analyse(f)?.label || f.category,
    meaning: f.idea?.meaning || t.trim().split(/\n|(?<=\.)\s/)[0].slice(0, 140) || `${f.category} file; its contents are not readable here.`,
    terms: Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 5).join(', '),
    dates: find(/\b\d{4}-\d\d-\d\d\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g), amounts: find(/[$€£]\s?\d[\d,.]*/g) };
}
