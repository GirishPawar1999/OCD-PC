// First match wins. Title Case folders, broad area first, year last. Empty folder = protect.
const r = (name, ext, words, folder) => ({ name, ext, words, folder, on: true });
const DOC = 'pdf doc docx txt rtf md odt', IMG = 'png jpg jpeg webp heic heif gif bmp tif tiff avif', VID = 'mp4 mov webm avi mkv m4v';
export const DEFAULTS = [
  r('Keep what you marked', '', 'keep,do not move,private', ''),
  r('Invoices and receipts', DOC + ' ' + IMG, 'invoice,receipt', 'Documents/Finance/Receipts/{year}'),
  r('Tax and banking', DOC + ' csv xlsx xls', 'tax,statement,payslip,bank', 'Documents/Finance/Tax and Banking/{year}'),
  r('Resumes and applications', DOC, 'resume,cv,cover letter', 'Documents/Career'),
  r('Contracts and certificates', DOC, 'contract,agreement,lease,certificate,policy', 'Documents/Legal and Certificates'),
  r('Study', DOC + ' pptx ppt ipynb', 'assignment,lecture,thesis,tutorial,exam', 'Documents/Study/{year}'),
  r('Reports', DOC + ' pptx', 'report,proposal', 'Documents/Work/Reports/{year}'),
  r('Screenshots', IMG, 'screenshot,screen shot', 'Pictures/Screenshots/{year}'),
  r('Screen recordings', VID, 'screen recording,screenrecording', 'Videos/Screen Recordings/{year}'),
  r('Photos', 'jpg jpeg heic heif tif tiff', '', 'Pictures/Photos/{year}'), r('Graphics', 'png webp gif svg bmp avif ico', '', 'Pictures/Graphics'),
  r('Videos', VID, '', 'Videos/{year}'), r('Audio', 'mp3 wav aac flac m4a ogg opus', '', 'Audio'),
  r('Spreadsheets and data', 'csv tsv xlsx xls ods', '', 'Documents/Data'), r('Presentations', 'pptx ppt odp', '', 'Documents/Presentations'),
  r('Other documents', DOC + ' epub', '', 'Documents/General/{year}'),
  r('Archives', 'zip rar 7z tar gz', '', 'Archives/{year}'), r('Installers', 'exe dmg iso msi pkg', '', 'Installers'),
  r('Code snippets', 'py js ts java c cpp go rs php sql ipynb', '', 'Code/Scripts')
];
// Stored rules are re-checked on every read, so a damaged or edited entry cannot break sorting.
const clean = list => list.filter(x => x && typeof x === 'object').map(x => ({ name: String(x.name ?? ''), ext: String(x.ext ?? ''), words: String(x.words ?? ''), folder: String(x.folder ?? ''), on: x.on !== false }));
export const getRules = () => { try { const v = JSON.parse(localStorage.getItem('rules4')); return Array.isArray(v) ? clean(v) : structuredClone(DEFAULTS); } catch { return structuredClone(DEFAULTS); } };
// A small, realistic starting point for the sample download.
export const SAMPLE = [
  { name: 'Keep what you marked', ext: '', words: 'keep,do not move,private', folder: '', on: true },
  { name: 'Invoices and receipts', ext: 'pdf png jpg', words: 'invoice,receipt', folder: 'Documents/Finance/Receipts/{year}', on: true },
  { name: 'Resumes', ext: 'pdf docx', words: 'resume,cv', folder: 'Documents/Career', on: true },
  { name: 'Screenshots', ext: 'png jpg', words: 'screenshot', folder: 'Pictures/Screenshots/{year}', on: true },
  { name: 'Photos', ext: 'jpg jpeg heic', words: '', folder: 'Pictures/Photos/{year}', on: true },
  { name: 'Installers', ext: 'exe dmg msi pkg iso', words: '', folder: 'Installers', on: true },
  { name: 'Old drafts (turned off)', ext: 'docx txt', words: 'draft', folder: 'Documents/Drafts', on: false }
];
export const saveRules = rules => localStorage.setItem('rules4', JSON.stringify(rules));
export function matches(rule, f) {
  if (rule.ext.trim() && !rule.ext.toLowerCase().split(/[ ,]+/).includes(f.ext)) return false;
  const words = rule.words.toLowerCase().split(',').map(w => w.trim()).filter(Boolean);
  const name = f.name.toLowerCase().replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}]+/gu, ' ');
  return words.length ? words.some(w => new RegExp(`(^| )${w.replace(/[^\p{L}\p{N} ]/gu, '')}s?( |\\d|$)`, 'u').test(name)) : !!rule.ext.trim();
}
