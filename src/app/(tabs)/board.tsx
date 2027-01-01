import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Share, Switch, View } from 'react-native';
import { gbp, plural, scores } from '../../lib/engine';
import { acceptFriend, addFriend, blockUser, board, myFriends, myProfile, online, removeFriend, reportUser, saveProfile, sendScore, type BoardRow, type Friend, type Profile, type SortBy } from '../../lib/online';
import { useLive } from '../../lib/live';
import { useStore } from '../../lib/store';
import { Btn, buzz, Chips, Err, Field, H, Link2, Note, RED, Row, Screen, Small, T } from '../../ui/kit';
const say = (e: unknown) => { const m = String((e as Error)?.message); return /bad name/.test(m) ? 'Pick a different name. Use 2 to 20 letters or numbers, and keep it clean.' : /no such code/.test(m) ? 'That code doesn’t match anyone. Check it with your friend.' : /that is you/.test(m) ? 'That’s your own code. Ask your friend for theirs.' : /too many/.test(m) ? 'You’ve sent a lot of requests. Wait for some to be accepted.' : 'That didn’t work. Check your signal and try again.'; };
const BY: Record<string, SortBy> = { Profit: 'profit', 'Items sold': 'sold', 'Total sales': 'takings' };
const show = (r: BoardRow, by: SortBy) => (by === 'sold' ? String(r.sold) : gbp(r[by]));

export default function Board() {
  const ebayReady = useLive().ebay;
  const { data } = useStore();
  const [me, setMe] = useState<Profile | null>(), [friends, setFriends] = useState<Friend[]>([]), [rows, setRows] = useState<BoardRow[]>([]);
  const [who, setWho] = useState('Friends'), [by, setBy] = useState(ebayReady ? 'Total sales' : 'Profit'), [count, setCount] = useState('eBay checked'), [when, setWhen] = useState('This month');
  const [name, setName] = useState(''), [open, setOpen] = useState(false), [code, setCode] = useState(''), [edit, setEdit] = useState(false), [err, setErr] = useState<string | null>(null), [said, setSaid] = useState(''), [busy, setBusy] = useState(false);

  // Everyone's board is always checked, once eBay is on. Friends can choose, because they know each other.
  const checked = ebayReady && (who === 'Everyone' || count === 'eBay checked');
  const load = useCallback(async () => {
    try {
      const p = await myProfile(); setMe(p);
      if (!p) return;
      const [f, b] = await Promise.all([myFriends(), board(who === 'Friends' ? 'friends' : 'everyone', BY[by], when === 'This month', checked)]);
      setFriends(f); setRows(b); setErr(null);
    } catch (e) { setErr(say(e)); }
  }, [who, by, when, checked]);
  useFocusEffect(useCallback(() => { if (online) load(); }, [load]));
  const go = async (job: () => Promise<unknown>, done = '') => { if (busy) return; setBusy(true); setErr(null); setSaid(''); try { await job(); buzz(); setSaid(done); await load(); } catch (e) { setErr(say(e)); buzz(false); } finally { setBusy(false); } };
  const save = () => go(async () => { await saveProfile(name, open); await sendScore(scores(data.items)); setEdit(false); });
  const tap = (id: string, n: string, friend: boolean) => Alert.alert(n, undefined, [
    ...(friend ? [{ text: 'Remove friend', onPress: () => { go(() => removeFriend(id)); } }] : []),
    { text: 'Block', style: 'destructive' as const, onPress: () => { go(() => blockUser(id), `You won’t see ${n} again.`); } },
    { text: 'Report and block', style: 'destructive' as const, onPress: () => { go(() => reportUser(id, 'Reported from the app'), 'Thanks. We’ll take a look.'); } },
    { text: 'Cancel', style: 'cancel' as const },
  ]);

  if (!online) return <Screen title="Friends" sub="This isn’t switched on yet." />;
  if (me === undefined) return <Screen title="Friends" sub={err ? undefined : 'Loading…'}><Err>{err}</Err>{err ? <Btn label="Try again" onPress={load} /> : null}</Screen>;
  if (!me || edit) return (
    <Screen title={me ? 'Your name' : 'Race your friends'} sub={me ? undefined : 'Pick a name to get on the leaderboard.'}>
      <Field label="Name" value={name} onChangeText={setName} maxLength={20} placeholder="FlipKing" autoCorrect={false} hint="Use a nickname, not your full name." />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ flex: 1 }}><T bold>Show me to everyone</T><T dim style={{ fontSize: 14 }}>If this is off, only your friends see you.</T></View><Switch accessibilityLabel="Show me to everyone" value={open} onValueChange={setOpen} trackColor={{ true: RED }} /></View>
      <T dim style={{ fontSize: 14 }}>People see your name, profit, sales and step. They never see what you bought or sold.</T>
      <Err>{err}</Err>
      <View style={{ gap: 10 }}><Btn label={busy ? 'Saving…' : 'Save'} disabled={busy || name.trim().length < 2} onPress={save} />{me ? <Btn quiet label="Cancel" onPress={() => { setErr(null); setEdit(false); }} /> : null}</View>
    </Screen>
  );
  const mine = rows.find((r) => r.me), wants = friends.filter((f) => f.state === 'wants'), pals = friends.filter((f) => f.state === 'friend'), asked = friends.filter((f) => f.state === 'asked'), nobody = who === 'Friends' && !pals.length;
  return (
    <Screen title={mine && !nobody ? `You’re number ${mine.rank}` : 'Leaderboard'} sub={nobody ? 'Add a friend to see who’s winning.' : who === 'Friends' ? `Out of you and ${plural(pals.length, 'friend')}.` : 'Out of everyone who joined in.'}>
      {wants.length ? <Note><H>Friend requests</H>{wants.map((f) => <View key={f.user_id} style={{ gap: 8 }}><T bold>{f.name}</T><View style={{ flexDirection: 'row', gap: 10 }}><View style={{ flex: 1 }}><Btn label="Accept" disabled={busy} onPress={() => go(() => acceptFriend(f.user_id), `You and ${f.name} are friends.`)} /></View><View style={{ flex: 1 }}><Btn quiet label="No thanks" disabled={busy} onPress={() => go(() => removeFriend(f.user_id))} /></View></View></View>)}</Note> : null}
      {said ? <T bold>{said}</T> : null}
      <Err>{err}</Err>
      <Chips label="Who" list={['Friends', 'Everyone']} value={who} onChange={setWho} />
      {ebayReady && who === 'Friends' ? <Chips label="Count" list={['eBay checked', 'Everything']} value={count} onChange={setCount} /> : null}
      <Chips label="Rank by" list={Object.keys(BY)} value={by} onChange={setBy} />
      <Chips label="When" list={['This month', 'All time']} value={when} onChange={setWhen} />
      {me.hidden && who === 'Everyone' ? <T bold>You’re hidden from the public board while we look at some reports.</T> : who === 'Everyone' && !me.everyone ? <T dim>You can see your own place, but other people can’t see you. Change that under Edit my name.</T> : null}
      <View>{rows.map((r) => <Row key={r.user_id} title={`${r.rank}. ${r.name}${r.me ? ' (you)' : ''}`} sub={checked ? `${r.sold} sold, eBay checked` : `Step ${r.step + 1} of 8, ${r.sold} sold`} onPress={r.me ? undefined : () => tap(r.user_id, r.name, pals.some((f) => f.user_id === r.user_id))} right={<T bold>{show(r, BY[by])}</T>} />)}</View>
      <T dim style={{ fontSize: 14 }}>{`${!checked ? 'These scores are what people type in.' : by === 'Profit' ? 'Every price comes from eBay. Profit only counts things bought and sold on eBay, before the seller’s postage.' : 'Every price comes from eBay, not from what people type in.'} Tap someone to block or report them.`}</T>
      {ebayReady && checked && !data.checked.length ? <Btn quiet label="Get your sales checked" onPress={() => router.push('/ebay')} /> : null}
      <View style={{ gap: 12 }}><H>Add a friend</H><Field label="Their code" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={12} /><Btn label="Send request" disabled={busy || !code.trim()} onPress={() => go(async () => { await addFriend(code); setCode(''); }, 'Sent. They’ll show up once they accept.')} /></View>
      <Note><T bold>Your code</T><H>{me.code}</H><Btn quiet label="Share my code" onPress={() => Share.share({ message: `Add me on Tenner. My friend code is ${me.code}` }).catch(() => {})} /></Note>
      {asked.length ? <View style={{ gap: 10 }}><H>Waiting for them</H><View>{asked.map((f) => <Row key={f.user_id} title={f.name} right={<Small label="Cancel" hint={`Cancel request to ${f.name}`} onPress={() => go(() => removeFriend(f.user_id))} />} />)}</View></View> : null}
      <View style={{ gap: 10 }}><Btn quiet label="Group race to £1,000" onPress={() => router.push('/race')} /><Link2 label="Edit my name" onPress={() => { setName(me.name); setOpen(me.everyone); setEdit(true); }} /></View>
    </Screen>
  );
}
