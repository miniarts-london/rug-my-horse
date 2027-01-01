import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { GET } from '../api/warnings.mjs';
import * as app from '../mobile/src/warnings.ts';
import * as web from './warnings.mjs';

const item = (title, link = 'https://www.metoffice.gov.uk/weather/warnings-and-advice/uk-warnings#?date=2026-12-31&amp;id=1&amp;referrer=rss') =>
  `<item><title>${title}</title><link>${link}</link><description>${title}: Norfolk, Suffolk valid from 0100 Thu 31 Dec to 1600 Thu 31 Dec</description><guid isPermaLink="false">1</guid></item>`;
const feed = (...items) => `<?xml version="1.0"?><rss version="2.0"><channel><title>Met Office warnings for East of England</title>${items.join('\n')}</channel></rss>\n`;
const suffolk = { country: 'England', region: 'East of England', admin_district: 'West Suffolk' };

for (const [name, { readFeed, regionOf, WARNINGS_PAGE }] of Object.entries({ app, web })) {
  test(`${name}: keeps every warning and its wording, most serious first`, () => {
    const list = readFeed(feed(item('Yellow warning of rain, wind affecting East of England'), item('Red warning of snow &amp; ice affecting East of England'),
      item('Amber warning of fog affecting East of England'), item('<![CDATA[Purple warning of a new kind]]>')));
    assert.deepEqual(list.map(w => w.level), ['red', 'amber', 'yellow', '']);
    assert.equal(list[0].title, 'Red warning of snow & ice affecting East of England');
    assert.match(list[0].text, /: Norfolk, Suffolk valid from 0100 Thu 31 Dec to 1600 Thu 31 Dec$/);
    assert.match(list[0].link, /date=2026-12-31&id=1&referrer=rss$/);
  });
  test(`${name}: an empty feed has no warnings, but an error page or cut-off feed is an error`, () => {
    assert.deepEqual(readFeed(feed()), []);
    for (const bad of ['', '<html>Sorry</html>', feed(item('Red warning')).slice(0, -40)]) assert.throws(() => readFeed(bad));
  });
  test(`${name}: only links to the Met Office`, () => {
    for (const bad of ['javascript:alert(1)', 'https://example.com/', 'https://metoffice.gov.uk.example.com/', ''])
      assert.equal(readFeed(feed(item('Red warning', bad)))[0].link, WARNINGS_PAGE);
  });
  test(`${name}: finds the region, and nothing outside the UK`, () => {
    assert.equal(regionOf([suffolk]).code, 'ee');
    assert.equal(regionOf([{ country: 'Wales', region: null }]).code, 'wl');
    assert.equal(regionOf([{ country: 'Scotland', region: null, admin_district: 'Glasgow City' }]).code, 'st');
    for (const none of [null, [], [{ country: 'Channel Islands' }]]) assert.equal(regionOf(none), null);
    assert.throws(() => regionOf([{ country: 'Scotland', admin_district: 'Somewhere new' }]));
  });
}
test('the app and the web page use the same regions', () => {
  const regions = file => {
    const text = readFileSync(new URL(file, import.meta.url), 'utf8');
    return [...text.slice(text.indexOf('const REGIONS'), text.indexOf('const COUNTRIES')).matchAll(/'[^']*'/g)].join();
  };
  assert.ok(regions('./warnings.mjs').includes('Yorkshire'));
  assert.equal(regions('../mobile/src/warnings.ts'), regions('./warnings.mjs'));
});
test('the web address returns warnings, and says so when they cannot be checked', async t => {
  const call = q => GET(new Request('https://x.test/api/warnings' + q));
  const fetched = [];
  t.mock.method(console, 'error', () => {});
  const mock = t.mock.method(globalThis, 'fetch', async url => {
    fetched.push(url);
    return new Response(url.includes('postcodes.io') ? JSON.stringify({ result: [suffolk] }) : feed(item('Yellow warning of wind affecting East of England')));
  });
  const ok = await (await call('?lat=52.24467&lon=0.40418')).json();
  assert.equal(ok.region, 'East of England'); assert.equal(ok.warnings.length, 1);
  assert.match(fetched[0], /lat=52\.24&lon=0\.4&/); assert.match(fetched[1], /\/Region\/ee$/);
  mock.mock.mockImplementation(async () => new Response('Sorry', { status: 503 }));
  assert.equal((await call('?lat=52&lon=0')).status, 502);
  for (const bad of ['', '?lat=x&lon=0', '?lat=91&lon=0']) assert.equal((await call(bad)).status, 400);
});
