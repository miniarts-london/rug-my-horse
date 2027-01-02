// Works out tonight's rug for each person and writes their email.
// The rug rules match index.html and mobile/src/rug.ts; evening.test.mjs checks they agree.
export const SEND_HOUR = 17; // UK time. If this changes, change the two UTC hours in vercel.json to match.
const LIMITS = { none: 15, fleece: 10, light: 5, mid: 0 };
const NIGHT = { start: 18, end: 8 };
const COLD = { temp: 1, hours: 5 }; // this many hours at or below this temperature always means the heavy rug

export const ukHour = ms => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23' }).format(ms));

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error('Weather service returned ' + r.status);
      return await r.json();
    } catch (e) { if (attempt === 2) throw e; }
  }
}

// "Newmarket, Suffolk": the town, then anything that narrows it down.
export async function findPlace(text) {
  const [town, ...rest] = text.split(',').map(s => s.trim()).filter(Boolean);
  const d = await get('https://geocoding-api.open-meteo.com/v1/search?count=50&language=en&format=json&name=' + encodeURIComponent(town ?? ''));
  const p = (d.results || []).find(p => rest.every(r =>
    [p.admin4, p.admin3, p.admin2, p.admin1, p.country, p.country_code].some(a => a?.toLowerCase() === r.toLowerCase())));
  if (!p) throw new Error('Place not found');
  return { name: p.name, lat: p.latitude, lon: p.longitude };
}

const addDays = (day, n) => new Date(Date.parse(day + 'T00:00Z') + n * 864e5).toISOString().slice(0, 10);
const hh = h => String(h).padStart(2, '0') + ':00';
const tenth = n => Math.round(n * 10) / 10 || 0;
const deg = n => tenth(n).toFixed(1) + '°C';

export function tonight({ now, hours }, limits = LIMITS, night = NIGHT) {
  const today = now.slice(0, 10), first = +now.slice(11, 13) < night.end ? addDays(today, -1) : today;
  const from = `${first}T${hh(night.start)}`, to = `${addDays(first, 1)}T${hh(night.end)}`;
  const temps = hours.filter(h => h.time >= from && h.time < to).map(h => h.temp);
  if (!temps.length || temps.some(t => !Number.isFinite(t))) throw new Error('Forecast is incomplete');
  const avg = tenth(temps.reduce((a, b) => a + b, 0) / temps.length);
  const cold = temps.filter(t => tenth(t) <= COLD.temp).length, isCold = cold >= COLD.hours;
  const rug = isCold ? 'Heavy weight' : avg >= limits.none ? 'No rug' : avg >= limits.fleece ? 'Fleece' : avg >= limits.light ? 'Light weight' : avg >= limits.mid ? 'Mid weight' : 'Heavy weight';
  const reason = isCold && avg >= limits.mid ? ` It is ${COLD.temp}°C or below for ${cold} hours, so use the heavy weight.` : '';
  return { rug, avg, low: Math.min(...temps), reason };
}

export async function writeEmail(person, ms = Date.now()) {
  const horse = person.horse || 'Your horse';
  try {
    const place = await findPlace(person.place);
    const d = await get(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&hourly=temperature_2m&temperature_unit=celsius&timezone=auto&past_days=1&forecast_days=3`);
    const now = new Date(ms + d.utc_offset_seconds * 1000).toISOString().slice(0, 16);
    const { rug, avg, low, reason } = tonight({ now, hours: d.hourly.time.map((time, i) => ({ time, temp: d.hourly.temperature_2m[i] })) },
      { ...LIMITS, ...person.limits }, { ...NIGHT, ...person.night });
    return {
      subject: `${horse}: ${rug.toLowerCase()} tonight`,
      text: `${rug} tonight.\n\n${place.name} averages ${deg(avg)} overnight. The coldest hour is ${deg(low)}.${reason}\n\nThis doesn't allow for rain, wind, clipping or shelter.\n\nWeather by Open-Meteo: https://open-meteo.com/`,
    };
  } catch (e) {
    console.error('No forecast for an email:', e.message);
    // Say so, rather than leave someone waiting for an email that never comes.
    return {
      subject: `${horse}: check tonight's rug yourself`,
      text: `The forecast for ${person.place} couldn't be worked out this evening, so please check the weather yourself.\n\nReason: ${e.message}`,
    };
  }
}

/** `send` takes { to, subject, text }. One failed email doesn't stop the others. */
export async function sendAll(people, send, ms) {
  const results = await Promise.allSettled(people.map(async p => send({ to: p.email, ...await writeEmail(p, ms) })));
  const failed = results.filter(r => r.status === 'rejected');
  failed.forEach(f => console.error('Email not sent:', f.reason?.code ?? 'unknown error'));
  return { sent: results.length - failed.length, failed: failed.length };
}
