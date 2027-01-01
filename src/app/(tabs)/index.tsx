import { router } from 'expo-router';
import { View } from 'react-native';
import { STEP_TIPS } from '../../lib/content';
import { gbp, personalTips, plural, summary } from '../../lib/engine';
import { forecast } from '../../lib/flip';
import { online } from '../../lib/online';
import { useLive } from '../../lib/live';
import { useStore } from '../../lib/store';
import { Stairs } from '../../ui/art';
import { StockList, Story } from '../../ui/bits';
import { Btn, Bullets, Err, Facts, H, Note, Screen, T } from '../../ui/kit';
export default function Home() {
  const ebayReady = useLive().ebay;
  const { data, saveFailed } = useStore(), s = summary(data.items), when = forecast(data.items), none = !data.items.length;
  const title = none ? 'Turn £10 into £1,000' : s.done ? 'You made it to £1,000' : s.bust ? 'You’re out of cash' : `${gbp(s.next! - s.pot)} to step ${s.step + 2}`;
  const sub = none ? 'Buy something for up to £10, sell it, then use what you made to buy the next thing.' : s.done ? `It took you ${plural(s.day, 'day')}.` : s.bust ? 'It happens. Start again with a fresh tenner.' : `Day ${s.day}. You’re on step ${s.step + 1} of 8.`;
  return (
    <Screen title={title} sub={sub} hero={<Stairs pot={s.pot} step={s.step} />}>
      <Err>{saveFailed ? 'Your last change didn’t save. Check your phone has some free space.' : null}</Err>
      <View style={{ gap: 10 }}>
        <Btn label="I bought something" disabled={s.cash <= 0 && !none} onPress={() => router.push('/buy')} />
        <Btn quiet label="Flip or skip? Check anything" onPress={() => router.push('/flip')} />
        {(s.bust || s.done) ? <Btn quiet label="Start again" onPress={() => router.push('/settings')} /> : null}
        {ebayReady ? <Btn quiet label="My eBay sales and buys" onPress={() => router.push('/ebay')} /> : null}
        {online ? <Btn quiet label="Friends and leaderboard" onPress={() => router.push('/board')} /> : null}
      </View>
      {none ? <><View style={{ gap: 10 }}><H>The rules</H><Bullets list={['Start with £10 and only spend what’s in the pot.', 'Take off postage and fees, so your profit is real.', 'Log the flops too. They make the best stories.']} /></View><Story /></> : <>
        <Facts list={[[gbp(s.cash), 'to spend'], [gbp(s.stuck), 'in stock'], [String(s.sold.length), 'sold']]} />
        {when ? <Note><T bold>{when === 'far' ? 'At this speed, £1,000 is more than two years away.' : `At this speed, you’ll hit £1,000 around ${when.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.`}</T><T>{when === 'far' ? 'Aim to double your money each time to get there faster.' : 'Every good flip brings that date closer.'}</T></Note> : null}
        {s.stock.length ? <View style={{ gap: 10 }}><H>Waiting to sell</H><StockList items={s.stock} /></View> : null}
        <View style={{ gap: 6 }}><H>{STEP_TIPS[s.step].title}</H><T>{personalTips(data.items)[0] ?? STEP_TIPS[s.step].tips[0]}</T></View>
      </>}
    </Screen>
  );
}
