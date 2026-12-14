// Weather, outfit and alert logic shared by the WhatsApp messages and the API.
// Mirrors the rules the web app uses, so the app and the messages always agree.

export const TZ = 'Asia/Karachi';

export const AREAS = [
  { id: 'f6',      n: 'F-6 (Super Market)',     lat: 33.7270, lon: 73.0760 },
  { id: 'blue',    n: 'Blue Area',              lat: 33.7100, lon: 73.0560 },
  { id: 'g9',      n: 'G-9 (Karachi Company)',  lat: 33.6880, lon: 73.0300 },
  { id: 'g11',     n: 'G-11',                   lat: 33.6680, lon: 72.9980 },
  { id: 'e11',     n: 'E-11',                   lat: 33.6990, lon: 72.9750 },
  { id: 'i8',      n: 'I-8',                    lat: 33.6680, lon: 73.0750 },
  { id: 'hills',   n: 'Margalla Hills (Daman-e-Koh)', lat: 33.7420, lon: 73.0570 },
  { id: 'faizabad',n: 'Faizabad',               lat: 33.6620, lon: 73.0840 },
  { id: 'saddar',  n: 'Saddar, Rawalpindi',     lat: 33.5970, lon: 73.0480 },
  { id: 'bahria',  n: 'Bahria Town',            lat: 33.5220, lon: 73.0950 },
  { id: 'airport', n: 'Islamabad Airport',      lat: 33.5490, lon: 72.8250 },
  // other cities
  { id: 'lhr-gulberg', n: "Gulberg, Lahore", lat: 31.516, lon: 74.35 },
  { id: 'lhr-dha', n: "DHA Lahore, Lahore", lat: 31.474, lon: 74.406 },
  { id: 'lhr-johar', n: "Johar Town, Lahore", lat: 31.469, lon: 74.273 },
  { id: 'lhr-model', n: "Model Town, Lahore", lat: 31.4835, lon: 74.326 },
  { id: 'lhr-old', n: "Walled City (Anarkali), Lahore", lat: 31.58, lon: 74.314 },
  { id: 'lhr-bahria', n: "Bahria Town Lahore, Lahore", lat: 31.37, lon: 74.185 },
  { id: 'khi-clifton', n: "Clifton, Karachi", lat: 24.8138, lon: 67.03 },
  { id: 'khi-saddar', n: "Saddar, Karachi", lat: 24.8556, lon: 67.016 },
  { id: 'khi-gulshan', n: "Gulshan-e-Iqbal, Karachi", lat: 24.918, lon: 67.0971 },
  { id: 'khi-nazimabad', n: "North Nazimabad, Karachi", lat: 24.942, lon: 67.035 },
  { id: 'khi-korangi', n: "Korangi, Karachi", lat: 24.831, lon: 67.129 },
  { id: 'khi-dha', n: "DHA Karachi, Karachi", lat: 24.803, lon: 67.064 },
  { id: 'pew-hayatabad', n: "Hayatabad, Peshawar", lat: 33.99, lon: 71.438 },
  { id: 'pew-univ', n: "University Town, Peshawar", lat: 34.001, lon: 71.49 },
  { id: 'pew-saddar', n: "Saddar, Peshawar, Peshawar", lat: 34.005, lon: 71.545 },
  { id: 'pew-old', n: "Old City (Qissa Khwani), Peshawar", lat: 34.008, lon: 71.572 },
  { id: 'uet-jinnah', n: "Jinnah Road, Quetta", lat: 30.191, lon: 67.009 },
  { id: 'uet-satellite', n: "Satellite Town, Quetta", lat: 30.205, lon: 67.019 },
  { id: 'uet-cantt', n: "Quetta Cantt, Quetta", lat: 30.18, lon: 66.997 },
  { id: 'mux-cantt', n: "Multan Cantt, Multan", lat: 30.187, lon: 71.444 },
  { id: 'mux-gulgasht', n: "Gulgasht Colony, Multan", lat: 30.221, lon: 71.48 },
  { id: 'mux-old', n: "Old City (Hussain Agahi), Multan", lat: 30.197, lon: 71.475 },
  { id: 'lyp-dground', n: "D Ground, Faisalabad", lat: 31.418, lon: 73.079 },
  { id: 'lyp-madina', n: "Madina Town, Faisalabad", lat: 31.43, lon: 73.115 },
  { id: 'lyp-clock', n: "Clock Tower (Ghanta Ghar), Faisalabad", lat: 31.419, lon: 73.089 },
  { id: 'mur-mall', n: "Mall Road, Murree, Murree", lat: 33.907, lon: 73.393 },
  { id: 'mur-bhurban', n: "Bhurban, Murree", lat: 33.959, lon: 73.452 },
  { id: 'mur-patriata', n: "Patriata (New Murree), Murree", lat: 33.856, lon: 73.456 },
  { id: 'mur-nathia', n: "Nathia Gali, Murree", lat: 34.073, lon: 73.383 },
  { id: 'hyd', n: "Hyderabad", lat: 25.396, lon: 68.3578 },
  { id: 'skt', n: "Sialkot", lat: 32.4945, lon: 74.5229 },
  { id: 'abb', n: "Abbottabad", lat: 34.1688, lon: 73.2215 },
  { id: 'mzf', n: "Muzaffarabad", lat: 34.37, lon: 73.4711 },
  { id: 'swt', n: "Swat (Mingora)", lat: 34.7717, lon: 72.3602 },
  { id: 'gil', n: "Gilgit", lat: 35.9208, lon: 74.308 },
  { id: 'hun', n: "Hunza (Karimabad)", lat: 36.3167, lon: 74.65 },
  { id: 'skd', n: "Skardu", lat: 35.2971, lon: 75.6333 },
  { id: 'bwp', n: "Bahawalpur", lat: 29.3956, lon: 71.6836 },
  { id: 'skz', n: "Sukkur", lat: 27.7052, lon: 68.8574 },
  { id: 'gwd', n: "Gwadar", lat: 25.1264, lon: 62.3225 },
];
export const areaById = id => AREAS.find(a => a.id === id) || AREAS[2];

export const PARTS = [
  { k: 'morning',   n: 'Morning',   hrs: [6, 7, 8, 9, 10, 11] },
  { k: 'afternoon', n: 'Afternoon', hrs: [12, 13, 14, 15, 16] },
  { k: 'evening',   n: 'Evening',   hrs: [17, 18, 19, 20] },
  { k: 'night',     n: 'Night',     hrs: [21, 22, 23] },
];

export function pkNow(date = new Date()) {
  const p = {};
  new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
    .formatToParts(date).forEach(x => (p[x.type] = x.value));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour };
}

export function kindOf(c) {
  if (c >= 95) return 'storm';
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow';
  if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return 'rain';
  if (c >= 51 && c <= 57) return 'drizzle';
  if (c === 45 || c === 48) return 'fog';
  if (c === 3) return 'cloudy';
  if (c === 1 || c === 2) return 'partly';
  return 'clear';
}
const isWet = k => k === 'rain' || k === 'drizzle' || k === 'storm';
const r = Math.round;
const joinList = a => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0] || '');

export function forecastURL(lat, lon) {
  return `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    '&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,relative_humidity_2m' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,uv_index_max' +
    '&timezone=Asia%2FKarachi&forecast_days=3';
}
export const aqiURL = (lat, lon) =>
  `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi&timezone=Asia%2FKarachi`;

/** Turns an Open-Meteo response into days with hourly rows. */
export function toDays(w) {
  const D = w.daily, H = w.hourly;
  const days = D.time.map((date, i) => ({
    date, code: D.weather_code[i], tmax: D.temperature_2m_max[i], tmin: D.temperature_2m_min[i],
    fmax: D.apparent_temperature_max[i], fmin: D.apparent_temperature_min[i],
    pop: D.precipitation_probability_max[i] ?? 0, psum: D.precipitation_sum[i] ?? 0,
    wind: D.wind_speed_10m_max[i] ?? 0, uv: D.uv_index_max[i] ?? 0, hours: [],
  }));
  const by = Object.fromEntries(days.map(d => [d.date, d]));
  H.time.forEach((t, i) => {
    const d = by[t.slice(0, 10)];
    if (d) d.hours.push({ h: +t.slice(11, 13), t: H.temperature_2m[i], f: H.apparent_temperature[i],
      pop: H.precipitation_probability[i] ?? 0, mm: H.precipitation[i] ?? 0, code: H.weather_code[i], wind: H.wind_speed_10m[i] ?? 0,
      hum: H.relative_humidity_2m ? H.relative_humidity_2m[i] ?? null : null });
  });
  return days;
}

function partSummary(day, p, fromHour) {
  const hs = day.hours.filter(x => p.hrs.includes(x.h) && x.h >= fromHour);
  if (!hs.length) return null;
  const avg = a => a.reduce((s, v) => s + v, 0) / a.length;
  return { f: avg(hs.map(x => x.f)), pop: Math.max(...hs.map(x => x.pop)), mm: hs.reduce((s, x) => s + x.mm, 0),
    wet: hs.some(x => isWet(kindOf(x.code))), storm: hs.some(x => x.code >= 95),
    first: hs.filter(x => x.pop >= 40).map(x => x.h)[0] };
}
const adj = f => (f < 12 ? 'cold' : f < 18 ? 'chilly' : f < 24 ? 'pleasant' : f < 30 ? 'warm' : 'hot');
const cap = s => s[0].toUpperCase() + s.slice(1);
const hourLabel = h => (h === 0 ? '12 am' : h < 12 ? h + ' am' : h === 12 ? '12 pm' : h - 12 + ' pm');

/**
 * The daily brief: what to wear and carry.
 * out: parts of the day the person is outside. fromHour: skip hours already passed (today).
 */
export function brief(day, { out = ['morning', 'afternoon', 'evening'], aqi = 0, fromHour = 0 } = {}) {
  const P = {}; PARTS.forEach(p => (P[p.k] = partSummary(day, p, 0)));
  const m = P.morning?.f ?? day.fmin, a = P.afternoon?.f ?? day.fmax, e = P.evening?.f ?? (m + a) / 2;
  let title = adj(m) === adj(a) ? `${cap(adj(m))} all day` : `${cap(adj(m))} morning, ${adj(a)} afternoon`;
  const lines = [];
  const coldest = Math.min(m, e);
  if (coldest < 18) lines.push(a >= 18 ? 'Wear a warm layer (shawl, waistcoat or jacket) and take it off around noon' : 'Keep a warm layer on all day: shawl, coat or puffer');
  else if ((P.night?.f ?? 99) < 18) lines.push('Take a light layer for after 9 pm');
  if (coldest < 13) lines.push('Muffler or stole for the cold hours');
  if (coldest < 7) lines.push('Cap or beanie, and gloves if you ride a bike');
  // umbrella for the hours they're out
  const mine = PARTS.filter(p => out.includes(p.k)).map(p => ({ p, s: partSummary(day, p, fromHour) })).filter(x => x.s);
  const likely = mine.filter(x => x.s.pop >= 60 || x.s.mm >= 1 || (x.s.wet && x.s.pop >= 40));
  const maybe = mine.filter(x => !likely.includes(x) && (x.s.pop >= 30 || (x.s.wet && x.s.pop >= 20)));
  const peak = Math.max(0, ...mine.map(x => x.s.pop));
  if (likely.length) {
    const first = likely.map(x => x.s.first).find(h => h != null);
    lines.push(`Take an umbrella: rain likely in the ${joinList(likely.map(x => x.p.n.toLowerCase()))}${first != null ? ` from about ${hourLabel(first)}` : ''} (up to ${r(peak)}%)`);
    title += ', with rain about';
  } else if (maybe.length) {
    lines.push(`Keep a folding umbrella: rain possible in the ${joinList(maybe.map(x => x.p.n.toLowerCase()))} (${r(peak)}%)`);
  }
  if (aqi > 150) lines.push(`Wear a mask outdoors: air quality index ${r(aqi)}`);
  if (day.uv >= 6 && day.code <= 2) lines.push('Sunglasses and sunscreen');
  if (Math.max(m, a, e) >= 30) lines.push('Loose cotton, light colours and a water bottle');
  if (!lines.length) lines.push('No extra layers needed');
  const dry = drying(day, fromHour), ln = laundryLine(dry);
  if (ln) lines.push(ln);
  return {
    title: title + '.',
    lines,
    temps: { morning: r(m), afternoon: r(a), evening: r(e) },
    umbrella: likely.length ? 'yes' : maybe.length ? 'maybe' : 'no',
  };
}

/**
 * Laundry: how fast washed clothes dry outside between 9 am and 5 pm.
 * Each dry hour adds drying "progress" from temperature, humidity, wind and sun; light clothes are dry at 1, heavy ones at 1.7.
 * The same model runs in the app (laundry section).
 */
export function drying(day, fromHour = 0) {
  const hrs = day.hours.filter(h => h.h >= Math.max(9, fromHour) && h.h <= 17).sort((a, b) => a.h - b.h);
  if (hrs.length < 3) return { st: 'late' };
  const wetH = h => h.pop >= 50 || h.mm > 0.2 || isWet(kindOf(h.code));
  let acc = 0, light = null, heavy = null, rainAt = null;
  for (const h of hrs) {
    if (wetH(h)) { if (rainAt == null) rainAt = h.h; if (heavy == null) acc = Math.max(0, acc - 0.4); continue; }
    const k = kindOf(h.code), sun = k === 'clear' ? 1.3 : k === 'partly' ? 1.1 : k === 'fog' ? 0.45 : 0.8;
    acc += Math.max(0.03, (h.t + 5) / 30) * Math.max(0.05, 1 - (h.hum ?? 55) / 105) * (1 + Math.min(h.wind || 0, 30) / 25) * sun / 2.6;
    if (acc >= 1 && light == null) light = h.h + 1;
    if (acc >= 1.7 && heavy == null) heavy = h.h + 1;
  }
  const start = hrs[0].h;
  let st = light == null ? 'slow' : light - start <= 4 ? 'great' : 'ok';
  if (rainAt != null && (light == null || rainAt < light)) st = 'no';
  const hums = hrs.map(h => h.hum).filter(v => v != null);
  return { st, start, light, heavy, rainAt, hum: hums.length ? r(hums.reduce((s, v) => s + v, 0) / hums.length) : null };
}
export function laundryLine(d) {
  if (!d || d.st === 'late') return '';
  if (d.st === 'no') return `Laundry: not today, rain from about ${hourLabel(d.rainAt)}`;
  if (d.st === 'slow') return 'Laundry: slow drying today, so dry heavy clothes indoors under a fan';
  return `Laundry: ${d.st === 'great' ? 'good' : 'fair'} drying day, light clothes dry by ${hourLabel(d.light)}`;
}

/**
 * Urgent alerts for the next day or so. Rain thresholds are this app's own
 * indicators for low-lying areas along Nullah Lai, not official warnings.
 */
export function alerts(days, { aqi = 0, fromHour = 0 } = {}) {
  const next24 = [];
  days.slice(0, 2).forEach((d, i) => d.hours.forEach(h => { if (i === 1 ? h.h < fromHour : h.h >= fromHour) next24.push(h); }));
  const rain24 = next24.reduce((s, h) => s + (h.mm || 0), 0);
  const rain72 = days.slice(0, 3).reduce((s, d) => s + (d.psum || 0), 0);
  const out = [];
  if (rain24 >= 60 || rain72 >= 100) out.push({ kind: 'flood', level: 'severe', title: 'Flood risk', text: `About ${r(rain24)} mm of rain in the next 24 hours. Low-lying areas along Nullah Lai and underpasses may flood. Avoid crossing flooded roads.` });
  else if (rain24 >= 30 || rain72 >= 60) out.push({ kind: 'flood', level: 'warning', title: 'Heavy rain', text: `About ${r(rain24)} mm of rain expected in the next 24 hours. Expect waterlogged roads and slow traffic.` });
  if (next24.some(h => h.code >= 95)) out.push({ kind: 'storm', level: 'warning', title: 'Thunderstorms', text: 'Thunderstorms possible. Stay off open ground and away from trees and billboards.' });
  if (aqi > 200) out.push({ kind: 'smog', level: 'severe', title: 'Very unhealthy air', text: `Air quality index ${r(aqi)}. Wear an N95 outdoors and keep windows shut.` });
  else if (aqi > 150) out.push({ kind: 'smog', level: 'warning', title: 'Smog', text: `Air quality index ${r(aqi)}. Wear a mask outdoors, especially morning and evening.` });
  const fmax = Math.max(...next24.map(h => h.f)), fmin = Math.min(...next24.map(h => h.f));
  if (fmax >= 40) out.push({ kind: 'heat', level: 'severe', title: 'Heatwave', text: `Feels like ${r(fmax)}°. Stay indoors from 12 to 4 pm and drink water often.` });
  else if (fmax >= 36) out.push({ kind: 'heat', level: 'warning', title: 'Very hot', text: `Feels like ${r(fmax)}°. Light cotton, a cap and water.` });
  if (fmin <= 2) out.push({ kind: 'cold', level: 'warning', title: 'Very cold morning', text: `Feels like ${r(fmin)}°. Full winter layers, cap and gloves.` });
  if (next24.some(h => h.code === 45 || h.code === 48)) out.push({ kind: 'fog', level: 'warning', title: 'Fog', text: 'Fog expected. Drive slowly with low beams; motorway sections may close.' });
  if (next24.some(h => h.wind >= 45)) out.push({ kind: 'wind', level: 'warning', title: 'Strong wind', text: 'Gusty wind. Secure loose items and pin your dupatta or scarf.' });
  return out;
}

/** WhatsApp formatting (*bold*). Template parameters can't contain new lines, so `oneLine` flattens it. */
export function briefMessage(name, area, b, { tomorrow = false, oneLine = false } = {}) {
  const head = `${tomorrow ? 'Tomorrow' : 'Today'} in ${area.n}: ${b.title}`;
  const temps = `Morning ${b.temps.morning}° · Afternoon ${b.temps.afternoon}° · Evening ${b.temps.evening}° (feels-like)`;
  if (oneLine) return `${head} ${b.lines.join('. ')}. ${temps}`;
  return `Assalam o Alaikum${name ? ' ' + name : ''}!\n*${head}*\n\n${b.lines.map(l => '• ' + l).join('\n')}\n\n${temps}\n\nReply *tomorrow*, *umbrella* or *help*.`;
}
export const alertMessage = (area, a) => `*${a.level === 'severe' ? 'Warning' : 'Alert'}: ${a.title} in ${area.n}*\n${a.text}`;

/** Commute estimate without live traffic: distance, mode speed, rush hour and weather. */
export function haversineKm(a, b) {
  const R = 6371, toR = x => (x * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat), dLon = toR(b.lon - a.lon);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
export function estimateCommute(from, to, hour, mode, wet) {
  const km = haversineKm(from, to) * 1.35;
  const speed = { car: 38, bike: 32, bus: 24, walk: 4.8 }[mode] || 38;
  const rush = (hour >= 7.5 && hour <= 9.5) || (hour >= 16.5 && hour <= 19) ? 1.5 : 1;
  const weather = mode === 'walk' ? 1 : wet ? 1.25 : 1;
  const extra = mode === 'bus' ? 6 : 0;
  const free = (km / speed) * 60 + extra;
  return { km, minutes: Math.round(free * (mode === 'walk' ? 1 : rush) * weather), freeMinutes: Math.round(free) };
}
