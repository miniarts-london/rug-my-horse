import assert from 'node:assert/strict';
import { test } from 'node:test';
import { directionsUrl } from './maps.ts';
import { DEFAULTS, addDays, average, cleanForecast, cleanSettings, coldHours, coldReason, deg, localNow, makeRugs, nightHours, pickRug } from './rug.ts';
import type { Hour } from './rug.ts';

const rugs = makeRugs(DEFAULTS.limits);
const temps = (...t: number[]): Hour[] => t.map(temp => ({ time: '', temp }));
const days = (first: string, count: number): Hour[] =>
  Array.from({ length: count * 24 }, (_, i) => ({
    time: `${addDays(first, Math.floor(i / 24))}T${String(i % 24).padStart(2, '0')}:00`, temp: i,
  }));
const span = (now: string, night = DEFAULTS.night) => {
  const list = nightHours({ now, hours: days('2026-02-27', 4) }, night);
  return [list[0].time, list.at(-1)!.time, list.length];
};

test('before the end hour, still last night', () =>
  assert.deepEqual(span('2026-02-28T07:59'), ['2026-02-27T18:00', '2026-02-28T07:00', 14]));
test('from the end hour, the coming night, across a month end', () =>
  assert.deepEqual(span('2026-02-28T08:00'), ['2026-02-28T18:00', '2026-03-01T07:00', 14]));
test('custom night hours', () =>
  assert.deepEqual(span('2026-02-28T12:00', { start: 23, end: 4 }), ['2026-02-28T23:00', '2026-03-01T03:00', 5]));
test('a saved forecast moves on to the right night, then runs out', () => {
  const at = (iso: string) => nightHours({ now: localNow(3600, Date.parse(iso)), hours: days('2026-02-27', 4) }, DEFAULTS.night)[0].time;
  assert.equal(at('2026-02-28T06:59Z'), '2026-02-27T18:00');
  assert.equal(at('2026-02-28T07:00Z'), '2026-02-28T18:00');
  assert.equal(at('2026-03-01T12:00Z'), '2026-03-01T18:00');
  assert.throws(() => at('2026-03-03T12:00Z'));
});
test('damaged saved forecasts are ignored', () => {
  assert.equal(cleanForecast(null), null);
  assert.equal(cleanForecast({ offset: 0, savedAt: 1, hours: [null] }), null);
  assert.ok(cleanForecast({ offset: 0, savedAt: 1, hours: [{ time: 'x', temp: 1 }] }));
});
test('incomplete forecasts are rejected', () => {
  assert.throws(() => nightHours({ now: '2026-02-28T12:00', hours: [] }, DEFAULTS.night));
  const hours = days('2026-02-28', 2).map((h, i) => (i === 20 ? { ...h, temp: null as any } : h));
  assert.throws(() => nightHours({ now: '2026-02-28T12:00', hours }, DEFAULTS.night));
});
test('an average on a limit gets the lighter rug', () => {
  const name = (avg: number) => pickRug(avg, rugs, 0).name;
  assert.deepEqual([15, 14.9, 10, 9.9, 5, 4.9, 0, -0.1].map(name),
    ['No rug', 'Fleece', 'Fleece', 'Light weight', 'Light weight', 'Mid weight', 'Mid weight', 'Heavy weight']);
});
test('rounding agrees with the figure shown and never gives -0', () => {
  assert.ok(Object.is(average(temps(-0.04)), 0));
  assert.equal(deg(-0.04), '0.0');
  assert.equal(pickRug(average(temps(9.96)), rugs, 0).name, 'Fleece');
});
test('5 hours at 1°C or below means heavy weight, even with a mild average', () => {
  const pick = (...t: number[]) => { const list = temps(...t), avg = average(list), cold = coldHours(list); return [pickRug(avg, rugs, cold).name, coldReason(avg, rugs, cold)]; };
  assert.deepEqual(pick(1, 1, 9, 9, 9, 1, 1, 1.04), ['Heavy weight', ' It is 1°C or below for 5 hours, so use the heavy weight.']);
  assert.deepEqual(pick(1, 1, 9, 9, 9, 1, 1, 1.1), ['Mid weight', '']);
  assert.deepEqual(pick(-3, -3, -3, -3, -3), ['Heavy weight', '']); // the average already says so
});
test('default labels', () =>
  assert.deepEqual(rugs.map(r => r.range), ['15°C and above', '10 to 15°C', '5 to 10°C', '0 to 5°C', 'Below 0°C']));
test('custom limits change the rug and labels', () => {
  const mine = makeRugs({ none: 18, fleece: 12, light: 6, mid: -2 });
  assert.equal(pickRug(-1, mine, 0).name, 'Mid weight');
  assert.deepEqual(mine.map(r => r.range), ['18°C and above', '12 to 18°C', '6 to 12°C', '−2 to 6°C', 'Below −2°C']);
});
test('bad saved settings fall back to defaults', () => {
  assert.deepEqual(cleanSettings(null), DEFAULTS);
  assert.deepEqual(cleanSettings({ limits: { none: 15, fleece: 1, light: 5, mid: 0 }, night: { start: 2, end: 8 } }), DEFAULTS);
  const good = { limits: { none: 18, fleece: 12, light: 6, mid: -2 }, night: { start: 20, end: 7 }, reminder: { on: true, hour: 16, minute: 30 }, horseName: 'Bella', horsePhoto: 'horse-1.jpg' };
  assert.deepEqual(cleanSettings(good), good);
  assert.deepEqual(cleanSettings({ limits: { fleece: 17, light: 6, mid: -2 } }).limits, { none: 18, fleece: 17, light: 6, mid: -2 });
});
test('directions link keeps the sign of each coordinate', () =>
  assert.equal(directionsUrl({ name: 'Sydney', lat: -33.87, lon: 151.21 }),
    'https://www.google.com/maps/dir/?api=1&destination=-33.87%2C151.21&dir_action=navigate'));
test('directions go to the address, with its town added once', () => {
  const to = (address: string) => new URL(directionsUrl({ name: 'Exning', lat: 52.27, lon: 0.37, address })).searchParams.get('destination');
  assert.equal(to('1 Oak & Ash Lane'), '1 Oak & Ash Lane, Exning');
  assert.equal(to('1 Oak Lane, exning, CB8 7AA'), '1 Oak Lane, exning, CB8 7AA');
});
