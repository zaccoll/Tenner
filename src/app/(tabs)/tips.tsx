import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { FREE_TIPS, PACKS, STEP_TIPS } from '../../lib/content';
import { gbp, money, personalTips, summary, whatToPay } from '../../lib/engine';
import { usePay, type Product } from '../../lib/pay';
import { useStore } from '../../lib/store';
import { Story } from '../../ui/bits';
import { Btn, Bullets, Field, H, Note, Row, Screen, Small, T } from '../../ui/kit';
export default function Tips() {
  const { data } = useStore(), pay = usePay(), s = summary(data.items), mine = personalTips(data.items), pro = pay.has('pro');
  const [sells, setSells] = useState(''), [fees, setFees] = useState(''), a = money(sells), b = money(fees) ?? 0, w = a ? whatToPay(a, b) : null;
  return (
    <Screen title={STEP_TIPS[s.step].title} sub={`Tips for step ${s.step + 1}, with ${gbp(Math.max(0, s.cash))} to spend.`}>
      <Bullets list={STEP_TIPS[s.step].tips} />
      <View style={{ gap: 12 }}><H>What should I pay?</H><T dim>Look up what it really sold for, then type it in.</T>
        <View style={{ flexDirection: 'row', gap: 10 }}><Field half label="Sells for, £" keyboardType="decimal-pad" placeholder="25" value={sells} onChangeText={setSells} /><Field half label="Post and fees, £" keyboardType="decimal-pad" placeholder="4" value={fees} onChangeText={setFees} /></View>
        {w && !Number.isNaN(w.left) ? <T bold>{w.left <= 0 ? 'Leave it. Postage and fees eat the whole sale.' : `Pay ${gbp(w.max)} or less to double your money. Over ${gbp(w.left)} and you lose.`}</T> : null}</View>
      <Btn quiet label="Write my listing" onPress={() => router.push('/listing')} />
      {mine.length ? <Note><T bold>From your own flips</T><Bullets list={pro ? mine : mine.slice(0, 1)} />{!pro && mine.length > 1 ? <Btn quiet label={`See ${mine.length - 1} more with Pro`} onPress={() => router.push('/pro')} /> : null}</Note> : null}
      <Story />
      <View style={{ gap: 12 }}><H>Pro tips</H><View>{PACKS.map((p) => { const open = () => router.push({ pathname: '/pack', params: { k: p.key } }), own = pay.has(p.key); return <Row key={p.key} title={p.name} sub={`${p.tips.length} tips, ${own ? 'all yours' : `${FREE_TIPS} free to read`}`} onPress={open} right={<Small label={own ? 'Open' : pay.price(p.key as Product)} hint={`${p.name}, ${own ? 'open' : pay.price(p.key as Product)}`} onPress={open} />} />; })}</View>{pro ? null : <Btn label="Get everything with Pro" onPress={() => router.push('/pro')} />}</View>
      <View style={{ gap: 10 }}><H>Before you pay</H><Bullets list={['Search it on eBay and filter to sold items.', 'Check for stains, broken zips and missing parts.', 'If a big brand looks too cheap, it may be fake. Leave it.']} /></View>
      <T dim style={{ fontSize: 14 }}>Tips are general reselling advice, not a promise. Some flips lose money.</T>
    </Screen>
  );
}
