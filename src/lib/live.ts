// Switches kept on the server, so eBay and payments can be turned on without a new build. Uses the last ones seen if there's no signal.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { EBAY_ON, PRIVACY_URL, REVENUECAT_KEY } from './config';
import { readSettings, type Live } from './settings';

const SAVED = 'tenner.live.v1', built: Live = { ebay: EBAY_ON, revenueCat: REVENUECAT_KEY, privacy: PRIVACY_URL };
let now = built, loaded = false;
const heard = new Set<() => void>();
const use = (next: Live) => { if (JSON.stringify(next) !== JSON.stringify(now)) { now = next; heard.forEach((f) => f()); } };
/** Called once when the app opens. */
export async function loadLive(ask: () => Promise<{ key: string; value: string }[]>) {
  if (loaded) return; loaded = true;
  const old = await AsyncStorage.getItem(SAVED).catch(() => null);
  if (old) try { use(readSettings(JSON.parse(old), built)); } catch { /* ask the server instead */ }
  const rows = await ask();
  use(readSettings(rows, built)); await AsyncStorage.setItem(SAVED, JSON.stringify(rows));
}
export const useLive = () => useSyncExternalStore((f) => { heard.add(f); return () => { heard.delete(f); }; }, () => now, () => now);
