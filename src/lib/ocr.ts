// Reads words from a picture: prices on screenshots and brands on labels. It happens on the phone, so the picture is never uploaded.
import { pricesFrom } from './engine';
export async function readText(uri: string) {
  // Loaded here, not at the top, because Expo Go doesn't include it and would crash on opening.
  const { extractTextFromImage, isSupported } = await import('expo-text-extractor');
  if (!isSupported) throw new Error('not supported');
  return await extractTextFromImage(uri);
}
export const readPrices = async (uri: string) => pricesFrom(await readText(uri));
