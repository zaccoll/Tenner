import { router } from 'expo-router';
import { View } from 'react-native';
import { gbp } from '../lib/engine';
import { useLists } from '../lib/online';
import { usePay } from '../lib/pay';
import { BuyButtons } from '../ui/buying';
import { Btn, H, Note, Screen, T } from '../ui/kit';
export default function Picks() {
  const { picks } = useLists(), own = usePay().has('picks'), see = own ? picks : picks.slice(0, 1), more = picks.length - see.length;
  return (
    <Screen modal title="Trending picks" sub={own ? 'All unlocked.' : 'What’s hot to buy right now. The first one is free.'}>
      {see.length ? see.map((p) => <View key={p.id} style={{ gap: 6 }}><H>{p.name}</H><T>{p.note}</T>{p.pay || p.sell ? <T bold>{[p.pay ? `Pay up to ${gbp(p.pay)}` : '', p.sell ? `Sells for about ${gbp(p.sell)}` : ''].filter(Boolean).join('. ')}</T> : null}</View>) : <T>No picks right now. Check back soon.</T>}
      {own ? null : <>{more > 0 ? <Note><T bold>{`${more} more ${more === 1 ? 'pick' : 'picks'} to unlock.`}</T></Note> : null}<BuyButtons renews list={[{ p: 'picks_monthly', label: (x) => `Get the picks for ${x} a month` }]} /><Btn quiet label="Get them with Pro" onPress={() => router.replace('/pro')} /></>}
      <T dim style={{ fontSize: 14 }}>Trends change fast. These are ideas, not a promise of profit.</T>
    </Screen>
  );
}
