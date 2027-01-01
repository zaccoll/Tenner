// One place for buying, so every paywall says and does the same thing.
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { TERMS_URL } from '../lib/config';
import { useLive } from '../lib/live';
import { usePay, type Product } from '../lib/pay';
import { Btn, buzz, Err, Link2, T } from './kit';
export function BuyButtons({ list, renews }: { list: { p: Product; label: (price: string) => string; sub?: string; quiet?: boolean }[]; renews?: boolean }) {
  const pay = usePay(), { privacy } = useLive(), [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null);
  const run = async (job: () => ReturnType<typeof pay.buy>, none: string) => { setBusy(true); setMsg(null); const r = await job(); setBusy(false); if (r === 'ok') buzz(); setMsg({ ok: null, cancelled: null, pending: 'Waiting for approval. It’ll unlock by itself once that’s done.', failed: none, off: 'Buying isn’t available right now. Try again later.' }[r]); };
  if (!pay.live && !pay.testing) return <T bold>These aren’t on sale yet. Coming soon.</T>;
  return (
    <View style={{ gap: 10 }}>
      {pay.testing ? <T dim>Test version: tapping these unlocks them for free.</T> : null}
      {list.map((x) => <Btn key={x.p} quiet={x.quiet} disabled={busy} label={x.label(pay.price(x.p))} sub={x.sub} onPress={() => run(() => pay.buy(x.p), 'That didn’t go through. You haven’t been charged for anything that didn’t unlock.')} />)}
      <Err>{msg}</Err>
      {renews ? <T dim style={{ fontSize: 14, lineHeight: 19 }}>Renews by itself until you cancel. Cancel at least a day before it renews, in your Apple account’s subscriptions.</T> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18 }}><Link2 label="Restore purchases" onPress={() => run(pay.restore, 'Nothing to restore on this Apple account.')} /><Link2 label="Terms" onPress={() => Linking.openURL(TERMS_URL)} />{privacy ? <Link2 label="Privacy" onPress={() => Linking.openURL(privacy)} /> : null}</View>
    </View>
  );
}
