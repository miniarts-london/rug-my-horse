import type { Forecast } from './rug';

/** `address` is what was typed, when the place was found by its full address. `name` is then the nearest town. */
export type Place = { name: string; area: string; lat: number; lon: number; address?: string };
export class BusyError extends Error {}

async function get(url: string) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 15000);
  try {
    const r = await fetch(url, { signal: abort.signal });
    if (r.status === 429) throw new BusyError('Weather service limit reached');
    if (!r.ok) throw new Error('Weather service returned ' + r.status);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

// To change provider, replace this object and keep the two return shapes.
export const weather = {
  async search(text: string): Promise<Place[]> {
    const d = await get('https://geocoding-api.open-meteo.com/v1/search?count=10&language=en&format=json&name=' + encodeURIComponent(text));
    return (d.results || []).map((p: any) => ({
      name: p.name,
      area: [p.admin2, p.admin1, p.country].filter((x, i, all) => x && x !== p.name && all.indexOf(x) === i).join(', '),
      lat: p.latitude,
      lon: p.longitude,
    }));
  },
  // Hours are in the location's local time. Seven days, so a saved copy lasts without a connection.
  async forecast(place: Place): Promise<Forecast> {
    const d = await get(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&hourly=temperature_2m&temperature_unit=celsius&timezone=auto&past_days=1&forecast_days=7`);
    return {
      offset: d.utc_offset_seconds,
      savedAt: Date.now(),
      hours: d.hourly.time.map((time: string, i: number) => ({ time, temp: d.hourly.temperature_2m[i] })),
    };
  },
};
