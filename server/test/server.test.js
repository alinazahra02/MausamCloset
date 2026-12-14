import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import worker, { normalizePhone, replyTo, runSchedule } from '../src/index.js';
import { brief, alerts, toDays, estimateCommute, AREAS } from '../src/logic.js';
import { verifySignature } from '../src/whatsapp.js';

// ---- fakes ----
function fakeKV() {
  const m = new Map();
  return {
    m,
    async get(k) { return m.has(k) ? m.get(k) : null; },
    async put(k, v) { m.set(k, v); },
    async delete(k) { m.delete(k); },
    async list({ prefix }) { return { keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }; },
  };
}
// A rainy, cold day: 6° mornings, 19° afternoons, rain 4–8 pm, smoggy air.
function forecast({ rainy = true, hot = false } = {}) {
  const time = [], t = [], f = [], pop = [], mm = [], code = [], wind = [];
  for (let d = 0; d < 3; d++) for (let h = 0; h < 24; h++) {
    time.push(`2026-12-0${d + 1}T${String(h).padStart(2, '0')}:00`);
    const base = hot ? 30 + (h > 10 && h < 18 ? 12 : 0) : 6 + (h >= 11 && h <= 16 ? 13 : h > 16 && h < 21 ? 7 : 0);
    t.push(base); f.push(base - 1);
    const wet = rainy && d === 0 && h >= 16 && h <= 20;
    pop.push(wet ? 80 : 5); mm.push(wet ? 9 : 0); code.push(wet ? 63 : 1); wind.push(10);
  }
  return {
    hourly: { time, temperature_2m: t, apparent_temperature: f, precipitation_probability: pop, precipitation: mm, weather_code: code, wind_speed_10m: wind },
    daily: { time: ['2026-12-01', '2026-12-02', '2026-12-03'], weather_code: [63, 1, 1], temperature_2m_max: [19, 19, 19], temperature_2m_min: [6, 6, 6],
      apparent_temperature_max: [18, 18, 18], apparent_temperature_min: [5, 5, 5], precipitation_probability_max: [80, 5, 5], precipitation_sum: [rainy ? 45 : 0, 0, 0],
      wind_speed_10m_max: [12, 12, 12], uv_index_max: [3, 3, 3] },
  };
}
let sent = [], env, weather = forecast();
beforeEach(() => {
  sent = []; weather = forecast();
  env = { SUBS: fakeKV(), WA_TOKEN: 't', WA_PHONE_ID: '123', WA_VERIFY_TOKEN: 'verify-me', WA_DISPLAY_NUMBER: '+1 555 000 1111' };
  globalThis.fetch = async (url, opts = {}) => {
    url = String(url);
    if (url.includes('graph.facebook.com')) { sent.push(JSON.parse(opts.body)); return new Response(JSON.stringify({ messages: [{ id: 'x' }] })); }
    if (url.includes('air-quality')) return new Response(JSON.stringify({ current: { us_aqi: 172 } }));
    if (url.includes('open-meteo')) return new Response(JSON.stringify(weather));
    if (url.includes('tomtom')) return new Response(JSON.stringify({ routes: [{ summary: { lengthInMeters: 14200, travelTimeInSeconds: 1680, noTrafficTravelTimeInSeconds: 1200, trafficDelayInSeconds: 480 } }] }));
    throw new Error('unexpected fetch ' + url);
  };
});

test('phone numbers are normalised to WhatsApp format', () => {
  assert.equal(normalizePhone('0300 1234567'), '923001234567');
  assert.equal(normalizePhone('+92 300-1234567'), '923001234567');
  assert.equal(normalizePhone('3001234567'), '923001234567');
  assert.equal(normalizePhone('12'), null);
});

test('brief: layering, muffler, umbrella only for the hours you are out', () => {
  const day = toDays(weather)[0];
  const b = brief(day, { out: ['morning', 'afternoon', 'evening'], aqi: 172 });
  assert.match(b.title, /Cold morning, pleasant afternoon, with rain about/);
  assert.ok(b.lines.some(l => /warm layer/.test(l)));
  assert.ok(b.lines.some(l => /Muffler/.test(l)));
  assert.ok(b.lines.some(l => /umbrella: rain likely in the afternoon and evening from about 4 pm/i.test(l)), b.lines.join(' | '));
  assert.ok(b.lines.some(l => /mask/.test(l)));
  const morningOnly = brief(day, { out: ['morning'] });
  assert.equal(morningOnly.umbrella, 'no');
});

test('alerts: heavy rain, smog and heat', () => {
  const kinds = alerts(toDays(weather), { aqi: 172, fromHour: 8 }).map(a => a.kind + ':' + a.level);
  assert.deepEqual(kinds, ['flood:warning', 'smog:warning']);
  weather = forecast({ rainy: false, hot: true });
  assert.ok(alerts(toDays(weather), { fromHour: 8 }).some(a => a.kind === 'heat' && a.level === 'severe'));
});

test('commute estimate is longer at rush hour and in rain', () => {
  const [g9, blue] = [AREAS.find(a => a.id === 'g9'), AREAS.find(a => a.id === 'blue')];
  const calm = estimateCommute(g9, blue, 11, 'car', false), rush = estimateCommute(g9, blue, 8, 'car', true);
  assert.ok(rush.minutes > calm.minutes);
});

test('sign-up, JOIN confirmation, chat commands and stop', async () => {
  const res = await worker.fetch(new Request('https://x/api/subscribe', { method: 'POST', body: JSON.stringify({ name: 'Alina', phone: '0300 1234567', area: 'g9', hour: 7 }) }), env);
  const body = await res.json();
  assert.equal(body.status, 'pending');
  assert.match(body.waLink, /^https:\/\/wa\.me\/15550001111\?text=JOIN%20\d{4}$/);

  assert.match(await replyTo(env, '923001234567', 'JOIN 0000', ''), /doesn’t match/);
  const welcome = await replyTo(env, '923001234567', 'JOIN ' + body.code, '');
  assert.match(welcome, /You’re in!/);
  assert.equal(JSON.parse(env.SUBS.m.get('sub:923001234567')).status, 'active');

  assert.match(await replyTo(env, '923001234567', 'area Bahria', ''), /Bahria Town/);
  assert.match(await replyTo(env, '923001234567', 'tomorrow', ''), /Tomorrow in Bahria Town/);
  assert.match(await replyTo(env, '923001234567', 'help', ''), /commands/);
  assert.match(await replyTo(env, '923001234567', 'stop', ''), /no more messages/);
});

test('webhook verification and signed chat message', async () => {
  const ok = await worker.fetch(new Request('https://x/webhook?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=42'), env);
  assert.equal(await ok.text(), '42');
  const bad = await worker.fetch(new Request('https://x/webhook?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=42'), env);
  assert.equal(bad.status, 403);

  env.WA_APP_SECRET = 'shh';
  const payload = JSON.stringify({ entry: [{ changes: [{ value: { contacts: [{ profile: { name: 'Ali' } }], messages: [{ from: '923331112222', type: 'text', text: { body: 'today' } }] } }] }] });
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('shh'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = [...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)))].map(b => b.toString(16).padStart(2, '0')).join('');
  assert.equal(await verifySignature('shh', payload, 'sha256=' + sig), true);
  assert.equal((await worker.fetch(new Request('https://x/webhook', { method: 'POST', body: payload, headers: { 'X-Hub-Signature-256': 'sha256=bad' } }), env)).status, 401);
  const r = await worker.fetch(new Request('https://x/webhook', { method: 'POST', body: payload, headers: { 'X-Hub-Signature-256': 'sha256=' + sig } }), env);
  assert.equal(r.status, 200);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, '923331112222');
  assert.match(sent[0].text.body, /Assalam o Alaikum Ali!/);
});

test('hourly schedule sends the 7 am brief once, uses the template, and sends alerts once', async () => {
  env.WA_TEMPLATE = 'daily_brief';
  env.SUBS.m.set('sub:923001234567', JSON.stringify({ phone: '923001234567', name: 'Alina', area: 'g9', hour: 9, out: ['morning', 'afternoon', 'evening'], urgent: true, status: 'active' }));
  env.SUBS.m.set('sub:923009999999', JSON.stringify({ phone: '923009999999', name: 'X', area: 'g9', hour: 9, status: 'pending' }));
  const nineAmPK = new Date('2026-12-01T04:00:00Z');
  const log = await runSchedule(env, nineAmPK);
  assert.deepEqual(log, { briefs: 1, alerts: 2, errors: 0 });
  assert.equal(sent[0].type, 'template');
  assert.equal(sent[0].template.name, 'daily_brief');
  assert.ok(!/\n/.test(sent[0].template.components[0].parameters[1].text), 'template text must be one line');
  const again = await runSchedule(env, nineAmPK);
  assert.deepEqual(again, { briefs: 0, alerts: 0, errors: 0 });
});

test('route uses live TomTom traffic when a key is set, otherwise an estimate', async () => {
  const est = await (await worker.fetch(new Request('https://x/api/route?from=g9&to=blue&mode=car&hour=8'), env)).json();
  assert.equal(est.source, 'estimate');
  env.TOMTOM_KEY = 'k';
  const live = await (await worker.fetch(new Request('https://x/api/route?from=g9&to=blue&mode=car'), env)).json();
  assert.deepEqual(live, { source: 'live', km: 14.2, minutes: 28, freeMinutes: 20, delayMinutes: 8 });
});

test('labels: Claude names each look; repeats are cached; bad ids are dropped', async () => {
  const calls = [];
  env.LABEL_CLIENT = { beta: { messages: { create: async req => {
    calls.push(req);
    return { model: 'claude-opus-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ labels: [
      { id: 'f-eastern-0', label: '"Maroon Khaddar Kurta Set"', why: 'Warm khaddar for a 6° morning.' },
      { id: 'nope', label: 'Ghost', why: '' }] }) }] };
  } } } };
  const body = { looks: [{ id: 'f-eastern-0', for: 'women', style: 'eastern', pieces: ['Khaddar kurta', 'Shalwar'], colours: ['maroon'] }],
    weather: { area: 'G-9', day: 'today', feels_like: { morning: 6, afternoon: 18 }, rain_chance: 80, conditions: 'Rain' } };
  const post = () => worker.fetch(new Request('https://x/api/labels', { method: 'POST', body: JSON.stringify(body) }), env);
  const r = await (await post()).json();
  assert.deepEqual(r.labels, [{ id: 'f-eastern-0', label: 'Maroon Khaddar Kurta Set', why: 'Warm khaddar for a 6° morning.' }]);
  assert.equal(calls[0].model, 'claude-opus-5-5');
  assert.equal(calls[0].output_config.format.type, 'json_schema');
  assert.match(calls[0].messages[0].content, /Khaddar kurta/);
  const again = await (await post()).json();
  assert.equal(again.cached, true); assert.equal(calls.length, 1);
  // No key on the server: a clear 503, not a crash.
  delete env.LABEL_CLIENT; body.looks[0].id = 'f-eastern-1';
  const nokey = await post();
  assert.equal(nokey.status, 503); assert.equal((await nokey.json()).code, 'no_key');
});

test('area command understands other cities', async () => {
  const r = await replyTo(env, '923001234567', 'area karachi');
  assert.match(r, /Clifton, Karachi/);
  assert.match(await replyTo(env, '923001234567', 'area gulberg'), /Gulberg, Lahore/);
  assert.match(await replyTo(env, '923001234567', 'area skardu'), /Skardu/);
  assert.match(await replyTo(env, '923001234567', 'area g-9'), /G-9/);
});

test('laundry: dry sunny day is good, rainy afternoon is not', async () => {
  const { drying, laundryLine } = await import('../src/logic.js');
  const mk = (over = {}) => ({ hours: Array.from({ length: 24 }, (_, h) => Object.assign({ h, t: 22, f: 22, pop: 0, mm: 0, code: 0, wind: 10, hum: 40 }, typeof over === 'function' ? over(h) : over)) });
  const good = drying(mk());
  assert.equal(good.st, 'great'); assert.ok(good.light <= 13);
  assert.match(laundryLine(good), /good drying day/);
  const wet = drying(mk(h => (h >= 11 ? { pop: 80, mm: 2, code: 63 } : {})));
  assert.equal(wet.st, 'no'); assert.match(laundryLine(wet), /not today, rain from about 11 am/);
  assert.equal(drying(mk({ hum: 92, code: 3, t: 12 })).st, 'slow');
});
