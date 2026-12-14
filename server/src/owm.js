// OpenWeatherMap (free plan): current weather, 5-day / 3-hour forecast and air pollution,
// turned into the same shape as the Open-Meteo data: days with 24 hourly rows each.
// The website has a copy of these functions (search for "owmModel" in app.html); keep the two in step.
export const OWM_BASE = 'https://api.openweathermap.org/data/2.5/';

/** OpenWeatherMap condition id → WMO weather code (what the rest of the app understands). */
export function owmCode(id) {
  if (id >= 200 && id < 300) return id === 202 || id === 212 || id === 221 ? 96 : 95;
  if (id >= 300 && id < 400) return id === 321 ? 80 : id <= 301 ? 51 : 53;
  if (id === 500) return 61; if (id === 501) return 63; if (id >= 502 && id <= 504) return 65; if (id === 511) return 66;
  if (id === 520) return 80; if (id === 521) return 81; if (id >= 522 && id < 600) return 82;
  if (id === 600) return 71; if (id === 601) return 73; if (id === 602) return 75; if (id >= 611 && id <= 616) return 66;
  if (id === 620) return 85; if (id >= 621 && id < 700) return 86;
  if (id === 701 || id === 741) return 45; if (id === 781) return 99; if (id >= 700 && id < 800) return 3; // haze, smoke, dust: grey sky
  if (id === 800) return 0; if (id === 801) return 1; if (id === 802) return 2;
  return 3;
}
/** US AQI from PM2.5 (µg/m³), EPA breakpoints, so it matches the Open-Meteo air quality numbers. */
export function usAqiPm25(c) {
  const B = [[0, 12, 0, 50], [12.1, 35.4, 51, 100], [35.5, 55.4, 101, 150], [55.5, 150.4, 151, 200], [150.5, 250.4, 201, 300], [250.5, 500.4, 301, 500]];
  c = Math.min(500.4, Math.max(0, Math.round(c * 10) / 10));
  const b = B.find(x => c <= x[1]) || B[5];
  return Math.round((b[3] - b[2]) / (b[1] - b[0]) * (c - b[0]) + b[2]);
}
const rank = c => (c >= 95 ? 7 : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 6 : (c >= 61 && c <= 67) || (c >= 80 && c <= 82) ? 5 : c >= 51 && c <= 57 ? 4 : c === 45 || c === 48 ? 3 : c === 3 ? 2 : c === 1 || c === 2 ? 1 : 0);

/** Builds {source, provider, current, days, aqi} from the three OpenWeatherMap replies. */
export function owmModel(cur, fc, air) {
  if (!cur?.main || !Array.isArray(fc?.list) || !fc.list.length) throw new Error('OpenWeatherMap reply was incomplete');
  const tz = fc.city?.timezone ?? cur.timezone ?? 18000;
  const iso = u => new Date((u + tz) * 1000).toISOString().slice(0, 16); // local wall time
  const kmh = v => (v || 0) * 3.6;
  const wet = (x, k) => ((x.rain && x.rain[k]) || 0) + ((x.snow && x.snow[k]) || 0);
  const pts = [{ u: cur.dt, t: cur.main.temp, f: cur.main.feels_like, hum: cur.main.humidity, wind: kmh(cur.wind?.speed), pop: 0, mm: wet(cur, '1h'), code: owmCode(cur.weather?.[0]?.id ?? 800) }]
    .concat(fc.list.filter(x => x.dt > cur.dt).map(x => ({ u: x.dt, t: x.main.temp, f: x.main.feels_like, hum: x.main.humidity, wind: kmh(x.wind?.speed),
      pop: Math.round((x.pop || 0) * 100), mm: wet(x, '3h') / 3, code: owmCode(x.weather?.[0]?.id ?? 800) })));
  if (pts[1]) pts[0].pop = pts[1].pop;
  const first = pts[0].u, last = pts[pts.length - 1].u;
  const at = u => { // straight-line between the 3-hourly points; flat before the first and after the last
    const i = pts.findIndex(p => p.u >= u);
    if (i === 0) return { ...pts[0] }; if (i < 0) return { ...pts[pts.length - 1] };
    const a = pts[i - 1], b = pts[i], k = (u - a.u) / (b.u - a.u), L = (x, y) => x + (y - x) * k;
    return { t: L(a.t, b.t), f: L(a.f, b.f), hum: L(a.hum, b.hum), wind: L(a.wind, b.wind), pop: Math.round(L(a.pop, b.pop)), mm: b.mm, code: (k < 0.5 ? a : b).code };
  };
  const sr = cur.sys?.sunrise ? iso(cur.sys.sunrise).slice(11) : '06:30', ss = cur.sys?.sunset ? iso(cur.sys.sunset).slice(11) : '17:30';
  const days = [];
  for (let d = iso(first).slice(0, 10); ; ) {
    const mid = Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 1000 - tz;
    if (mid > last) break;
    const covered = Math.min(last, mid + 86400) - Math.max(first, mid);
    if (days.length && covered < 12 * 3600) break; // a day we only know a few hours of
    const hours = Array.from({ length: 24 }, (_, h) => ({ h, ...at(mid + h * 3600) }));
    const day = hours.filter(x => x.h >= 6 && x.h <= 20);
    days.push({ date: d, code: day.reduce((c, x) => (rank(x.code) > rank(c) ? x.code : c), day[0].code),
      tmax: Math.max(...hours.map(x => x.t)), tmin: Math.min(...hours.map(x => x.t)), fmax: Math.max(...hours.map(x => x.f)), fmin: Math.min(...hours.map(x => x.f)),
      pop: Math.max(...hours.map(x => x.pop)), psum: hours.reduce((s, x) => s + x.mm, 0), wind: Math.max(...hours.map(x => x.wind)),
      uv: 0, sunrise: `${d}T${sr}`, sunset: `${d}T${ss}`, hours });
    d = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) + 864e5).toISOString().slice(0, 10);
  }
  const now = iso(cur.dt);
  const pm = air?.list?.[0]?.components?.pm2_5;
  return {
    source: 'live', provider: 'OpenWeatherMap',
    current: { time: now, temp: cur.main.temp, feels: cur.main.feels_like, hum: cur.main.humidity, wind: kmh(cur.wind?.speed), code: owmCode(cur.weather?.[0]?.id ?? 800),
      isDay: now.slice(11) >= sr && now.slice(11) < ss, precip: wet(cur, '1h') },
    days, aqi: Number.isFinite(pm) ? { us: usAqiPm25(pm), pm25: pm } : null,
  };
}

/** Fetches and converts. Throws an Error with .status on HTTP errors (401 = key not accepted yet). */
export async function owmFetch(lat, lon, key, fetchFn = fetch) {
  const q = `lat=${lat}&lon=${lon}&appid=${encodeURIComponent(key)}&units=metric`;
  const get = async path => { const r = await fetchFn(OWM_BASE + path + '?' + q); if (!r.ok) throw Object.assign(new Error('OpenWeatherMap HTTP ' + r.status), { status: r.status }); return r.json(); };
  const [cur, fc, air] = await Promise.all([get('weather'), get('forecast'), get('air_pollution').catch(() => null)]);
  return owmModel(cur, fc, air);
}
