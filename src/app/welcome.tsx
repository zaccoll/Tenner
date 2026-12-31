import { router } from 'expo-router';
import { useStore } from '../lib/store';
import { Stairs } from '../ui/art';
import { Btn, Bullets, H, Screen, T } from '../ui/kit';
export default function Welcome() {
  const { set } = useStore();
  return (
    <Screen title="Turn £10 into £1,000" sub="One flip at a time." modal hero={<Stairs pot={10} step={0} />}>
      <H>How it works</H>
      <Bullets list={['Buy something for £10 or less.', 'Sell it on Vinted, eBay or anywhere you like.', 'Put what you made into the next one. Tenner keeps score.']} />
      <Btn label="Start with £10" onPress={() => { set({ welcomed: true }); router.replace('/'); }} />
      <T dim style={{ fontSize: 14 }}>No money goes through this app, and some flips lose money. Only use what you can afford to lose.</T>
    </Screen>
  );
}
