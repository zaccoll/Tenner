import { View } from 'react-native';
import { badges, byCategory, gap, gbp, nice, plural, potHistory, profit, stats } from '../lib/engine';
import { useStore } from '../lib/store';
import { PotChart } from '../ui/art';
import { Facts, H, PINK, RED, Row, Screen, T, useColours } from '../ui/kit';
export default function Stats() {
  const { data } = useStore(), c = useColours(), s = stats(data.items), b = badges(data.items), g = byCategory(data.items);
  return (
    <Screen modal title="Stats and badges" sub={`${b.filter((x) => x.got).length} of ${b.length} badges.`}>
      {s ? <><View style={{ gap: 8 }}><H>Your pot over time</H><PotChart points={potHistory(data.items)} ink={c.ink} line={c.accent} /></View>
        <Facts list={[[gbp(s.made), 'made'], [`${s.winRate}%`, 'made a profit'], [s.avgDays ? plural(s.avgDays, 'day') : 'Same day', 'to sell']]} />
        <View><Row title="Best flip" sub={`${s.best.name}, ${gbp(profit(s.best))} profit`} /><Row title="Quickest sale" sub={`${s.quick.name}, ${gap(s.quick.bought, s.quick.sold.on) ? plural(gap(s.quick.bought, s.quick.sold.on), 'day') : 'same day'}`} /><Row title="Total sales" sub={`${gbp(s.takings)}, with ${gbp(s.fees)} going on postage and fees`} />{s.back !== null ? <Row title="For every £1 you spent" sub={`You ${s.back >= 0 ? 'made' : 'lost'} ${gbp(Math.abs(s.back) / 100)}`} /> : null}</View>
        <View style={{ gap: 10 }}><H>By type</H><View>{g.map((x) => <Row key={x.cat} title={x.cat} sub={`${x.count} sold, ${x.days ? `about ${plural(x.days, 'day')} each` : 'same day'}`} right={<T bold>{gbp(x.avg)} each</T>} />)}</View></View></> : <T>Sell something and your stats show up here.</T>}
      <View style={{ gap: 10 }}><H>Badges</H><View>{b.map((x) => <Row key={x.name} title={x.name} sub={x.how} left={<View style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: x.got ? RED : c.rule, backgroundColor: x.got ? PINK : 'transparent' }} />} right={<T dim={!x.got} bold={x.got}>{x.got ? 'Got it' : 'Not yet'}</T>} />)}</View></View>
      {data.past.length ? <View style={{ gap: 10 }}><H>Past challenges</H><View>{data.past.map((p, i) => <Row key={i} title={`Reached ${gbp(p.pot)}`} sub={`${p.sold} sold in ${plural(p.days, 'day')}, ended ${nice(p.ended)}`} />)}</View></View> : null}
    </Screen>
  );
}
