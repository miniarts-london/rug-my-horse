import AsyncStorage from '@react-native-async-storage/async-storage';
import { cleanSettings } from './rug';
import type { Settings } from './rug';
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
    ? { name: p.name, area: typeof p.area === 'string' ? p.area : '', lat: p.lat, lon: p.lon } : null;
}
export const savePlace = (place: Place) => write('place', place);
export const loadSettings = async () => cleanSettings(await read('settings'));
export const saveSettings = (settings: Settings) => write('settings', settings);
