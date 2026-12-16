const group = (items, key) => [...Map.groupBy(items, key).entries()].filter(([k, g]) => k && g.length > 1).map(([, g]) => g);
export const versions = files => group(files, f => {
  const stem = f.name.toLowerCase().replace(/\.[^.]+$/, '').replace(/([ _-]*(final|copy|updated|draft|new|old|v\d+|\(\d+\)))+$/g, '');
  return `${stem}.${f.ext}`;
});
export function similar(files) {
  const docs = files.filter(f => f.text?.length > 80).slice(0, 400).map(f => ({ f, w: new Set(f.text.toLowerCase().match(/[a-z0-9]{4,}/g)) }));
  const out = [];
  docs.forEach((a, i) => docs.slice(i + 1).forEach(b => {
    const both = [...a.w].filter(x => b.w.has(x)).length, score = both / (a.w.size + b.w.size - both || 1);
    if (score >= .6) out.push({ a: a.f.path, b: b.f.path, score });
  }));
  return out;
}
export const projects = files => files.filter(f => /^(package\.json|requirements\.txt|pyproject\.toml|cargo\.toml|go\.mod|pom\.xml)$/i.test(f.name))
  .map(f => { const root = f.path.slice(0, -f.name.length); return { root: root || '(selected folder)', manifest: f.name, count: files.filter(x => x.path.startsWith(root)).length }; });
