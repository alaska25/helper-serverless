import { decrypt } from './crypto.js';

const base = () => `https://graph.facebook.com/${process.env.FB_GRAPH_VERSION || 'v24.0'}`;

async function parse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) throw new Error(`Facebook: ${data.error?.message || `HTTP ${res.status}`}`);
  return data;
}

// Confirms the Page ID + Page access token work; returns the Page name.
export async function verifyPage(pageId, token) {
  const url = `${base()}/${encodeURIComponent(pageId)}?fields=name&access_token=${encodeURIComponent(token)}`;
  const data = await parse(await fetch(url, { signal: AbortSignal.timeout(10000) }));
  return data.name;
}

// Publishes a text post to the Page feed. Needs pages_manage_posts on the token.
export async function postToPage(connection, message) {
  const body = new URLSearchParams({ message, access_token: decrypt(connection.tokenEnc) });
  const res = await fetch(`${base()}/${encodeURIComponent(connection.pageId)}/feed`, {
    method: 'POST',
    body,
    signal: AbortSignal.timeout(15000),
  });
  const data = await parse(res);
  return data.id;
}
