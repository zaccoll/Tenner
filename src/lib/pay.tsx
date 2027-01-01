// Payments go through Apple, using RevenueCat to keep track of who has bought what.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import type { CustomerInfo, PurchasesPackage } from 'react-native-purchases';
import { useLive } from './live';
import { useStore } from './store';

export type Product = 'pro_monthly' | 'pro_yearly' | 'picks_monthly' | 'pack_buy' | 'pack_charity' | 'pack_trainers' | 'pack_carboot';
// Prices to show before Apple's own prices have loaded.
export const FALLBACK: Record<Product, string> = { pro_monthly: '£4.99', pro_yearly: '£24.99', picks_monthly: '£2.99', pack_buy: '£1.99', pack_charity: '£1.99', pack_trainers: '£1.99', pack_carboot: '£1.99' };
const unlocks = (p: string) => (p.startsWith('pro_') ? 'pro' : p === 'picks_monthly' ? 'picks' : p);
type Result = 'ok' | 'cancelled' | 'pending' | 'failed' | 'off';
type Pay = { live: boolean; testing: boolean; has(key: string): boolean; price(p: Product): string; buy(p: Product): Promise<Result>; restore(): Promise<Result> };
const Ctx = createContext<Pay | null>(null);
let started = '';

export function PayProvider({ children }: { children: ReactNode }) {
  const { data, set } = useStore(), key = useLive().revenueCat, live = !!key && Platform.OS === 'ios';
  const [owned, setOwned] = useState<string[]>([]), [packs, setPacks] = useState<PurchasesPackage[]>([]);
  const take = useCallback((c: CustomerInfo) => setOwned(Object.keys(c.entitlements.active)), []);
  useEffect(() => {
    if (!live) return;
    let stop = false, off = () => {};
    (async () => {
      const P = (await import('react-native-purchases')).default;
      if (stop) return;
      if (started !== key) { P.configure({ apiKey: key }); started = key; }
      P.addCustomerInfoUpdateListener(take);
      off = () => { P.removeCustomerInfoUpdateListener(take); };
      const [info, offers] = await Promise.allSettled([P.getCustomerInfo(), P.getOfferings()]);
      if (stop) return;
      if (info.status === 'fulfilled') take(info.value);
      if (offers.status === 'fulfilled') setPacks(offers.value.current?.availablePackages ?? []);
    })().catch(() => {});
    return () => { stop = true; off(); };
  }, [key, live, take]);

  const pay = useMemo<Pay>(() => {
    // Test unlocks only ever count in a development build, never in the App Store app.
    const all = live ? owned : __DEV__ ? data.tests : [];
    return {
      live, testing: __DEV__ && !live,
      has: (k) => all.includes('pro') || all.includes(k),
      price: (p) => packs.find((x) => x.identifier === p)?.product.priceString ?? FALLBACK[p],
      buy: async (p) => {
        if (!live) { if (!__DEV__) return 'off'; set({ tests: [...new Set([...data.tests, unlocks(p)])] }); return 'ok'; }
        const pack = packs.find((x) => x.identifier === p);
        if (!pack) return 'off';
        try {
          const P = (await import('react-native-purchases')).default, r = await P.purchasePackage(pack);
          take(r.customerInfo);
          return r.customerInfo.entitlements.active[unlocks(p)] ? 'ok' : 'failed';
        } catch (e) { const x = e as { userCancelled?: boolean; code?: string }; return x.userCancelled ? 'cancelled' : x.code === '20' ? 'pending' : 'failed'; }
      },
      restore: async () => {
        if (!live) return 'off';
        try { const P = (await import('react-native-purchases')).default, c = await P.restorePurchases(); take(c); return Object.keys(c.entitlements.active).length ? 'ok' : 'failed'; } catch { return 'failed'; }
      },
    };
  }, [live, owned, packs, data.tests, set, take]);
  return <Ctx.Provider value={pay}>{children}</Ctx.Provider>;
}
export function usePay() { const p = useContext(Ctx); if (!p) throw new Error('PayProvider is missing'); return p; }
