import { router } from 'expo-router';
import { Linking, View } from 'react-native';
import { nice, toKey } from '../../lib/engine';
import { useLists } from '../../lib/online';
import { usePay } from '../../lib/pay';
import { Btn, H, Note, Row, Screen, Small, T } from '../../ui/kit';
export default function Sales() {
  const { deals } = useLists(), pay = usePay(), mine = pay.has('picks');
  return (
    <Screen title="Sales worth a look" sub="Buy low here, then sell it on. Always check what it really sells for first.">
      {deals.length ? <View>{deals.map((d) => <Row key={d.id} title={d.name} sub={`${d.ad ? 'Ad. ' : ''}${d.note}${d.checked_at ? `, checked ${nice(toKey(new Date(d.checked_at)))}` : ''}`} right={d.url.startsWith('https://') ? <Small label="Open" hint={`Open ${d.name}`} onPress={() => Linking.openURL(d.url).catch(() => {})} /> : null} />)}</View> : <T>No sales listed right now. Check back soon.</T>}
      {deals.some((d) => d.ad) ? <T dim style={{ fontSize: 14 }}>We earn a cut if you buy through links marked “Ad”. It costs you nothing extra.</T> : null}
      <Note><H>Trending picks</H><T>Hand-picked ideas for what to buy right now, with the most you should pay.</T><Btn label={mine ? 'Open the picks' : 'See the picks'} onPress={() => router.push('/picks')} /></Note>
    </Screen>
  );
}
