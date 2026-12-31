import { router } from 'expo-router';
import { Image, View } from 'react-native';
import { gap, gbp, plural, today, type Item } from '../lib/engine';
import { STORY } from '../lib/content';
import { photoUri } from '../lib/photos';
import { H, Note, Row, Small, T } from './kit';

export function Thumb({ name }: { name?: string }) { const uri = photoUri(name); return uri ? <Image accessible={false} source={{ uri }} style={{ width: 48, height: 48, borderRadius: 8 }} /> : null; }
export function StockList({ items }: { items: Item[] }) {
  return <View>{items.map((i) => { const d = gap(i.bought, today()); return <Row key={i.id} left={<Thumb name={i.photo} />} title={i.name} sub={`Paid ${gbp(i.cost)}, ${d < 1 ? 'bought today' : `had it ${plural(d, 'day')}`}`} onPress={() => router.push({ pathname: '/buy', params: { id: i.id } })} right={<Small label="Sold it" hint={`Sold ${i.name}`} onPress={() => router.push({ pathname: '/sell', params: { id: i.id } })} />} />; })}</View>;
}
export function Story() { return <Note><T bold>{STORY.title}</T><H>{STORY.price}</H><T>{STORY.body}</T></Note>; }
