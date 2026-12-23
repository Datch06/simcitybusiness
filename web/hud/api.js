// The only place that talks to the server. The token is injected in the page by the server.
const meta = (name) => document.querySelector(`meta[name="${name}"]`)?.content ?? '';

export async function api(method, path, body) {
  const headers = {};
  if (method !== 'GET') headers[meta('app-token-header')] = meta('app-token');
  if (body) headers['content-type'] = 'application/json';
  let response;
  try {
    response = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw Object.assign(new Error('offline'), { code: 'offline' });
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.message ?? 'failed'), { code: data.error ?? 'internal' });
  return data;
}
