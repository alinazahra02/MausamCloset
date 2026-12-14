// Mausam Closet alerts server (Cloudflare Worker).
//   POST /api/subscribe     sign up for WhatsApp briefs (confirmed by sending "JOIN <code>" on WhatsApp)
//   POST /api/unsubscribe   stop messages
//   GET  /api/route         journey time with live traffic (TomTom) or an estimate
//   POST /api/labels        outfit labels written by Claude from each look's clothes and the weather
//   GET  /api/owm           OpenWeatherMap forecast for lat/lon, in the app's format (needs OWM_API_KEY)
//   GET  /api/health        configuration check
//   GET/POST /webhook       WhatsApp webhook: verification + chat bot
//   scheduled()             hourly: morning briefs at each person's chosen hour, urgent alerts every 3 hours
import { AREAS, areaById, pkNow, toDays, brief, alerts, briefMessage, alertMessage, forecastURL, aqiURL } from './logic.js';
import { sendText, sendScheduled, verifySignature, incomingTexts } from './whatsapp.js';
import { commute } from './traffic.js';
import { cleanInput, labelLooks } from './labels.js';
import { owmFetch } from './owm.js';

const PARTS = ['morning', 'afternoon', 'evening', 'night'];

function cors(env) {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}
const json = (env, data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...cors(env) } });

/** 03xx… or +92 3xx… → 923xx… (WhatsApp wants digits with country code). */
export function normalizePhone(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0') && d.length === 11) d = '92' + d.slice(1);
  if (d.length === 10 && d.startsWith('3')) d = '92' + d;
  return /^\d{10,15}$/.test(d) ? d : null;
}

async function weatherFor(area, cache) {
  if (cache?.has(area.id)) return cache.get(area.id);
  const p = (async () => {
    try {
      const w = await (await fetch(forecastURL(area.lat, area.lon))).json();
      if (!w?.daily?.time) throw new Error('Open-Meteo reply was incomplete');
      let aqi = 0;
      try { aqi = (await (await fetch(aqiURL(area.lat, area.lon))).json()).current?.us_aqi || 0; } catch (e) {}
      return { days: toDays(w), aqi, provider: 'Open-Meteo' };
    } catch (err) {
      // second source: OpenWeatherMap, when the server has a key
      if (!weatherFor.env?.OWM_API_KEY) throw err;
      const m = await owmFetch(area.lat, area.lon, weatherFor.env.OWM_API_KEY);
      return { days: m.days, aqi: m.aqi?.us || 0, provider: 'OpenWeatherMap' };
    }
  })();
  cache?.set(area.id, p);
  return p;
}

function matchArea(text) {
  const norm = x => String(x).toLowerCase().replace(/[^a-z0-9]/g, ''), t = norm(text);
  if (!t) return null;
  const base = a => norm(a.n.split(/[,(]/)[0]), city = a => norm(a.n.split(',')[1] || '');
  return AREAS.find(a => norm(a.id) === t) || AREAS.find(a => base(a) === t) || AREAS.find(a => city(a) === t)
    || AREAS.find(a => base(a).startsWith(t) || t.startsWith(base(a))) || AREAS.find(a => norm(a.n).includes(t)) || null;
}

const HELP = '*Mausam Closet commands*\n• *today*: what to wear today\n• *tomorrow*: plan for tomorrow\n• *umbrella*: do I need one?\n• *area G-9* (or Gulberg, Clifton, Peshawar, Skardu…): change your area or city\n• *stop*: no more messages';

/** Builds the reply to a chat message. Exported for tests. */
export async function replyTo(env, from, text, profileName) {
  const key = 'sub:' + from;
  let sub = JSON.parse((await env.SUBS.get(key)) || 'null');
  const cmd = text.toLowerCase().trim();
  const now = pkNow();

  const join = cmd.match(/^join\s+(\d{4})$/);
  if (join) {
    if (!sub || sub.code !== join[1]) return 'That code doesn’t match. Sign up again in the Mausam Closet app to get a new code.';
    sub.status = 'active'; await env.SUBS.put(key, JSON.stringify(sub));
    const area = areaById(sub.area), wx = await weatherFor(area);
    const evening = now.hour >= 18, day = wx.days[evening ? 1 : 0];
    const b = brief(day, { out: sub.out, aqi: wx.aqi, fromHour: evening ? 0 : now.hour });
    return `You’re in! You’ll get your outfit brief every day at ${sub.hour}:00 and urgent weather alerts for ${area.n}.\n\n` +
      briefMessage(sub.name, area, b, { tomorrow: evening });
  }
  if (cmd === 'stop' || cmd === 'unsubscribe') {
    if (sub) { sub.status = 'stopped'; await env.SUBS.put(key, JSON.stringify(sub)); }
    return 'Done, no more messages. Send *join* from the app any time to start again.';
  }
  if (cmd === 'help' || cmd === 'hi' || cmd === 'hello' || cmd === 'salam' || cmd === 'assalam o alaikum') return HELP;

  if (cmd.startsWith('area')) {
    const a = matchArea(cmd.slice(4));
    if (!a) return 'I don’t know that area yet. Try: G-9, F-6, Saddar, Gulberg Lahore, Clifton Karachi, Hayatabad, Quetta, Murree, Skardu, or any city name.';
    if (sub) { sub.area = a.id; await env.SUBS.put(key, JSON.stringify(sub)); }
    return `Area set to ${a.n}.` + (sub ? '' : ' (Sign up in the app to get daily briefs.)');
  }

  const area = areaById(sub?.area || 'g9');
  const name = sub?.name || profileName;
  if (cmd === 'today' || cmd === 'tomorrow' || cmd === 'weather' || cmd === 'outfit') {
    const wx = await weatherFor(area), tomorrow = cmd === 'tomorrow';
    const b = brief(wx.days[tomorrow ? 1 : 0], { out: sub?.out, aqi: tomorrow ? 0 : wx.aqi, fromHour: tomorrow ? 0 : now.hour });
    const al = tomorrow ? [] : alerts(wx.days, { aqi: wx.aqi, fromHour: now.hour });
    return briefMessage(name, area, b, { tomorrow }) + (al.length ? '\n\n' + al.map(a => alertMessage(area, a)).join('\n\n') : '');
  }
  if (cmd === 'umbrella' || cmd === 'rain') {
    const wx = await weatherFor(area), tomorrow = now.hour >= 20;
    const b = brief(wx.days[tomorrow ? 1 : 0], { out: sub?.out, fromHour: tomorrow ? 0 : now.hour });
    const line = b.lines.find(l => /umbrella/i.test(l));
    return `${tomorrow ? 'Tomorrow' : 'Today'} in ${area.n}: ` + (line || 'No umbrella needed while you’re out.');
  }
  return 'Sorry, I didn’t get that.\n\n' + HELP;
}

async function handleSubscribe(req, env) {
  const ip = req.headers.get('CF-Connecting-IP') || 'local';
  const rl = 'rl:' + ip, n = +((await env.SUBS.get(rl)) || 0);
  if (n >= 10) return json(env, { error: 'Too many sign-ups from this network. Try again in an hour.' }, 429);
  await env.SUBS.put(rl, String(n + 1), { expirationTtl: 3600 });

  let body; try { body = await req.json(); } catch (e) { return json(env, { error: 'Send JSON.' }, 400); }
  const phone = normalizePhone(body.phone);
  if (!phone) return json(env, { error: 'Enter a WhatsApp number like 0300 1234567.' }, 400);
  const area = areaById(body.area);
  const hour = Math.min(10, Math.max(5, parseInt(body.hour, 10) || 7));
  const out = Array.isArray(body.out) ? body.out.filter(p => PARTS.includes(p)) : ['morning', 'afternoon', 'evening'];
  const code = String(Math.floor(1000 + Math.random() * 9000));
  const sub = { phone, name: String(body.name || '').slice(0, 30), area: area.id, hour, out, urgent: body.urgent !== false, status: 'pending', code, created: Date.now() };
  await env.SUBS.put('sub:' + phone, JSON.stringify(sub));
  const number = (env.WA_DISPLAY_NUMBER || '').replace(/\D/g, '');
  return json(env, {
    status: 'pending', code,
    waLink: number ? `https://wa.me/${number}?text=${encodeURIComponent('JOIN ' + code)}` : null,
    message: `Almost done: send "JOIN ${code}" to the Mausam Closet WhatsApp number to confirm.`,
  });
}

async function handleLabels(req, env) {
  let body; try { body = await req.json(); } catch (e) { return json(env, { error: 'Send JSON.' }, 400); }
  const input = cleanInput(body);
  if (!input.looks.length) return json(env, { error: 'No looks to label.' }, 400);
  // Same looks and weather → same labels, so repeat requests don't cost another call.
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(input)));
  const ck = 'lbl:' + [...new Uint8Array(digest)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
  const hit = await env.SUBS.get(ck);
  if (hit) return json(env, { ...JSON.parse(hit), cached: true });
  const ip = req.headers.get('CF-Connecting-IP') || 'local';
  const rl = 'rll:' + ip, n = +((await env.SUBS.get(rl)) || 0);
  if (n >= 20) return json(env, { error: 'Too many label requests from this network. Try again in an hour.', code: 'rate_limited' }, 429);
  await env.SUBS.put(rl, String(n + 1), { expirationTtl: 3600 });
  try {
    const out = await labelLooks(env, input, env.LABEL_CLIENT); // LABEL_CLIENT: test hook only
    await env.SUBS.put(ck, JSON.stringify(out), { expirationTtl: 6 * 3600 });
    return json(env, out);
  } catch (e) {
    const status = e.code === 'no_key' ? 503 : e.code === 'rate_limited' ? 429 : 502;
    return json(env, { error: e.code ? e.message : 'Claude could not be reached.', code: e.code || 'api' }, status);
  }
}

async function handleOwm(req, url, env) {
  if (!env.OWM_API_KEY) return json(env, { error: 'OpenWeatherMap is not set up on the server (OWM_API_KEY).', code: 'no_key' }, 503);
  const lat = +url.searchParams.get('lat'), lon = +url.searchParams.get('lon');
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return json(env, { error: 'lat and lon are required.' }, 400);
  const ck = `owm:${lat.toFixed(2)},${lon.toFixed(2)}`; // about 1 km: nearby requests share one reply
  const hit = await env.SUBS.get(ck);
  if (hit) return new Response(hit, { headers: { 'Content-Type': 'application/json', ...cors(env) } });
  const ip = req.headers.get('CF-Connecting-IP') || 'local', rl = 'rlo:' + ip, n = +((await env.SUBS.get(rl)) || 0);
  if (n >= 120) return json(env, { error: 'Too many weather requests from this network. Try again in an hour.', code: 'rate_limited' }, 429);
  await env.SUBS.put(rl, String(n + 1), { expirationTtl: 3600 });
  try {
    const body = JSON.stringify(await owmFetch(lat.toFixed(4), lon.toFixed(4), env.OWM_API_KEY));
    await env.SUBS.put(ck, body, { expirationTtl: 600 });
    return new Response(body, { headers: { 'Content-Type': 'application/json', ...cors(env) } });
  } catch (e) {
    return json(env, { error: e.status === 401 ? 'The server’s OpenWeatherMap key was not accepted (new keys can take up to 2 hours to start working).' : 'OpenWeatherMap could not be reached.', code: e.status === 401 ? 'bad_key' : 'api' }, 502);
  }
}

async function handleRoute(url, env) {
  const pick = v => { const a = AREAS.find(x => x.id === v); if (a) return a; const [lat, lon] = String(v || '').split(',').map(Number); return isFinite(lat) && isFinite(lon) ? { lat, lon } : null; };
  const from = pick(url.searchParams.get('from')), to = pick(url.searchParams.get('to'));
  if (!from || !to) return json(env, { error: 'from and to must be area ids or "lat,lon".' }, 400);
  const mode = url.searchParams.get('mode') || 'car';
  const hour = +(url.searchParams.get('hour') ?? pkNow().hour);
  const departAt = url.searchParams.get('departAt') || 'now';
  return json(env, await commute(env, from, to, { mode, hour, departAt, wet: url.searchParams.get('wet') === '1' }));
}

export async function runSchedule(env, date = new Date()) {
  const now = pkNow(date), cache = new Map(), log = { briefs: 0, alerts: 0, errors: 0 };
  let cursor;
  do {
    const page = await env.SUBS.list({ prefix: 'sub:', cursor });
    for (const k of page.keys) {
      const sub = JSON.parse((await env.SUBS.get(k.name)) || 'null');
      if (!sub || sub.status !== 'active') continue;
      const area = areaById(sub.area);
      try {
        if (sub.hour === now.hour && sub.lastBrief !== now.date) {
          const wx = await weatherFor(area, cache);
          const b = brief(wx.days[0], { out: sub.out, aqi: wx.aqi, fromHour: now.hour });
          await sendScheduled(env, sub.phone, { name: sub.name, full: briefMessage(sub.name, area, b), oneLine: briefMessage(sub.name, area, b, { oneLine: true }) });
          sub.lastBrief = now.date; await env.SUBS.put(k.name, JSON.stringify(sub)); log.briefs++;
        }
        if (sub.urgent && now.hour % 3 === 0 && now.hour >= 6 && now.hour <= 21) {
          const wx = await weatherFor(area, cache);
          for (const a of alerts(wx.days, { aqi: wx.aqi, fromHour: now.hour })) {
            const dk = `sent:${sub.phone}:${now.date}:${a.kind}`;
            if (await env.SUBS.get(dk)) continue;
            const text = alertMessage(area, a);
            await sendScheduled(env, sub.phone, { name: sub.name, full: text, oneLine: text.replace(/\*/g, '').replace(/\n/g, ' ') });
            await env.SUBS.put(dk, '1', { expirationTtl: 172800 }); log.alerts++;
          }
        }
      } catch (e) { log.errors++; console.log('send failed', sub.phone.slice(-4), e.message); }
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  return log;
}

export default {
  async fetch(req, env) {
    weatherFor.env = env;
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(env) });

    if (url.pathname === '/api/health') {
      return json(env, { ok: true, whatsapp: !!(env.WA_TOKEN && env.WA_PHONE_ID), template: env.WA_TEMPLATE || null,
        liveTraffic: !!env.TOMTOM_KEY, claudeLabels: !!env.ANTHROPIC_API_KEY, openWeatherMap: !!env.OWM_API_KEY, number: env.WA_DISPLAY_NUMBER || null, areas: AREAS.map(a => a.id) });
    }
    if (url.pathname === '/api/subscribe' && req.method === 'POST') return handleSubscribe(req, env);
    if (url.pathname === '/api/unsubscribe' && req.method === 'POST') {
      const { phone } = await req.json().catch(() => ({}));
      const p = normalizePhone(phone);
      if (p) await env.SUBS.delete('sub:' + p);
      return json(env, { ok: true });
    }
    if (url.pathname === '/api/owm') return handleOwm(req, url, env);
    if (url.pathname === '/api/route') return handleRoute(url, env);
    if (url.pathname === '/api/labels' && req.method === 'POST') return handleLabels(req, env);

    if (url.pathname === '/webhook' && req.method === 'GET') {
      const ok = url.searchParams.get('hub.mode') === 'subscribe' && url.searchParams.get('hub.verify_token') === env.WA_VERIFY_TOKEN;
      return ok ? new Response(url.searchParams.get('hub.challenge')) : new Response('Forbidden', { status: 403 });
    }
    if (url.pathname === '/webhook' && req.method === 'POST') {
      const raw = await req.text();
      if (!(await verifySignature(env.WA_APP_SECRET, raw, req.headers.get('X-Hub-Signature-256')))) return new Response('Bad signature', { status: 401 });
      let payload; try { payload = JSON.parse(raw); } catch (e) { return new Response('ok'); }
      for (const m of incomingTexts(payload)) {
        try { await sendText(env, m.from, await replyTo(env, m.from, m.text, m.name)); }
        catch (e) { console.log('reply failed', e.message); }
      }
      return new Response('ok'); // always 200 so Meta doesn't retry
    }
    return json(env, { error: 'Not found' }, 404);
  },
  async scheduled(event, env, ctx) {
    weatherFor.env = env;
    ctx.waitUntil(runSchedule(env).then(l => console.log('schedule', JSON.stringify(l))));
  },
};
