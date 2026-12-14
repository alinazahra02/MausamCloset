// Live traffic from TomTom's Routing API. Docs: https://developer.tomtom.com/routing-api/documentation
import { estimateCommute } from './logic.js';

const TT_MODE = { car: 'car', bike: 'motorcycle', bus: 'bus', walk: 'pedestrian' };

/**
 * Journey time from `from` to `to` ({lat, lon}). Uses live traffic when TOMTOM_KEY is set,
 * otherwise a labelled estimate. `departAt` is an ISO time, or 'now'.
 */
export async function commute(env, from, to, { mode = 'car', departAt = 'now', hour = 8, wet = false } = {}) {
  if (env.TOMTOM_KEY && mode !== 'walk') {
    const url = `https://api.tomtom.com/routing/1/calculateRoute/${from.lat},${from.lon}:${to.lat},${to.lon}/json` +
      `?key=${encodeURIComponent(env.TOMTOM_KEY)}&traffic=true&computeTravelTimeFor=all&routeType=fastest` +
      `&travelMode=${TT_MODE[mode] || 'car'}&departAt=${encodeURIComponent(departAt)}`;
    try {
      const res = await fetch(url);
      if (res.ok) {
        const s = (await res.json()).routes?.[0]?.summary;
        if (s) {
          return {
            source: 'live', km: s.lengthInMeters / 1000,
            minutes: Math.round(s.travelTimeInSeconds / 60) + (mode === 'bus' ? 6 : 0),
            freeMinutes: Math.round((s.noTrafficTravelTimeInSeconds ?? s.travelTimeInSeconds) / 60),
            delayMinutes: Math.round((s.trafficDelayInSeconds || 0) / 60),
          };
        }
      }
    } catch (e) { /* fall through to the estimate */ }
  }
  const est = estimateCommute(from, to, hour, mode, wet);
  return { source: 'estimate', ...est, delayMinutes: Math.max(0, est.minutes - est.freeMinutes) };
}
