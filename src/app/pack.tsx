import { router, useLocalSearchParams } from 'expo-router';
import { FREE_TIPS, PACKS } from '../lib/content';
import { usePay, type Product } from '../lib/pay';
import { BuyButtons } from '../ui/buying';
import { Btn, Bullets, Note, Screen, T } from '../ui/kit';
export default function PackScreen() {
  const { k } = useLocalSearchParams<{ k: string }>(), pay = usePay(), p = PACKS.find((x) => x.key === k) ?? PACKS[0], own = pay.has(p.key);
  return (
    <Screen modal title={p.name} sub={own ? 'All unlocked.' : `${p.tips.length} tips for ${pay.price(p.key as Product)}. Pay once and keep them.`}>
      <Bullets list={own ? p.tips : p.tips.slice(0, FREE_TIPS)} />
      {own ? null : <><Note><T bold>{`${p.tips.length - FREE_TIPS} more tips in this pack.`}</T></Note><BuyButtons list={[{ p: p.key as Product, label: (x) => `Buy for ${x}` }]} /><Btn quiet label="Get every pack with Pro" onPress={() => router.replace('/pro')} /></>}
    </Screen>
  );
}
