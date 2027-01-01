import { warningsFor } from '../lib/warnings.mjs';

// The web page asks here because browsers can't read the Met Office feeds directly.
export async function GET(request) {
  const q = new URL(request.url).searchParams, lat = parseFloat(q.get('lat')), lon = parseFloat(q.get('lon'));
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return Response.json({ error: 'Bad location' }, { status: 400 });
  try {
    // Shared for 5 minutes, so lots of visitors don't mean lots of requests to the Met Office.
    return Response.json(await warningsFor(lat, lon), { headers: { 'cache-control': 'public, max-age=0, s-maxage=300' } });
  } catch (e) {
    console.error('Warnings not checked:', e.message);
    return Response.json({ error: "Couldn't check the warnings" }, { status: 502, headers: { 'cache-control': 'no-store' } });
  }
}
