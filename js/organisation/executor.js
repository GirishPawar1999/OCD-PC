const LIMIT = 500 * 1024 * 1024;
export function parts(path) {
  const p = path.split('/');
  if (p.some(s => !s || s === '.' || s === '..' || /[\\:*?"<>|\x00-\x1f]/.test(s))) throw new Error(`Unsafe path: ${path}`);
  return p;
}
const dirAt = async (root, list, create) => { for (const d of list) root = await root.getDirectoryHandle(d, { create }); return root; };
const sha = async f => new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer())).join();
async function taken(dir, name) {
  try { await dir.getFileHandle(name); return true; }
  catch (e) { if (e.name === 'NotFoundError') return false; if (e.name === 'TypeMismatchError') return true; throw e; }
}
// Copy, verify by hash, then remove the original. Never overwrites.
export async function move(root, from, folder, wanted, expect) {
  const src = parts(from), name = src.pop(), dest = folder ? parts(folder) : [];
  const srcDir = await dirAt(root, src, false);
  const file = await (await srcDir.getFileHandle(name)).getFile();
  if (file.size !== expect.size || file.lastModified !== expect.modified) throw new Error('File changed since it was scanned');
  if (file.size > LIMIT) throw new Error('Over 500 MB, too large to verify');
  const dir = await dirAt(root, dest, true);
  parts(wanted);
  const dot = wanted.lastIndexOf('.'), stem = dot > 0 ? wanted.slice(0, dot) : wanted, ext = dot > 0 ? wanted.slice(dot) : '';
  let target = wanted;
  for (let i = 2; await taken(dir, target); i++) target = `${stem} (${i})${ext}`;
  const out = await dir.getFileHandle(target, { create: true });
  try {
    await file.stream().pipeTo(await out.createWritable());
    if (await sha(await out.getFile()) !== await sha(file)) throw new Error('Copy did not verify');
  } catch (e) { await dir.removeEntry(target); throw e; }
  await srcDir.removeEntry(name);
  const done = await out.getFile();
  return { to: folder ? `${folder}/${target}` : target, size: done.size, modified: done.lastModified };
}
