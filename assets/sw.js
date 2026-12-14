/* Mausam Closet service worker: works offline, and sends the morning brief in the background. */
const CACHE = 'mausam-v11';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const LAT = 33.6844, LON = 73.0479, TZ = 'Asia/Karachi';

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== 'mausam-meta').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Network first, with the last good copy as fallback: fresh weather when online, last weather when offline.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  const ours = u.origin === location.origin, weather = u.hostname.endsWith('open-meteo.com');
  if (!ours && !weather) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok){ const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, {ignoreVary:true}).then(r => r || (ours ? caches.match('./index.html') : Response.error()))));
});

// The page tells us when the user goes out, so the umbrella advice matches their plans.
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'out') e.waitUntil(caches.open('mausam-meta').then(c => c.put('./prefs/out', new Response(JSON.stringify(e.data.out)))));
  if (e.data && e.data.type === 'loc' && isFinite(e.data.lat) && isFinite(e.data.lon)) e.waitUntil(caches.open('mausam-meta').then(c => c.put('./prefs/loc', new Response(JSON.stringify({lat:+e.data.lat, lon:+e.data.lon, name:String(e.data.name || '').slice(0, 40)}))))));
});
self.addEventListener('periodicsync', e => { if (e.tag === 'morning-brief') e.waitUntil(sendBrief()); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({type:'window', includeUncontrolled:true}).then(cs => {
    for (const c of cs){ if ('focus' in c) return c.focus(); }
    return clients.openWindow('./');
  }));
});

function pkNow(){
  const p = {};
  new Intl.DateTimeFormat('en-CA', {timeZone:TZ, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', hourCycle:'h23'})
    .formatToParts(new Date()).forEach(x => p[x.type] = x.value);
  return {date:`${p.year}-${p.month}-${p.day}`, hour:+p.hour};
}

// Mornings (5–11 am) get today's brief, evenings (6 pm onward) get tomorrow's. At most one of each per day.
async function sendBrief(){
  const now = pkNow();
  let off, slot;
  if (now.hour >= 5 && now.hour < 11){ off = 0; slot = 'am'; }
  else if (now.hour >= 18){ off = 1; slot = 'pm'; }
  else return;
  const meta = await caches.open('mausam-meta');
  const key = './sent/' + now.date + '-' + slot;
  if (await meta.match(key)) return;

  let loc = {lat:LAT, lon:LON, name:'Islamabad'}; try { const r = await meta.match('./prefs/loc'); if (r) loc = Object.assign(loc, await r.json()); } catch(e){}
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}` +
    '&hourly=apparent_temperature,precipitation_probability&daily=weather_code,precipitation_probability_max,uv_index_max&timezone=Asia%2FKarachi&forecast_days=2';
  const w = await (await fetch(url)).json();
  let aqi = 0;
  if (off === 0){ try { const a = await (await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${loc.lat}&longitude=${loc.lon}&current=us_aqi&timezone=Asia%2FKarachi`)).json(); aqi = a.current.us_aqi || 0; } catch(e){} }

  const date = w.daily.time[off];
  const temps = {}, pops = {};
  w.hourly.time.forEach((t, i) => { if (t.startsWith(date)){ temps[+t.slice(11, 13)] = w.hourly.apparent_temperature[i]; pops[+t.slice(11, 13)] = w.hourly.precipitation_probability[i] || 0; } });
  let out = ['morning','afternoon','evening'];
  try { const r = await meta.match('./prefs/out'); if (r) out = await r.json(); } catch(e){}
  const PARTS = {morning:[6,7,8,9,10,11], afternoon:[12,13,14,15,16], evening:[17,18,19,20], night:[21,22,23]};
  const wetParts = [], maybeParts = []; let peak = 0;
  out.forEach(k => { const v = Math.max(0, ...PARTS[k].filter(h => off === 1 || h >= now.hour).map(h => pops[h] || 0)); if (v >= 60) wetParts.push(k); else if (v >= 30) maybeParts.push(k); peak = Math.max(peak, v); });
  const list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
  const avg = hs => { const v = hs.map(h => temps[h]).filter(x => x != null); return v.reduce((a, b) => a + b, 0) / Math.max(1, v.length); };
  const m = avg([6,7,8,9,10,11]), a = avg([12,13,14,15,16]), ev = avg([17,18,19,20]);
  const adj = f => f < 12 ? 'cold' : f < 18 ? 'chilly' : f < 24 ? 'pleasant' : f < 30 ? 'warm' : 'hot';
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const code = w.daily.weather_code[off], pop = w.daily.precipitation_probability_max[off] || 0, uv = w.daily.uv_index_max[off] || 0;
  const rain = wetParts.length > 0 || maybeParts.length > 0;

  let title = adj(m) === adj(a) ? `${cap(adj(m))} all day` : `${cap(adj(m))} morning, ${adj(a)} afternoon`;
  if (rain) title += ', with rain about';
  const acts = [];
  const coldest = Math.min(m, ev);
  if (coldest < 18) acts.push(a >= 18 ? 'Wear a warm layer, take it off around noon' : 'Keep a warm layer on all day');
  if (coldest < 13) acts.push('Muffler or stole');
  if (coldest < 7) acts.push('Cap or beanie');
  if (wetParts.length) acts.push(`Take an umbrella: rain likely in the ${list(wetParts)} (up to ${Math.round(peak)}%)`);
  else if (maybeParts.length) acts.push(`Folding umbrella: rain possible in the ${list(maybeParts)} (${Math.round(peak)}%)`);
  if (aqi > 150) acts.push(`Mask outdoors: air quality ${Math.round(aqi)}`);
  if (uv >= 6 && code <= 2) acts.push('Sunglasses & sunscreen');
  if (Math.max(m, a, ev) >= 30) acts.push('Loose cotton and water');
  const temps3 = `Morning ${Math.round(m)}° · Afternoon ${Math.round(a)}° · Evening ${Math.round(ev)}° (feels-like)`;
  const body = `${title}. ${acts.length ? acts.join('. ') + '.' : 'No extra layers needed.'}\n${temps3}`;

  await self.registration.showNotification((off ? 'Tomorrow in ' : 'Today in ') + (loc.name || 'Islamabad'),
    {body, icon:'icon-192.png', badge:'icon-192.png', tag:'morning-brief'});
  await meta.put(key, new Response('1'));
}
