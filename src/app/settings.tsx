import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, Linking, Platform, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { cleanItems, plural, toCsv, today } from '../lib/engine';
import { deleteOnline, online } from '../lib/online';
import { useLive } from '../lib/live';
import { usePay } from '../lib/pay';
import { askToRemind } from '../lib/remind';
import { useStore } from '../lib/store';
import { Btn, Err, H, Link2, RED, Screen, T } from '../ui/kit';
export default function Settings() {
  const { data, set, restart, replaceAll } = useStore(), pay = usePay(), { privacy } = useLive(), [err, setErr] = useState<string | null>(null), phone = Platform.OS !== 'web';
  const send = async (name: string, text: string, type: string) => { setErr(null); try { const f = new File(Paths.cache, name); if (f.exists) f.delete(); f.create(); f.write(text); await Sharing.shareAsync(f.uri, { mimeType: type }); } catch { setErr('That didn’t save. Try again.'); } };
  const bring = async () => {
    setErr(null);
    try {
      const r = await File.pickFileAsync({ mimeTypes: 'application/json' });
      if (r.canceled) return;
      const items = cleanItems(JSON.parse(await r.result.text())?.items);
      if (!items) throw new Error('bad file');
      Alert.alert('Swap in this backup?', `It has ${plural(items.length, 'flip')} and replaces the ${data.items.length} you have now.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Swap', style: 'destructive', onPress: () => replaceAll(items) }]);
    } catch { setErr('That isn’t a Tenner backup.'); }
  };
  const remind = async (on: boolean) => { setErr(null); if (on && !(await askToRemind().catch(() => false))) { setErr('Turn on notifications for Tenner in your iPhone’s Settings first.'); return; } set({ reminders: on }); };
  const again = () => Alert.alert('Start again with £10?', 'Your score goes into past challenges. The flips and photos are deleted.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Start again', style: 'destructive', onPress: () => { restart(); router.dismissTo('/'); } }]);
  const wipe = () => Alert.alert('Delete your online account?', 'This removes your name, your score, your friends and any eBay connection from the server, and takes you out of your race. Your flips stay on this phone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => deleteOnline().then(() => Alert.alert('Deleted'), () => setErr('That didn’t delete. Check your signal and try again.')) }]);
  return (
    <Screen modal title="Settings">
      <Err>{err}</Err>
      {phone ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ flex: 1 }}><T bold>Remind me about old stock</T><T dim style={{ fontSize: 14 }}>A nudge when something hasn’t sold in two weeks.</T></View><Switch accessibilityLabel="Remind me about old stock" value={data.reminders} onValueChange={remind} trackColor={{ true: RED }} /></View> : null}
      <View style={{ gap: 10 }}><H>Your flips</H>{phone ? <><Btn quiet label="Save a spreadsheet" disabled={!data.items.length} onPress={() => send(`tenner-${today()}.csv`, '\ufeff' + toCsv(data.items), 'text/csv')} /><Btn quiet label="Save a backup" disabled={!data.items.length} onPress={() => send(`tenner-backup-${today()}.json`, JSON.stringify({ app: 'tenner', items: data.items }), 'application/json')} /><Btn quiet label="Bring back a backup" onPress={bring} /><T dim style={{ fontSize: 14 }}>Your flips are only kept on this phone, so save a backup now and then. Photos aren’t included in it.</T></> : null}<Btn quiet label="Start the challenge again" disabled={!data.items.length} onPress={again} /></View>
      {online ? <View style={{ gap: 10 }}><H>Online account</H><Btn quiet label="Delete my online account" onPress={wipe} /></View> : null}
      {pay.testing && data.tests.length ? <Btn quiet label="Lock the paid parts again (testing)" onPress={() => set({ tests: [] })} /> : null}
      {privacy ? <Link2 label="Privacy policy" onPress={() => Linking.openURL(privacy)} /> : null}
    </Screen>
  );
}
