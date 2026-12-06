function uid() {
  let id = localStorage.getItem('hm_uid');
  if (!id) { id = crypto.randomUUID().replace(/-/g, ''); localStorage.setItem('hm_uid', id); }
  return id;
}
async function call(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', 'x-uid': uid(), ...(opts.headers || {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
export const api = {
  state: () => call('/api/state'),
  vote: (round, choice) => call('/api/vote', { method: 'POST', body: { round, choice } }),
  comments: () => call('/api/comments'),
  comment: (text, name) => call('/api/comment', { method: 'POST', body: { text, name } }),
  submit: (q, a, b) => call('/api/submit', { method: 'POST', body: { q, a, b } }),
};
