import { LilitaOne_400Regular } from '@expo-google-fonts/lilita-one';
import { Rubik_400Regular, Rubik_500Medium, Rubik_700Bold } from '@expo-google-fonts/rubik';
import { useFonts } from 'expo-font';
import { Redirect, Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { scores } from '../lib/engine';
import { askLive, checkFlips, online, sendScore } from '../lib/online';
import { loadLive, useLive } from '../lib/live';
import { PayProvider } from '../lib/pay';
import { StoreProvider, useStore } from '../lib/store';
import { useColours } from '../ui/kit';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Shell() {
  const ebayReady = useLive().ebay;
  const { data, ready, set } = useStore(), c = useColours(), path = usePathname();
  const [fonts, fontError] = useFonts({ LilitaOne_400Regular, Rubik_400Regular, Rubik_500Medium, Rubik_700Bold }), go = ready && (fonts || !!fontError);
  const score = JSON.stringify(scores(data.items));
  useEffect(() => { if (go) SplashScreen.hideAsync().catch(() => {}); }, [go]);
  useEffect(() => { if (online) loadLive(askLive).catch(() => {}); }, []);
  // Keeps your place in the race up to date. Waits a moment so quick edits send once.
  useEffect(() => { if (!online || !ready) return; const t = setTimeout(() => sendScore(JSON.parse(score)).catch(() => {}), 1500); return () => clearTimeout(t); }, [score, ready]);
  // Has eBay confirm the real prices when the app opens and whenever an eBay flip is added.
  const claims = JSON.stringify(data.items.flatMap((i) => (i.sold?.ref ? [{ sale: i.sold.ref, buy: i.buyRef }] : [])));
  useEffect(() => { if (!ebayReady || !ready) return; const t = setTimeout(() => checkFlips(JSON.parse(claims)).then((l) => { if (l) set({ checked: l }); }).catch(() => {}), 3000); return () => clearTimeout(t); }, [claims, ready, ebayReady]);
  if (!go) return null;
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, presentation: 'modal' }}>
        <Stack.Screen name="(tabs)" options={{ presentation: 'card' }} />
        <Stack.Screen name="welcome" options={{ presentation: 'card', animation: 'fade' }} />
      </Stack>
      {!data.welcomed && path !== '/welcome' ? <Redirect href="/welcome" /> : null}
    </>
  );
}
export default function Layout() { return <StoreProvider><PayProvider><Shell /></PayProvider></StoreProvider>; }
