export const MAX_HASH = 500 * 1024 * 1024;
export function workerHasher() {
  const w = new Worker(new URL('../workers/hash-worker.js', import.meta.url));
  const hash = file => new Promise((res, rej) => {
    w.onmessage = ({ data }) => data.error ? rej(new Error(data.error)) : res(data.hash);
    w.onerror = e => rej(new Error(e.message));
    w.postMessage(file);
  });
  return { hash, stop: () => w.terminate() };
}
// Only files sharing a size can be identical, so only those are read.
export async function findDuplicates(files, hash, { signal, onProgress = () => {} } = {}) {
  const sizes = Map.groupBy(files.filter(f => f.size > 0), f => f.size);
  const candidates = [...sizes.values()].filter(g => g.length > 1).flat();
  const hashes = new Map(), skipped = [];
  let done = 0;
  for (const f of candidates) {
    if (signal?.aborted) break;
    if (f.size > MAX_HASH) skipped.push(`${f.path}: over 500 MB, not compared`);
    else try {
      const h = await hash(f.file);
      hashes.set(h, [...(hashes.get(h) || []), f]);
    } catch (e) { skipped.push(`${f.path}: ${e.message}`); }
    onProgress(++done, candidates.length);
  }
  return { groups: [...hashes.values()].filter(g => g.length > 1), skipped };
}
