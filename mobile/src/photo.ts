import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

// Settings hold only the file name, because iOS can move the app's folder when the app updates.
export const photoUri = (name: string) => new File(Paths.document, name).uri;

/** Lets the user choose and crop a photo, and keeps a copy in the app. Null if they cancel. */
export async function choosePhoto(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
  if (result.canceled) return null;
  const name = `horse-${Date.now()}.jpg`; // a new name each time, so an old picture is never shown from memory
  await new File(result.assets[0].uri).copy(new File(Paths.document, name));
  return name;
}

export function deletePhoto(name: string) {
  try { new File(Paths.document, name).delete(); } catch {} // already gone
}
