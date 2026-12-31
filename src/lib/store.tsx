// Holds the challenge and saves it on the phone after every change.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cleanItems, summary, today, type Item } from './engine';
import { deletePhoto } from './photos';
import { syncReminders } from './remind';

export type Past = { ended: string; pot: number; sold: number; days: number };
export type Data = { v: 1; items: Item[]; past: Past[]; welcomed: boolean; reminders: boolean; tests: string[]; notMine: string[]; checked: string[] };
const KEY = 'tenner.v1', EMPTY: Data = { v: 1, items: [], past: [], welcomed: false, reminders: false, tests: [], notMine: [], checked: [] };

type Store = { data: Data; ready: boolean; saveFailed: boolean; put(i: Item): void; remove(id: string): void; restart(): void; replaceAll(items: Item[]): void; set(p: Partial<Data>): void };
const Ctx = createContext<Store | null>(null);

function read(raw: string | null): Data | 'broken' {
  if (!raw) return EMPTY;
  try {
    const d = JSON.parse(raw), items = cleanItems(d.items);
    return items ? { ...EMPTY, ...d, items } : 'broken';
  } catch { return 'broken'; }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>(EMPTY), [ready, setReady] = useState(false), [saveFailed, setFailed] = useState(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve()), loaded = useRef(false);

  useEffect(() => {
    (async () => {
      let d: Data = EMPTY;
      try {
        const raw = await AsyncStorage.getItem(KEY), r = read(raw);
        // If the saved copy can't be read, keep it to one side instead of writing over it.
        if (r === 'broken') await AsyncStorage.setItem(`${KEY}.broken.${Date.now()}`, raw!);
        else d = r;
        loaded.current = true;
      } catch { setFailed(true); }
      setData(d); setReady(true);
    })();
  }, []);

  useEffect(() => {
    if (!ready || !loaded.current) return;
    // One save at a time, so an older save can never land last.
    queue.current = queue.current.then(() => AsyncStorage.setItem(KEY, JSON.stringify(data))).then(() => setFailed(false), () => setFailed(true));
  }, [data, ready]);
  useEffect(() => { if (ready) syncReminders(data.items, data.reminders).catch(() => {}); }, [data.items, data.reminders, ready]);

  const store = useMemo<Store>(() => ({
    data, ready, saveFailed,
    put: (i) => setData((d) => ({ ...d, items: d.items.some((x) => x.id === i.id) ? d.items.map((x) => (x.id === i.id ? i : x)) : [...d.items, i] })),
    remove: (id) => { deletePhoto(data.items.find((i) => i.id === id)?.photo); setData((d) => ({ ...d, items: d.items.filter((x) => x.id !== id) })); },
    restart: () => {
      data.items.forEach((i) => deletePhoto(i.photo));
      setData((d) => { const s = summary(d.items); return { ...d, items: [], past: d.items.length ? [{ ended: today(), pot: s.pot, sold: s.sold.length, days: s.day }, ...d.past] : d.past }; });
    },
    replaceAll: (items) => setData((d) => ({ ...d, items })),
    set: (p) => setData((d) => ({ ...d, ...p })),
  }), [data, ready, saveFailed]);
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
export function useStore() { const s = useContext(Ctx); if (!s) throw new Error('StoreProvider is missing'); return s; }
