import { router } from 'expo-router';
import { View } from 'react-native';
import { gbp, nice, profit, r2, START, summary } from '../../lib/engine';
import { useStore } from '../../lib/store';
import { StockList, Thumb } from '../../ui/bits';
import { Btn, H, Link2, Row, Screen, T, useColours } from '../../ui/kit';
export default function Flips() {
  const { data } = useStore(), c = useColours(), s = summary(data.items), t = r2(s.pot - START), l = [...s.sold].sort((a, b) => (a.sold.on === b.sold.on ? b.sold.at - a.sold.at : a.sold.on < b.sold.on ? 1 : -1));
  return (
    <Screen title={l.length ? `${gbp(Math.abs(t))} ${t < 0 ? 'down' : 'profit'} so far` : 'No sales yet'} sub={l.length ? `From ${l.length} ${l.length === 1 ? 'sale' : 'sales'}, after postage and fees.` : 'Your finished flips show up here.'}>
      {l.length ? <Btn quiet label="Stats and badges" onPress={() => router.push('/stats')} /> : null}
      {l.length ? <View style={{ gap: 10 }}><H>Sold</H><View>{l.map((i) => { const p = profit(i); return <Row key={i.id} left={<Thumb name={i.photo} />} title={i.name} sub={`${gbp(i.cost)} to ${gbp(i.sold.price)}, ${nice(i.sold.on)}${data.checked.includes(i.sold.ref ?? '') ? '. eBay checked' : ''}`} onPress={() => router.push({ pathname: '/card', params: { id: i.id } })} right={<View style={{ alignItems: 'flex-end' }}><T bold style={{ color: p >= 0 ? c.ink : c.accent }}>{(p >= 0 ? '+' : '') + gbp(p)}</T><Link2 label="Edit" onPress={() => router.push({ pathname: '/buy', params: { id: i.id } })} /></View>} />; })}</View></View> : null}
      {s.stock.length ? <View style={{ gap: 10 }}><H>Waiting to sell</H><StockList items={s.stock} /></View> : null}
      {!data.items.length ? <Btn label="I bought something" onPress={() => router.push('/buy')} /> : null}
    </Screen>
  );
}
