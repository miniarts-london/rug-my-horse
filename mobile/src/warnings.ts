// Official Met Office warnings, from its public RSS feeds. Each feed covers one UK region.
// Its terms: show the wording unchanged and link straight to the Met Office. https://weather.metoffice.gov.uk/guides/rss
// The web page has the same code in ../../lib/warnings.mjs, whose tests check they agree. No React Native imports, so Node can test it.
export const WARNINGS_PAGE = 'https://weather.metoffice.gov.uk/warnings-and-advice/uk-warnings';
const FEED = 'https://weather.metoffice.gov.uk/public/data/PWSCache/WarningsRSS/Region/';

export type Warning = { title: string; text: string; link: string; level: string };
export type Warnings = { region: string | null; warnings: Warning[] };
type Region = { code: string; name: string };

const REGIONS: Record<string, Region> = {
  'North East': { code: 'ne', name: 'North East England' },
  'North West': { code: 'nw', name: 'North West England' },
  'Yorkshire and The Humber': { code: 'yh', name: 'Yorkshire & Humber' },
  'East Midlands': { code: 'em', name: 'East Midlands' },
  'West Midlands': { code: 'wm', name: 'West Midlands' },
  'East of England': { code: 'ee', name: 'East of England' },
  'London': { code: 'se', name: 'London & South East England' },
  'South East': { code: 'se', name: 'London & South East England' },
  'South West': { code: 'sw', name: 'South West England' },
  'Wales': { code: 'wl', name: 'Wales' },
  'Northern Ireland': { code: 'ni', name: 'Northern Ireland' },
};
// Scotland has six feeds, grouped here by council area.
const SCOTLAND: (Region & { areas: string[] })[] = [
  { code: 'os', name: 'Orkney & Shetland', areas: ['Orkney Islands', 'Shetland Islands'] },
  { code: 'he', name: 'Highlands & Eilean Siar', areas: ['Highland', 'Na h-Eileanan Siar'] },
  { code: 'gr', name: 'Grampian', areas: ['Aberdeen City', 'Aberdeenshire', 'Moray'] },
  { code: 'ta', name: 'Central, Tayside & Fife', areas: ['Angus', 'Clackmannanshire', 'Dundee City', 'Falkirk', 'Fife', 'Perth and Kinross', 'Stirling'] },
  { code: 'dg', name: 'SW Scotland, Lothian Borders', areas: ['City of Edinburgh', 'Dumfries and Galloway', 'East Lothian', 'Midlothian', 'Scottish Borders', 'West Lothian'] },
  { code: 'st', name: 'Strathclyde', areas: ['Argyll and Bute', 'East Ayrshire', 'East Dunbartonshire', 'East Renfrewshire', 'Glasgow City', 'Inverclyde',
    'North Ayrshire', 'North Lanarkshire', 'Renfrewshire', 'South Ayrshire', 'South Lanarkshire', 'West Dunbartonshire'] },
];
const COUNTRIES = ['England', 'Scotland', 'Wales', 'Northern Ireland'];

/** `places` is what postcodes.io found nearby. Null outside the UK. Throws if a UK place can't be matched to a feed. */
export function regionOf(places: any): Region | null {
  const p = places?.[0];
  if (!p || !COUNTRIES.includes(p.country)) return null;
  const found = p.country === 'Scotland' ? SCOTLAND.find(r => r.areas.includes(p.admin_district))
    : REGIONS[p.country === 'England' ? p.region : p.country];
  if (!found) throw new Error('Unknown region');
  return { code: found.code, name: found.name };
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s: string) => s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec, hex, name) =>
  dec ? String.fromCodePoint(+dec) : hex ? String.fromCodePoint(parseInt(hex, 16)) : ENTITIES[name] ?? all);
const LEVELS = ['red', 'amber', 'yellow'];

/** Every warning in the feed, most serious first. Throws if the text isn't a feed, so an error page never reads as "no warnings". */
export function readFeed(xml: string): Warning[] {
  if (!/<channel[\s>]/.test(xml) || !/<\/rss>\s*$/.test(xml)) throw new Error('Not a warnings feed');
  const warnings = (xml.match(/<item[\s>][\s\S]*?<\/item>/g) ?? []).map(item => {
    const field = (tag: string) => {
      const text = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(item)?.[1].trim() ?? '';
      const raw = /^<!\[CDATA\[([\s\S]*)\]\]>$/.exec(text);
      return raw ? raw[1].trim() : decode(text);
    };
    const title = field('title'), link = field('link');
    if (!title) throw new Error('Unreadable warning');
    return {
      title, text: field('description'),
      link: /^https:\/\/([\w-]+\.)*metoffice\.gov\.uk\//.test(link) ? link : WARNINGS_PAGE,
      level: LEVELS.find(l => title.toLowerCase().startsWith(l)) ?? '',
    };
  });
  const rank = (w: Warning) => (LEVELS.indexOf(w.level) + LEVELS.length + 1) % (LEVELS.length + 1);
  return warnings.sort((a, b) => rank(a) - rank(b));
}

async function get(url: string): Promise<string> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 15000);
  try {
    const r = await fetch(url, { signal: abort.signal });
    if (!r.ok) throw new Error('Warnings service returned ' + r.status);
    return await r.text();
  } finally {
    clearTimeout(timer);
  }
}

/** `region` is null outside the UK. Throws if the warnings can't be checked. */
export async function warningsFor(lat: number, lon: number): Promise<Warnings> {
  const round = (n: number) => Math.round(n * 100) / 100; // about 1 km
  const near = JSON.parse(await get(`https://api.postcodes.io/postcodes?lat=${round(lat)}&lon=${round(lon)}&widesearch=true`));
  const region = regionOf(near.result);
  return { region: region?.name ?? null, warnings: region ? readFeed(await get(FEED + region.code)) : [] };
}
