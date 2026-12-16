self.onmessage = async ({ data }) => {
  try {
    const d = await crypto.subtle.digest('SHA-256', await data.arrayBuffer());
    self.postMessage({ hash: [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('') });
  } catch (e) { self.postMessage({ error: e.message }); }
};
