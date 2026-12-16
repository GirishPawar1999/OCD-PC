const GROUPS = {
  Documents: 'pdf doc docx txt rtf md csv tsv xlsx xls pptx ppt odt ods odp epub', Images: 'png jpg jpeg webp gif svg heic heif bmp tif tiff avif ico',
  Videos: 'mp4 mov webm avi mkv m4v', Audio: 'mp3 wav aac flac m4a ogg opus',
  Development: 'js ts html css json py java c cpp go rs php sql yaml yml xml ipynb', Archives: 'zip rar 7z tar gz'
};
export const extension = n => n.lastIndexOf('.') > 0 ? n.slice(n.lastIndexOf('.') + 1).toLowerCase() : '';
export const category = n => Object.keys(GROUPS).find(g => GROUPS[g].split(' ').includes(extension(n))) || 'Other';
export const record = (file, path) => ({ name: file.name, path, ext: extension(file.name), mime: file.type,
  size: file.size, modified: file.lastModified, category: category(file.name), file });

export async function scan(root, { signal, gate, onProgress }) {
  const out = { files: [], folders: 0, errors: [], cancelled: false };
  async function walk(dir, prefix) {
    try {
      for await (const [name, h] of dir.entries()) {
        await gate();
        if (signal.aborted) return;
        const path = prefix + name;
        if (h.kind === 'directory') { out.folders++; await walk(h, path + '/'); continue; }
        try { out.files.push(record(await h.getFile(), path)); }
        catch (e) { out.errors.push(`${path}: ${e.message}`); }
        onProgress(out, path);
      }
    } catch (e) { out.errors.push(`${prefix || '/'}: ${e.message}`); }
  }
  await walk(root, '');
  out.cancelled = signal.aborted;
  return out;
}
// Fast first pass (names only) so the second pass can show a time estimate.
export async function count(dir, opts) {
  let n = 0;
  try {
    for await (const h of dir.values()) {
      await opts.gate(); if (opts.signal.aborted) break;
      if (h.kind === 'directory') n += await count(h, opts); else { n++; opts.onCount(); }
    }
  } catch { /* the scan pass reports unreadable folders */ }
  return n;
}
