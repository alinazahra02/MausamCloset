// Outfit labels written by Claude. The app sends each look's clothes, colours and the day's weather;
// Claude replies with a short label and a one-line reason for each look.
import Anthropic from '@anthropic-ai/sdk';

const MODEL = 'claude-opus-5-5';
const MAX_LOOKS = 24;
const str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** Keeps only the fields the prompt needs, with size limits, so the request stays small and well-formed. */
export function cleanInput(body) {
  const looks = (Array.isArray(body?.looks) ? body.looks : []).slice(0, MAX_LOOKS).map(l => ({
    id: str(l?.id, 24),
    for: l?.for === 'men' ? 'men' : 'women',
    style: l?.style === 'western' ? 'western' : 'eastern',
    pieces: (Array.isArray(l?.pieces) ? l.pieces : []).slice(0, 6).map(p => str(p, 80)).filter(Boolean),
    layer: l?.layer ? str(l.layer, 60) : null,
    colours: (Array.isArray(l?.colours) ? l.colours : []).slice(0, 4).map(c => str(c, 20)).filter(Boolean),
  })).filter(l => l.id && l.pieces.length);
  const w = body?.weather || {};
  const feels = {};
  for (const k of ['morning', 'afternoon', 'evening', 'night']) if (Number.isFinite(+w.feels_like?.[k])) feels[k] = Math.round(+w.feels_like[k]);
  const weather = {
    city: str(w.city, 40) || 'Islamabad', area: str(w.area, 40), day: str(w.day, 20), feels_like: feels,
    rain_chance: Math.max(0, Math.min(100, Math.round(+w.rain_chance || 0))), conditions: str(w.conditions, 40), smog: !!w.smog,
  };
  return { looks, weather };
}

export function prompt({ looks, weather }) {
  return `You name outfits for "Mausam Closet", a weather-based outfit planner for Pakistan. Use the city in the weather data.
Give each outfit below a short, catchy label (2 to 5 words) that describes the clothes themselves (pieces, colours, fabric, Eastern or Western cut) and fits the weather. Use Pakistani clothing words where they fit (kurta, shalwar, dupatta, shawl, waistcoat, khussa, chappal, pakol). No emojis, no quotation marks, no names of real brands or people. Every label must be different.
Also give "why": one sentence of at most 14 words saying why it suits this weather.

Weather: ${JSON.stringify(weather)}
Outfits: ${JSON.stringify(looks)}

Give one entry for every outfit id.`;
}

const SCHEMA = {
  type: 'object',
  properties: {
    labels: {
      type: 'array',
      items: {
        type: 'object',
        properties: { id: { type: 'string' }, label: { type: 'string' }, why: { type: 'string' } },
        required: ['id', 'label', 'why'],
        additionalProperties: false,
      },
    },
  },
  required: ['labels'],
  additionalProperties: false,
};

/**
 * Asks Claude for the labels. `client` can be passed in for tests.
 * Returns {labels:[{id,label,why}]} or throws an Error with a `code` (no_key, refused, bad_reply, api).
 */
export async function labelLooks(env, input, client) {
  if (!client) {
    if (!env.ANTHROPIC_API_KEY) throw Object.assign(new Error('Claude is not set up on the server yet (ANTHROPIC_API_KEY).'), { code: 'no_key' });
    client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 60_000 });
  }
  let res;
  try {
    res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default', // if a safety check declines, the API retries on a suitable model
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{ role: 'user', content: prompt(input) }],
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw Object.assign(new Error('Claude is busy. Try again in a minute.'), { code: 'rate_limited' });
    if (e instanceof Anthropic.AuthenticationError) throw Object.assign(new Error('The server’s Claude API key was not accepted.'), { code: 'api' });
    if (e instanceof Anthropic.APIError) throw Object.assign(new Error('Claude could not be reached.'), { code: 'api' });
    throw e;
  }
  if (res.stop_reason === 'refusal') throw Object.assign(new Error('Claude declined to label these looks.'), { code: 'refused' });
  const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('');
  let data;
  try { data = JSON.parse(text); } catch (e) { throw Object.assign(new Error('Claude’s reply was not valid JSON.'), { code: 'bad_reply' }); }
  const ids = new Set(input.looks.map(l => l.id));
  const labels = (data.labels || []).filter(r => ids.has(r.id))
    .map(r => ({ id: r.id, label: str(r.label, 40).replace(/["“”]/g, ''), why: str(r.why, 120) }))
    .filter(r => r.label);
  if (!labels.length) throw Object.assign(new Error('Claude’s reply had no labels.'), { code: 'bad_reply' });
  return { labels, model: res.model };
}
