import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import * as StoreReview from 'expo-store-review';
import { useRef, useState, type ComponentRef } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { gbp, isSold, momentOf, profit } from '../lib/engine';
import { photoUri } from '../lib/photos';
import { useStore } from '../lib/store';
import { ShareCard } from '../ui/art';
import { Btn, Err, Screen } from '../ui/kit';
export default function Card() {
  const { id } = useLocalSearchParams<{ id: string }>(), { data } = useStore(), i = data.items.find((x) => x.id === id), ref = useRef<ComponentRef<typeof View>>(null), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false), [plain, setPlain] = useState(false), { width } = useWindowDimensions();
  if (!i || !isSold(i)) return <Screen modal title="That flip has gone" sub="It may have been deleted." />;
  const p = profit(i), photo = photoUri(i.photo), scale = Math.min(1, (width - 40) / 360);
  const share = async () => {
    setErr(null); setBusy(true);
    try {
      const uri = await captureRef(ref, { format: 'png', width: 1080, height: 1350, result: 'tmpfile' });
      await Sharing.shareAsync(uri.startsWith('file://') ? uri : `file://${uri}`, { mimeType: 'image/png', UTI: 'public.png' });
      // Asks for a rating at a happy moment. Apple decides whether it really shows.
      if (p > 0 && data.items.filter(isSold).length === 3 && await StoreReview.hasAction()) StoreReview.requestReview().catch(() => {});
    } catch { setErr('That didn’t share. Take a screenshot instead.'); } finally { setBusy(false); }
  };
  return (
    <Screen modal title={p >= 0 ? `${gbp(p)} profit` : `${gbp(-p)} loss`} sub="Your picture is ready to post.">
      <View style={{ height: 450 * scale, alignItems: 'center' }}><View style={{ width: 360, height: 450, transform: [{ scale }], transformOrigin: 'top center' }}><ShareCard ref={ref} item={i} {...momentOf(data.items, i.id)} photo={plain ? undefined : photo} /></View></View>
      <View style={{ gap: 10 }}>
        {Platform.OS === 'web' ? null : <Btn label={busy ? 'Getting it ready…' : 'Share it'} disabled={busy} onPress={share} />}
        {photo ? <Btn quiet label={plain ? 'Show the photo' : 'Hide the photo'} onPress={() => setPlain(!plain)} /> : null}
        <Btn quiet label="Back to the challenge" onPress={() => router.dismissTo('/')} />
      </View>
      <Err>{err}</Err>
    </Screen>
  );
}
