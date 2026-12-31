import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { gbp, money, r2, saleError, SELL_PLACES, today } from '../lib/engine';
import { readPrices } from '../lib/ocr';
import { pickPhoto } from '../lib/photos';
import { useStore } from '../lib/store';
import { Btn, buzz, Chips, DateField, Err, Field, H, Note, Screen, T } from '../ui/kit';
export default function Sell() {
  const { id, ref, ...from } = useLocalSearchParams<{ id: string; price?: string; fees?: string; on?: string; ref?: string }>(), { data, put } = useStore(), item = data.items.find((i) => i.id === id), old = item?.sold;
  const [price, setPrice] = useState(from.price ?? (old ? String(old.price) : '')), [fees, setFees] = useState(from.fees ?? (old ? String(old.fees) : '')), [on, setOn] = useState(from.on ?? old?.on ?? today()), [where, setWhere] = useState(ref ? 'eBay' : old?.where ?? '');
  const [err, setErr] = useState<string | null>(null), [found, setFound] = useState<{ amount: number; label: string }[]>([]), [reading, setReading] = useState(false);
  if (!item) return <Screen modal title="That flip has gone" sub="It may have been deleted." />;
  const p = money(price), f = money(fees) ?? 0, made = p !== null && !Number.isNaN(p) && !Number.isNaN(f) ? r2(p - f - item.cost) : null;
  const scan = async () => {
    setErr(null); setFound([]);
    try {
      const r = await pickPhoto('library');
      if (!r || 'denied' in r) return;
      setReading(true);
      const l = await readPrices(r.uri);
      if (!l.length) setErr('I couldn’t find a price in that picture. Type it in instead.');
      setFound(l);
    } catch { setErr('Reading screenshots isn’t working on this phone. Type the price in instead.'); } finally { setReading(false); }
  };
  const save = () => {
    const e = saleError({ price: p, fees: f, on }, item);
    if (e) { setErr(e); buzz(false); return; }
    put({ ...item, sold: { price: p!, fees: f, on, where: where || 'Other', at: old?.at ?? Date.now(), ref: ref ?? old?.ref } });
    buzz(); router.replace({ pathname: '/card', params: { id: item.id } });
  };
  return (
    <Screen modal title={old ? 'Change the sale' : 'Nice, you sold it'} sub={`${item.name}. You paid ${gbp(item.cost)}.`}>
      {ref ? <T dim>Filled in from eBay. Add any postage you paid yourself.</T> : null}
      <Btn quiet label={reading ? 'Reading it…' : 'Read it from a screenshot'} disabled={reading} onPress={scan} />
      {found.length ? <Note><T bold>Which one is the sale price?</T>{found.map((x) => <Btn key={x.amount} quiet label={gbp(x.amount)} sub={x.label.slice(0, 40) || undefined} onPress={() => { setPrice(String(x.amount)); setFound([]); }} />)}</Note> : null}
      <Field label="Sold for, £" value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="25" />
      <Field label="Post and fees, £" value={fees} onChangeText={setFees} keyboardType="decimal-pad" placeholder="0" hint="Only count postage and fees that you paid, not the buyer." />
      <DateField label="When?" value={on} min={item.bought} onChange={setOn} />
      <Chips label="Where?" list={SELL_PLACES} value={where} onChange={setWhere} />
      {made !== null ? <H>{made >= 0 ? `${gbp(made)} profit` : `${gbp(-made)} loss`}</H> : null}
      <Err>{err}</Err>
      <View><Btn label="Save" onPress={save} /></View>
    </Screen>
  );
}
