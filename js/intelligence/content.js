// Reads text from every file that has any, and records how each file was handled (f.read):
//  ok | empty | metadata (images, audio, video, archives: name and type only) | too-large | error
const CDN = 'https://cdn.jsdelivr.net/npm/';
const TEXT = /^(txt|md|csv|tsv|json|js|ts|html|htm|css|py|java|c|cpp|go|rs|php|sql|yaml|yml|xml|ipynb|log|ini|toml|rb|sh|swift|kt)$/;
const META = /^(Images|Videos|Audio|Archives)$/;
let pdfjs; const scripts = new Map();
export const script = src => scripts.get(src) || (scripts.set(src, new Promise((res, rej) => document.head.append(Object.assign(document.createElement('script'), { src, onload: res, onerror: () => { scripts.delete(src); rej(new Error('Reader could not be downloaded')); } })))), scripts.get(src));
const strip = h => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&amp;|&lt;|&gt;/g, ' ').replace(/\s+/g, ' ');
const cell = v => v == null ? '' : typeof v === 'object' ? (v.result ?? v.text ?? v.richText?.map(t => t.text).join('') ?? '') : v;
// Returns something the browser can draw: HEIC and TIFF are converted first.
export async function picture(f) {
  if (/^hei[cf]$/.test(f.ext)) return (await import(CDN + 'heic-to@1.1.14/dist/csp/heic-to.js')).heicTo({ blob: f.file, type: 'image/jpeg', quality: .85 });
  if (!/^tiff?$/.test(f.ext)) return f.file;
  await script(CDN + 'utif@3.1.0/UTIF.js');
  const buf = await f.file.arrayBuffer(), U = window.UTIF, [page] = U.decode(buf); U.decodeImage(buf, page);
  const c = Object.assign(document.createElement('canvas'), { width: page.width, height: page.height });
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(U.toRGBA8(page)), page.width, page.height), 0, 0);
  return new Promise(res => c.toBlob(res));
}
let ocr;
async function words(f) {
  await script(CDN + 'tesseract.js@5.1.1/dist/tesseract.min.js');
  ocr ||= window.Tesseract.createWorker('eng').catch(e => { ocr = null; throw e; });
  const { data } = await (await ocr).recognize(await picture(f));
  return data.confidence > 50 ? data.text : '';
}
export async function read(f) {
  if (f.ext === 'rtf') return (await f.file.slice(0, 40000).text()).replace(/\\[a-z]+-?\d* ?|[{}]/g, ' ').replace(/\s+/g, ' ');
  if (/^(html?|svg)$/.test(f.ext)) return strip(await f.file.slice(0, 40000).text());
  if (TEXT.test(f.ext)) return f.file.slice(0, 20000).text();
  if (f.size > 20e6) return null;
  if (f.category === 'Images') return f.ext === 'ico' || f.size < 200 ? '' : words(f);
  if (/^(odt|ods|odp|epub)$/.test(f.ext)) {
    await script(CDN + 'jszip@3.10.1/dist/jszip.min.js'); const zip = await window.JSZip.loadAsync(await f.file.arrayBuffer());
    let out = ''; for (const n of Object.keys(zip.files).filter(n => /(^content\.xml|\.x?html)$/.test(n))) { out += strip(await zip.files[n].async('string')); if (out.length > 5000) break; } return out;
  }
  if (f.ext === 'pdf') {
    pdfjs ||= await import(CDN + 'pdfjs-dist@4.10.38/build/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = CDN + 'pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
    const task = pdfjs.getDocument({ data: await f.file.arrayBuffer() }), doc = await task.promise;
    let out = '';
    for (let i = 1; i <= Math.min(doc.numPages, 10); i++) out += (await (await doc.getPage(i)).getTextContent()).items.map(x => x.str).join(' ') + ' ';
    await task.destroy(); return out;
  }
  if (f.ext === 'docx') { await script(CDN + 'mammoth@1.8.0/mammoth.browser.min.js'); return (await window.mammoth.extractRawText({ arrayBuffer: await f.file.arrayBuffer() })).value; }
  if (f.ext === 'xlsx') {
    await script(CDN + 'exceljs@4.4.0/dist/exceljs.min.js'); const book = new window.ExcelJS.Workbook(); await book.xlsx.load(await f.file.arrayBuffer());
    let out = ''; for (const sheet of book.worksheets.slice(0, 3)) { out += sheet.name + '\n'; let n = 0; sheet.eachRow(r => { if (n++ < 200) out += Array.from(r.values.slice(1), cell).join(' ') + '\n'; }); } return out;
  }
  if (f.ext === 'pptx') {
    await script(CDN + 'jszip@3.10.1/dist/jszip.min.js'); const zip = await window.JSZip.loadAsync(await f.file.arrayBuffer());
    const slides = Object.keys(zip.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/))).slice(0, 40);
    let out = ''; for (const n of slides) out += [...(await zip.files[n].async('string')).matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(m => m[1]).join(' ') + '\n'; return out;
  }
  if (f.category === 'Videos' || f.category === 'Audio' || f.category === 'Archives') return '';
  const head = await f.file.slice(0, 20000).text();
  return /[\0\ufffd]/.test(head.slice(0, 4000)) ? '' : head;
}
export async function extract(files, onProgress, signal) {
  const total = { read: 0, metadata: 0, empty: 0, large: 0, failed: 0 };
  for (const [i, f] of files.entries()) {
    if (signal?.aborted) break;
    if (f.text === undefined) {
      try {
        const t = await read(f);
        if (t === null) { f.text = ''; f.read = 'too-large'; } else { f.text = t.slice(0, 5000); f.read = f.text.trim() ? 'ok' : META.test(f.category) ? 'metadata' : 'empty'; }
      } catch { f.read = 'error'; }
    } else f.read ||= f.text.trim() ? 'ok' : META.test(f.category) ? 'metadata' : 'empty';
    onProgress(i + 1, files.length);
  }
  const s = coverage(files); return { ...total, ...s, failed: s.error };
}
// How many files were understood, and why the rest were not.
export function coverage(files) {
  const c = { total: files.length, ok: 0, metadata: 0, empty: 0, 'too-large': 0, error: 0, pending: 0 };
  for (const f of files) c[f.read && f.read in c ? f.read : 'pending']++;
  return c;
}
