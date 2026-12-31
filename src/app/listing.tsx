import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { listing } from '../lib/engine';
import { Btn, buzz, Chips, Field, H, Note, Screen, T } from '../ui/kit';
export default function Listing() {
  const [f, setF] = useState({ brand: '', what: '', size: '', colour: '', condition: '', flaws: '' }), [done, setDone] = useState(''), l = listing(f);
  const on = (k: keyof typeof f) => (v: string) => { setDone(''); setF((o) => ({ ...o, [k]: v })); }, copy = async (n: string, t: string) => { await Clipboard.setStringAsync(t); buzz(); setDone(n); };
  return (
    <Screen modal title="Write my listing" sub="Fill this in, then paste it into Vinted or eBay.">
      <Field label="What is it?" value={f.what} onChangeText={on('what')} placeholder="denim jacket" />
      <Field label="Brand" value={f.brand} onChangeText={on('brand')} placeholder="Levi’s" />
      <Field label="Size" value={f.size} onChangeText={on('size')} placeholder="M" />
      <Field label="Colour" value={f.colour} onChangeText={on('colour')} placeholder="Blue" />
      <Chips label="Condition" list={['New with tags', 'New without tags', 'Very good', 'Good', 'Worn']} value={f.condition} onChange={on('condition')} />
      <Field label="Any marks or damage?" value={f.flaws} onChangeText={on('flaws')} placeholder="Small mark on the left cuff" />
      {f.what.trim() ? <><Note><H>{l.title}</H><T>{l.body}</T></Note><Btn label={done === 't' ? 'Copied' : 'Copy the title'} onPress={() => copy('t', l.title)} /><Btn quiet label={done === 'b' ? 'Copied' : 'Copy the description'} onPress={() => copy('b', l.body)} /></> : null}
    </Screen>
  );
}
