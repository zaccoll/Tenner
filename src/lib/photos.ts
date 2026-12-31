// Photos live in the app's own folder. Only the file name is saved, because iOS changes the folder's path on updates.
import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

const folder = () => { const d = new Directory(Paths.document, 'photos'); if (!d.exists) d.create({ intermediates: true }); return d; };
export type Got = { uri: string } | { denied: true } | null;

export async function pickPhoto(from: 'camera' | 'library'): Promise<Got> {
  if (from === 'camera') {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) return { denied: true };
  }
  const o: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
  const r = from === 'camera' ? await ImagePicker.launchCameraAsync(o) : await ImagePicker.launchImageLibraryAsync(o);
  return r.canceled || !r.assets[0] ? null : { uri: r.assets[0].uri };
}
/** Shrinks the photo, keeps a copy in the app and returns its file name. */
export async function keepPhoto(uri: string): Promise<string> {
  const img = await ImageManipulator.manipulate(uri).resize({ width: 1080 }).renderAsync();
  const out = await img.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  const name = `${Crypto.randomUUID()}.jpg`;
  await new File(out.uri).copy(new File(folder(), name));
  return name;
}
export function photoUri(name?: string) {
  if (!name || Platform.OS === 'web') return undefined;
  const f = new File(Paths.document, 'photos', name);
  return f.exists ? f.uri : undefined;
}
export function deletePhoto(name?: string) {
  if (!name || Platform.OS === 'web') return;
  try { const f = new File(Paths.document, 'photos', name); if (f.exists) f.delete(); } catch { /* a leftover photo does no harm */ }
}
