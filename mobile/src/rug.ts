// Pure rug logic, ported from ../../index.html. No React Native imports, so Node can test it.
export type Hour = { time: string; temp: number };
/** `offset` is the location's seconds from UTC; `savedAt` is when it was downloaded (ms). */
export type Forecast = { offset: number; savedAt: number; hours: Hour[] };
export type Night = { start: number; end: number };
/** Lowest average, in °C, for each option; `none` means no rug. Heavy weight covers everything below `mid`. */
export type Limits = { none: number; fleece: number; light: number; mid: number };
export type Settings = { limits: Limits; night: Night; reminder: { on: boolean; hour: number; minute: number }; horseName: string; /** File name in the app's folder. */ horsePhoto: string | null };
export type Rug = { name: string; min: number; range: string; /** Missing when the horse needs no rug. */ colour?: string; quilt: number };

export const DEFAULTS: Settings = {
  limits: { none: 15, fleece: 10, light: 5, mid: 0 },
  night: { start: 18, end: 8 },
  reminder: { on: false, hour: 17, minute: 0 },
  horseName: '',
  horsePhoto: null,
};
export const NAME_LENGTH = 30;
export const LIMIT_RANGE = { min: -20, max: 30 };
// These always cross midnight, which nightHours relies on.
export const START_RANGE = { min: 15, max: 23 };
export const END_RANGE = { min: 4, max: 11 };

const signed = (n: number) => String(n).replace('-', '−');

// Warmest first. An average exactly on a limit gets the lighter rug.
export function makeRugs({ none, fleece, light, mid }: Limits): Rug[] {
  return [
    { name: 'No rug', min: none, range: `${signed(none)}°C and above`, quilt: 0 },
    { name: 'Fleece', min: fleece, range: `${signed(fleece)} to ${signed(none)}°C`, colour: '#e4d3b0', quilt: 0 },
    { name: 'Light weight', min: light, range: `${signed(light)} to ${signed(fleece)}°C`, colour: '#6fb7d6', quilt: 0 },
    { name: 'Mid weight', min: mid, range: `${signed(mid)} to ${signed(light)}°C`, colour: '#8e1f3f', quilt: 0.6 },
    { name: 'Heavy weight', min: -Infinity, range: `Below ${signed(mid)}°C`, colour: '#40549f', quilt: 1 },
  ];
}

export const addDays = (day: string, n: number) =>
  new Date(Date.parse(day + 'T00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const hh = (h: number) => String(h).padStart(2, '0') + ':00';

/** 'YYYY-MM-DDTHH:MM' at the location, so a saved forecast still finds the right night. */
export const localNow = (offset: number, ms: number) => new Date(ms + offset * 1000).toISOString().slice(0, 16);

// Before the night's end hour we are still in the night that began yesterday.
export function nightHours({ now, hours }: { now: string; hours: Hour[] }, night: Night): Hour[] {
  const today = now.slice(0, 10);
  const first = +now.slice(11, 13) < night.end ? addDays(today, -1) : today;
  const from = `${first}T${hh(night.start)}`;
  const to = `${addDays(first, 1)}T${hh(night.end)}`;
  const list = hours.filter(h => h.time >= from && h.time < to);
  if (!list.length || list.some(h => !Number.isFinite(h.temp))) throw new Error('Forecast is incomplete');
  return list;
}

const tenth = (n: number) => Math.round(n * 10) / 10 || 0; // `|| 0` turns -0 into 0
// Rounded to 0.1 before picking, so the rug always agrees with the figure shown.
export const average = (list: Hour[]) => tenth(list.reduce((s, h) => s + h.temp, 0) / list.length);
export const deg = (t: number) => tenth(t).toFixed(1);
// A long cold spell needs the heavy rug, however mild the rest of the night is. The hours needn't be in a row.
export const COLD = { temp: 1, hours: 5 };
export const coldHours = (list: Hour[]) => list.filter(h => tenth(h.temp) <= COLD.temp).length;
export const pickRug = (avg: number, rugs: Rug[], cold: number) =>
  cold >= COLD.hours ? rugs.at(-1)! : rugs.find(r => avg >= r.min)!;
/** Why the rug is heavier than the average suggests, or '' if it isn't. */
export const coldReason = (avg: number, rugs: Rug[], cold: number) =>
  pickRug(avg, rugs, cold) === pickRug(avg, rugs, 0) ? '' : ` It is ${COLD.temp}°C or below for ${cold} hours, so use the heavy weight.`;

const pad = (n: number) => String(n).padStart(2, '0');
/** The phone's own time, such as "Mon 28 Dec, 12:34". */
export function savedLabel(ms: number): string {
  const d = new Date(ms);
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
  return `${day} ${d.getDate()} ${month}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** A saved forecast, or null if it is missing or damaged. */
export const cleanForecast = (f: any): Forecast | null =>
  Number.isFinite(f?.offset) && Number.isFinite(f?.savedAt) && Array.isArray(f?.hours) && f.hours.every((h: any) => typeof h?.time === 'string')
    ? { offset: f.offset, savedAt: f.savedAt, hours: f.hours } : null;

const whole = (v: unknown, min: number, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

/** Saved settings, or the default for any group that is missing or invalid. */
export function cleanSettings(raw: any): Settings {
  const l = raw?.limits, n = raw?.night, r = raw?.reminder;
  // Settings saved before "No rug" existed keep their other limits.
  const none = l?.none ?? Math.min(LIMIT_RANGE.max, Math.max(DEFAULTS.limits.none, l?.fleece + 1));
  const limitOk = (v: unknown) => whole(v, LIMIT_RANGE.min, LIMIT_RANGE.max);
  return {
    limits: limitOk(none) && limitOk(l?.fleece) && limitOk(l?.light) && limitOk(l?.mid) && none > l.fleece && l.fleece > l.light && l.light > l.mid
      ? { none, fleece: l.fleece, light: l.light, mid: l.mid } : DEFAULTS.limits,
    night: whole(n?.start, START_RANGE.min, START_RANGE.max) && whole(n?.end, END_RANGE.min, END_RANGE.max)
      ? { start: n.start, end: n.end } : DEFAULTS.night,
    reminder: typeof r?.on === 'boolean' && whole(r.hour, 0, 23) && whole(r.minute, 0, 59)
      ? { on: r.on, hour: r.hour, minute: r.minute } : DEFAULTS.reminder,
    horseName: typeof raw?.horseName === 'string' ? raw.horseName.slice(0, NAME_LENGTH) : '',
    horsePhoto: typeof raw?.horsePhoto === 'string' ? raw.horsePhoto : null,
  };
}
