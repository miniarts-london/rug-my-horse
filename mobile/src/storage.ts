import AsyncStorage from '@react-native-async-storage/async-storage';
import { cleanForecast, cleanSettings } from './rug';
import type { Forecast, Settings } from './rug';
import type { Place } from './weather';

async function read(key: string): Promise<any> {
  try {
    return JSON.parse((await AsyncStorage.getItem(key)) ?? 'null');
  } catch {
    return null;
  }
}
// If saving fails the app still works; the choice just isn't remembered.
const write = (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});

export async function loadPlace(): Promise<Place | null> {
  const p = await read('place');
  return typeof p?.name === 'string' && Number.isFinite(p.lat) && Number.isFinite(p.lon)
    ? { name: p.name, area: typeof p.area === 'string' ? p.area : '', lat: p.lat, lon: p.lon,
        ...(typeof p.address === 'string' && { address: p.address }) } : null;
}
export const savePlace = (place: Place) => write('place', place);
// Only the chosen place's forecast is kept.
export const saveForecast = (place: Place, forecast: Forecast) => write('forecast', { lat: place.lat, lon: place.lon, ...forecast });
export async function loadForecast(place: Place): Promise<Forecast | null> {
  const f = await read('forecast');
  return f?.lat === place.lat && f?.lon === place.lon ? cleanForecast(f) : null;
}
export const loadSettings = async () => cleanSettings(await read('settings'));
export const saveSettings = (settings: Settings) => write('settings', settings);
