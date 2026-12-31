import * as Crypto from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, View } from 'react-native';
import { BUY_PLACES, buyError, CATS, gbp, money, summary, today } from '../lib/engine';
import { deletePhoto, keepPhoto, photoUri, pickPhoto } from '../lib/photos';
import { useStore } from '../lib/store';
import { Btn, buzz, Chips, DateField, Err, Field, Screen, T } from '../ui/kit';
export default function Buy() {
  const { id, ...from } = useLocalSearchParams<{ id?: string; name?: string; cost?: string; on?: string; ref?: string }>(), { data, put, remove } = useStore(), [old] = useState(() => data.items.find((i) => i.id === id));
  const [name, setName] = useState(old?.name ?? from.name ?? ''), [cost, setCost] = useState(old ? String(old.cost) : from.cost ?? ''), [bought, setBought] = useState(old?.bought ?? from.on ?? today()), [cat, setCat] = useState(old?.cat ?? ''), [where, setWhere] = useState(old?.where ?? (from.ref ? 'eBay' : '')), [notes, setNotes] = useState(old?.notes ?? '');
  const [fresh, setFresh] = useState<string>(), [gone, setGone] = useState(false), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const shown = fresh ?? (gone ? undefined : photoUri(old?.photo));
  const get = async (from: 'camera' | 'library') => { setErr(null); try { const r = await pickPhoto(from); if (!r) return; if ('denied' in r) setErr('Turn on the camera for Tenner in your iPhone’s Settings.'); else setFresh(r.uri); } catch { setErr('That photo didn’t load. Try another one.'); } };
  const save = async () => {
    const c = money(cost), e = buyError({ name, cost: c, bought }, data.items, old);
    if (e) { setErr(e); buzz(false); return; }
    setBusy(true);
    try {
      const photo = fresh ? await keepPhoto(fresh) : gone ? undefined : old?.photo;
      if (old?.photo && photo !== old.photo) deletePhoto(old.photo);
      put({ id: old?.id ?? Crypto.randomUUID(), name: name.trim(), cost: c!, bought, cat: cat || 'Other', where: where || 'Other', notes: notes.trim() || undefined, photo, buyRef: old?.buyRef ?? from.ref, sold: old?.sold ?? null });
      buzz(); router.back();
    } catch { setErr('The photo didn’t save. Try again, or take the photo off.'); setBusy(false); }
  };
  const del = () => Alert.alert('Delete this flip?', 'You can’t get it back.', [{ text: 'Keep it', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { router.back(); remove(old!.id); } }]);
  return (
    <Screen modal title={old ? 'Edit this flip' : 'What did you buy?'} sub={old ? undefined : `You’ve got ${gbp(Math.max(0, summary(data.items).cash))} to spend.`}>
      {from.ref || old?.buyRef ? <T dim>From your eBay purchases, so the price can be checked.</T> : null}
      <Field label="What is it?" value={name} onChangeText={setName} maxLength={60} placeholder="Levi’s denim jacket" />
      <Field label="You paid, £" value={cost} onChangeText={setCost} keyboardType="decimal-pad" placeholder="6" />
      <DateField label="When?" value={bought} onChange={setBought} />
      <View style={{ gap: 10 }}>
        <T bold>Photo</T>
        {shown ? <><Image accessibilityLabel="Your photo" source={{ uri: shown }} style={{ width: 140, height: 140, borderRadius: 12 }} /><Btn quiet label="Take the photo off" onPress={() => { setFresh(undefined); setGone(true); }} /></> : <View style={{ flexDirection: 'row', gap: 10 }}><View style={{ flex: 1 }}><Btn quiet label="Take one" onPress={() => get('camera')} /></View><View style={{ flex: 1 }}><Btn quiet label="Choose one" onPress={() => get('library')} /></View></View>}
      </View>
      <Chips label="Type" list={CATS} value={cat} onChange={setCat} />
      <Chips label="Where from?" list={BUY_PLACES} value={where} onChange={setWhere} />
      <Field label="Notes" value={notes} onChangeText={setNotes} multiline maxLength={300} placeholder="Size M, small mark on the sleeve" />
      <Err>{err}</Err>
      <Btn label={busy ? 'Saving…' : 'Save'} disabled={busy} onPress={save} />
      {old ? <View style={{ gap: 10 }}>{old.sold ? <><Btn quiet label="Change the sale" onPress={() => router.replace({ pathname: '/sell', params: { id: old.id } })} /><Btn quiet label="It didn’t sell after all" onPress={() => { put({ ...old, sold: null }); router.back(); }} /></> : null}<Btn quiet label="Delete this flip" onPress={del} /></View> : null}
    </Screen>
  );
}
