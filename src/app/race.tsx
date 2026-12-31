import { useCallback, useEffect, useState } from 'react';
import { Alert, Share, View } from 'react-native';
import { gbp, scores } from '../lib/engine';
import { joinRace, leaveRace, myRace, online, sendScore, startRace, type Race } from '../lib/online';
import { useStore } from '../lib/store';
import { Btn, buzz, Err, Field, H, Row, Screen, T } from '../ui/kit';
const say = (e: unknown) => { const m = String((e as Error)?.message); return /no such race/.test(m) ? 'That code doesn’t match a race. Check it with your mate.' : /already racing/.test(m) ? 'You’re already in a race. Leave it first.' : /race is full/.test(m) ? 'That race is full. It holds 30 people.' : 'That didn’t work. Check your signal and try again.'; };
export default function RaceScreen() {
  const { data } = useStore(), [race, setRace] = useState<Race | null>(), [name, setName] = useState(''), [title, setTitle] = useState(''), [code, setCode] = useState(''), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { setRace(await myRace()); setErr(null); } catch (e) { setErr(say(e)); } }, []);
  useEffect(() => { if (online) load(); }, [load]);
  if (!online) return <Screen modal title="Race your mates" sub="Racing isn’t switched on yet." />;
  const go = async (job: () => Promise<unknown>) => { if (busy) return; setBusy(true); setErr(null); try { await job(); await sendScore(scores(data.items)).catch(() => {}); buzz(); await load(); } catch (e) { setErr(say(e)); buzz(false); } finally { setBusy(false); } };
  if (race) return (
    <Screen modal title={race.name} sub="First to £1,000 wins.">
      <View>{race.racers.map((r, i) => <Row key={r.user_id} title={`${i + 1}. ${r.name}${r.user_id === race.me ? ' (you)' : ''}`} sub={`Step ${r.step + 1} of 8, ${r.sold} sold`} right={<T bold>{gbp(r.pot)}</T>} />)}</View>
      <T dim style={{ fontSize: 14 }}>Scores are what people type in, so race with mates you trust.</T>
      <Err>{err}</Err>
      <View style={{ gap: 10 }}><Btn label="Invite a mate" onPress={() => Share.share({ message: `Race me from £10 to £1,000 on Tenner. My race code is ${race.code}` }).catch(() => {})} /><T bold style={{ textAlign: 'center' }}>Code: {race.code}</T><Btn quiet disabled={busy} label="Refresh" onPress={() => go(async () => {})} /><Btn quiet disabled={busy} label="Leave the race" onPress={() => Alert.alert('Leave this race?', 'Your flips stay on your phone.', [{ text: 'Stay', style: 'cancel' }, { text: 'Leave', style: 'destructive', onPress: () => go(leaveRace) }])} /></View>
    </Screen>
  );
  if (race === undefined) return <Screen modal title="Race your mates" sub={err ? undefined : 'Loading…'}><Err>{err}</Err>{err ? <Btn label="Try again" onPress={load} /> : null}</Screen>;
  return (
    <Screen modal title="Race your mates" sub="See who gets from £10 to £1,000 first.">
      <Field label="Your name" value={name} onChangeText={setName} maxLength={20} placeholder="FlipKing" hint="People in your race see your name, your pot and how many you’ve sold. They don’t see your items." />
      <Err>{err}</Err>
      <View style={{ gap: 12 }}><H>Got a code?</H><Field label="Race code" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={12} /><Btn label="Join the race" disabled={busy || !name.trim() || !code.trim()} onPress={() => go(() => joinRace(code, name))} /></View>
      <View style={{ gap: 12 }}><H>Or start one</H><Field label="Race name" value={title} onChangeText={setTitle} maxLength={30} placeholder="Sunday league flippers" /><Btn quiet label="Start a race" disabled={busy || !name.trim() || !title.trim()} onPress={() => go(() => startRace(title, name))} /></View>
    </Screen>
  );
}
