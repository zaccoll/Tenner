import { View } from 'react-native';
import { PACKS } from '../lib/content';
import { usePay } from '../lib/pay';
import { BuyButtons } from '../ui/buying';
import { Bullets, H, Screen, T } from '../ui/kit';
export default function Pro() {
  const pro = usePay().has('pro');
  return (
    <Screen modal title="Tenner Pro" sub={pro ? 'You’ve got everything unlocked.' : 'Every pack, every pick and all the tips from your own flips.'}>
      {pro ? null : <BuyButtons renews list={[{ p: 'pro_monthly', quiet: true, label: (x) => `${x} a month` }, { p: 'pro_yearly', label: (x) => `${x} a year` }]} />}
      <View style={{ gap: 10 }}><H>What you get</H><Bullets list={[...PACKS.map((p) => `${p.name}, ${p.tips.length} tips`), 'All the trending picks', 'Which of your items sell fastest and make the most', 'Nudges when your money is stuck in old stock']} /></View>
      <T dim style={{ fontSize: 14 }}>Tracking your flips, the sale links and your share pictures stay free. Tips can help, but no one can promise you a profit.</T>
    </Screen>
  );
}
