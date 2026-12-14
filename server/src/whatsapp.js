// WhatsApp Cloud API (Meta). Docs: https://developers.facebook.com/docs/whatsapp/cloud-api

const graph = env => `https://graph.facebook.com/${env.WA_GRAPH_VERSION || 'v21.0'}/${env.WA_PHONE_ID}/messages`;

async function post(env, body) {
  const res = await fetch(graph(env), {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.WA_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', ...body }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`WhatsApp ${res.status}: ${data?.error?.message || 'send failed'}`);
  return data;
}

/** Free-form text. WhatsApp only delivers this within 24 hours of the person's last message to you. */
export const sendText = (env, to, body) => post(env, { to, type: 'text', text: { body, preview_url: false } });

/** An approved message template; the only way to start a conversation (e.g. the 7 am brief). */
export const sendTemplate = (env, to, name, params, lang) =>
  post(env, {
    to, type: 'template',
    template: { name, language: { code: lang || env.WA_TEMPLATE_LANG || 'en' },
      components: [{ type: 'body', parameters: params.map(text => ({ type: 'text', text: String(text).slice(0, 1000) })) }] },
  });

/**
 * Sends the scheduled brief or alert. With a template configured (WA_TEMPLATE) it works any time;
 * without one it falls back to plain text, which only arrives inside the 24-hour window.
 */
export async function sendScheduled(env, to, { name, full, oneLine }) {
  if (env.WA_TEMPLATE) return sendTemplate(env, to, env.WA_TEMPLATE, [name || 'there', oneLine]);
  return sendText(env, to, full);
}

/** Checks Meta's X-Hub-Signature-256 header against the raw request body. */
export async function verifySignature(secret, rawBody, header) {
  if (!secret) return true; // not configured: accept (development only)
  if (!header || !header.startsWith('sha256=')) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody));
  const hex = [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
  const given = header.slice(7);
  if (given.length !== hex.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

/** Pulls incoming text messages out of a webhook payload. */
export function incomingTexts(payload) {
  const out = [];
  for (const e of payload?.entry || [])
    for (const c of e.changes || [])
      for (const m of c.value?.messages || [])
        if (m.type === 'text' && m.from) out.push({ from: m.from, text: (m.text?.body || '').trim(), name: c.value?.contacts?.[0]?.profile?.name || '' });
  return out;
}
