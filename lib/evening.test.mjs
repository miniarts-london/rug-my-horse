import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GET } from '../api/evening.mjs';
import { GET as reminder } from '../api/reminder.mjs';
import { average, coldHours, coldReason, DEFAULTS, makeRugs, nightHours, pickRug } from '../mobile/src/rug.ts';
import { sendAll, tonight, ukHour, writeEmail } from './evening.mjs';

const hours = temp => Array.from({ length: 72 }, (_, i) => ({ time: new Date(Date.UTC(2026, 11, 27, i)).toISOString().slice(0, 16), temp: temp + Math.sin(i) }));

test('picks the same rug as the app', () => {
  for (let t = -6; t < 20; t += 0.25) for (const now of ['2026-12-28T17:00', '2026-12-28T07:59']) {
    const list = nightHours({ now, hours: hours(t) }, DEFAULTS.night), avg = average(list), cold = coldHours(list), rugs = makeRugs(DEFAULTS.limits);
    assert.deepEqual(tonight({ now, hours: hours(t) }), { rug: pickRug(avg, rugs, cold).name, avg, low: Math.min(...list.map(h => h.temp)), reason: coldReason(avg, rugs, cold) });
  }
});
test('exactly one of the two runs is at 5 pm in the UK, winter and summer', () => {
  for (const day of ['2026-12-28', '2026-07-01', '2027-03-28', '2027-10-31'])
    for (const min of ['00', '59'])
      assert.equal(['16', '17'].filter(h => ukHour(Date.parse(`${day}T${h}:${min}:00Z`)) === 17).length, 1, day);
});
test('one failed email does not stop the others, and a failed forecast still sends', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });
  t.mock.method(console, 'error', () => {});
  const got = [];
  const r = await sendAll([{ email: 'a', place: 'X' }, { email: 'b', place: 'X', horse: 'Bella' }], async m => { if (m.to === 'a') throw new Error('no'); got.push(m); });
  assert.deepEqual(r, { sent: 1, failed: 1 });
  assert.equal(got[0].subject, "Bella: check tonight's rug yourself");
});
test('refuses callers without the secret', async () => {
  const call = (auth, q = '') => GET(new Request('https://x.test/api/evening' + q, { headers: auth ? { authorization: auth } : {} }));
  delete process.env.CRON_SECRET;
  assert.equal((await call('Bearer undefined')).status, 401);
  process.env.CRON_SECRET = 's3cret';
  assert.equal((await call()).status, 401);
  assert.equal((await call('Bearer wrong', '?test')).status, 401);
  assert.equal((await call('Bearer s3cret', '?test')).status, 500); // allowed in, but nothing is set up
});
test('calendar reminder repeats daily, crosses midnight, and rejects bad times', async () => {
  const get = start => reminder(new Request('https://x.test/api/reminder?start=' + encodeURIComponent(start)));
  const text = await get('20261231T235500').text();
  assert.match(text, /DTSTART:20261231T235500\r\nDTEND:20270101T000500\r\nRRULE:FREQ=DAILY\r\n/);
  for (const bad of ['', '20261331T170000', '20260230T170000', '20261230T170000\r\nX:1']) assert.equal(get(bad).status, 400);
});
