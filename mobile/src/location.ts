import * as Location from 'expo-location';
import type { Place } from './weather';

export class LocationRefused extends Error {}

const round = (n: number) => Math.round(n * 100) / 100; // about 1 km, plenty for a forecast

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Timed out')), ms); });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

export async function currentPlace(): Promise<Place> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new LocationRefused();
  const recent = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000, requiredAccuracy: 3000 });
  const { coords } = recent ?? await withTimeout(
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 20000);
  const lat = round(coords.latitude), lon = round(coords.longitude);
  let name = 'Current location', area = '';
  try {
    // The phone's own geocoder. The forecast only needs the coordinates, so a failure here is fine.
    const [a] = await withTimeout(Location.reverseGeocodeAsync({ latitude: lat, longitude: lon }), 8000);
    if (a) {
      name = a.city || a.district || a.subregion || name;
      area = [a.subregion, a.region, a.country].filter((x, i, all) => x && x !== name && all.indexOf(x) === i).join(', ');
    }
  } catch {}
  return { name, area, lat, lon };
}
