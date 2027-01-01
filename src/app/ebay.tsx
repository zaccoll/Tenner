import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { gbp, matchSales, nice, summary } from '../lib/engine';
import { connectEbay, disconnectEbay, ebayList, type EbayList } from '../lib/online';
import { useLive } from '../lib/live';
import { useStore } from '../lib/store';
import { Btn, buzz, Err, H, Link2, Note, Screen, T } from '../ui/kit';
export default function Ebay() {
  const ebayReady = useLive().ebay;
  const { data, set } = useStore(), [got, setSales] = useState<EbayList | null>(), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const run = useCallback(async (job?: () => Promise<unknown>) => {
    setBusy(true); setErr(null);
    try { if (job && (await job()) === false) return; setSales(await ebayList()); if (job) buzz(); }
    catch (e) { if ((e as Error).message === 'reconnect') { setSales(null); setErr('eBay needs you to sign in again.'); } else setErr('eBay didn’t answer. Check your signal and try again.'); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { if (ebayReady) run(); }, [run, ebayReady]);
  if (!ebayReady) return <Screen modal title="Your eBay sales" sub="The eBay connection isn’t switched on yet." />;
  if (got === undefined) return <Screen modal title="Your eBay sales" sub={err ? undefined : 'Loading…'}><Err>{err}</Err>{err ? <Btn label="Try again" onPress={() => run()} /> : null}</Screen>;
  if (got === null) return (
    <Screen modal title="Connect eBay" sub="Your sales come in by themselves, with eBay’s fees worked out.">
      <T>You sign in on eBay’s own page, so Tenner never sees your password. It can read what you’ve bought and sold, but it can’t list, buy or change anything.</T><T>It also gets you on the eBay checked leaderboard, where nobody can make up their prices.</T>
      <Err>{err}</Err><Btn label={busy ? 'Connecting…' : 'Connect eBay'} disabled={busy} onPress={() => run(connectEbay)} />
    </Screen>
  );
  const list = matchSales(data.items, got.sales, data.notMine), cash = summary(data.items).cash, used = new Set([...data.notMine, ...data.items.map((i) => i.buyRef)]);
  const buys = got.buys.filter((b) => !used.has(b.ref)).sort((a, b) => b.on.localeCompare(a.on)).slice(0, 20);
  return (
    <Screen modal title="Your eBay" sub={list.length ? 'Which of your flips was each sale?' : 'Your sales are up to date.'}>
      {list.map(({ sale, could, sure }) => <Note key={sale.ref}><H>{gbp(sale.price)}</H><T>{sale.title}</T><T dim>Sold {nice(sale.on)}{sale.fees ? `, eBay took ${gbp(sale.fees)}` : ''}</T>
        {could.length ? could.map((i, n) => <Btn key={i.id} quiet={!(sure && n === 0)} label={i.name} sub={`Paid ${gbp(i.cost)}`} onPress={() => router.push({ pathname: '/sell', params: { id: i.id, price: String(sale.price), fees: String(sale.fees), on: sale.on, ref: sale.ref } })} />) : <T bold>Nothing you’re waiting to sell matches this one.</T>}
        <Link2 label="Not part of the challenge" onPress={() => set({ notMine: [...data.notMine, sale.ref] })} /></Note>)}
      {buys.length ? <View style={{ gap: 12 }}><H>Things you bought</H><T dim>Add one to the challenge and eBay can check what you paid.</T>{buys.map((b) => <Note key={b.ref}><T bold>{b.title}</T><T dim>{`Paid ${gbp(b.price)} with postage, ${nice(b.on)}`}</T>{b.price <= cash ? <Btn quiet label="Add to the challenge" onPress={() => router.push({ pathname: '/buy', params: { name: b.title.slice(0, 60), cost: String(b.price), on: b.on, ref: b.ref } })} /> : <T>That’s more than you’ve got in your pot.</T>}<Link2 label="Hide it" onPress={() => set({ notMine: [...data.notMine, b.ref] })} /></Note>)}</View> : null}
      <Err>{err}</Err>
      <View style={{ gap: 10 }}><Btn quiet label={busy ? 'Checking…' : 'Check again'} disabled={busy} onPress={() => run()} /><Btn quiet label="Disconnect eBay" disabled={busy} onPress={() => Alert.alert('Disconnect eBay?', 'The flips you’ve already logged stay.', [{ text: 'Keep it', style: 'cancel' }, { text: 'Disconnect', style: 'destructive', onPress: () => run(disconnectEbay) }])} /></View>
      <T dim style={{ fontSize: 14 }}>eBay shares the last 90 days, in pounds only.</T>
    </Screen>
  );
}
