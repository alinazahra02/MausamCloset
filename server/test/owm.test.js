import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { owmModel, owmCode, usAqiPm25, owmFetch } from '../src/owm.js';

// Islamabad, UTC+5. Points every 3 hours from 2026-12-01 00:00 local.
const TZ = 18000, T0 = Date.UTC(2026, 11, 1) / 1000 - TZ;
function fixture() {
  const list = [];
  for (let i = 0; i < 40; i++) {
    const dt = T0 + i * 10800, h = (i * 3) % 24, wet = i >= 5 && i <= 6;
    list.push({ dt, main: { temp: h >= 12 && h <= 15 ? 18 : 7, feels_like: h >= 12 && h <= 15 ? 17 : 5, humidity: 60 },
      weather: [{ id: wet ? 501 : 800 }], wind: { speed: 2 }, pop: wet ? 0.8 : 0, rain: wet ? { '3h': 6 } : undefined });
  }
  const cur = { dt: T0 + 3600 * 10, main: { temp: 15, feels_like: 14, humidity: 55 }, weather: [{ id: 802 }], wind: { speed: 3 },
    sys: { sunrise: T0 + 3600 * 7 + 60 * 5, sunset: T0 + 3600 * 17 + 60 * 3 }, timezone: TZ };
  return { cur, fc: { list, city: { timezone: TZ } }, air: { list: [{ components: { pm2_5: 80 } }] } };
}

test('owm: condition ids map to the app weather codes', () => {
  assert.equal(owmCode(800), 0); assert.equal(owmCode(501), 63); assert.equal(owmCode(211), 95);
  assert.equal(owmCode(601), 73); assert.equal(owmCode(741), 45); assert.equal(owmCode(804), 3);
});

test('owm: PM2.5 becomes a US AQI number', () => {
  assert.equal(usAqiPm25(12), 50); assert.ok(usAqiPm25(80) > 150 && usAqiPm25(80) < 200);
});

test('owm: 3-hourly forecast becomes hourly days in the app format', () => {
  const { cur, fc, air } = fixture(), m = owmModel(cur, fc, air);
  assert.equal(m.provider, 'OpenWeatherMap');
  assert.equal(m.days[0].date, '2026-12-01');
  assert.equal(m.days[0].hours.length, 24);
  assert.equal(m.days[0].tmax, 18); assert.equal(m.days[0].tmin, 7);
  assert.equal(m.days[0].pop, 80); assert.equal(m.days[0].psum, 12);
  assert.equal(m.days[0].hours[16].code, 63);
  assert.equal(m.days[0].sunrise, '2026-12-01T07:05');
  assert.equal(m.current.temp, 15); assert.equal(Math.round(m.current.wind), 11);
  assert.ok(m.aqi.us > 150);
  assert.ok(m.days.length >= 4 && m.days.length <= 5);
});

test('owm: /api/owm needs a key, then returns and caches the converted forecast', async () => {
  const kv = new Map(), SUBS = { async get(k) { return kv.get(k) ?? null; }, async put(k, v) { kv.set(k, v); } };
  let calls = 0; const { cur, fc, air } = fixture();
  globalThis.fetch = async (u) => {
    u = String(u); calls++;
    assert.match(u, /appid=k123/);
    return new Response(JSON.stringify(u.includes('/weather?') ? cur : u.includes('/forecast?') ? fc : air));
  };
  const req = (q) => new Request('https://w.example/api/owm' + q);
  assert.equal((await worker.fetch(req('?lat=33.7&lon=73.1'), { SUBS })).status, 503);
  const env = { SUBS, OWM_API_KEY: 'k123' };
  assert.equal((await worker.fetch(req('?lat=abc'), env)).status, 400);
  const r = await worker.fetch(req('?lat=33.7&lon=73.1'), env);
  assert.equal(r.status, 200);
  assert.equal((await r.json()).days[0].hours.length, 24);
  const n = calls;
  await worker.fetch(req('?lat=33.7&lon=73.1'), env);
  assert.equal(calls, n, 'second request comes from the cache');
});

test('owm: a rejected key is reported clearly', async () => {
  globalThis.fetch = async () => new Response('{"cod":401}', { status: 401 });
  await assert.rejects(owmFetch(33.7, 73.1, 'bad'), e => e.status === 401);
});
