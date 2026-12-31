// All the rules and sums live here. No React, no phone APIs, so it is easy to test.
export const STEPS = [10, 25, 50, 100, 200, 350, 600, 1000];
export const START = 10;
export const CATS = ['Jackets', 'Tops', 'Jeans', 'Joggers', 'Trainers', 'Football shirts', 'Games and tech', 'Home', 'Other'];
export const BUY_PLACES = ['Charity shop', 'Car boot', 'Vinted', 'eBay', 'Facebook', 'Shop sale', 'Other'];
export const SELL_PLACES = ['Vinted', 'eBay', 'Facebook', 'Depop', 'In person', 'Other'];

export type Sale = { price: number; fees: number; where: string; on: string; at: number; ref?: string };
export type Item = { id: string; name: string; cat: string; cost: number; where: string; bought: string; photo?: string; notes?: string; buyRef?: string; sold: Sale | null };
export type Sold = Item & { sold: Sale };

export const r2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;
export function gbp(x: number) {
  const v = r2(x), a = Math.abs(v), whole = a % 1 === 0;
  const [i, d] = a.toFixed(2).split('.');
  return (v < 0 ? '-' : '') + '£' + i.replace(/\B(?=(\d{3})+$)/g, ',') + (whole ? '' : '.' + d);
}
export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
/** Turns what someone typed into pounds. null = blank, NaN = not a number. */
export function money(t: string): number | null {
  const s = t.trim().replace(/[£,\s]/g, '');
  if (!s) return null;
  return /^(\d+(\.\d*)?|\.\d+)$/.test(s) ? r2(Number(s)) : NaN;
}

export const toKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const today = () => toKey(new Date());
export const gap = (a: string, b: string) => Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 864e5);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const nice = (k: string) => { const d = fromKey(k); return `${d.getDate()} ${MON[d.getMonth()]}`; };

export const isSold = (i: Item): i is Sold => !!i.sold;
export const profit = (i: Sold) => r2(i.sold.price - i.sold.fees - i.cost);

export function summary(items: Item[], now = today()) {
  const sold = items.filter(isSold), stock = items.filter((i) => !i.sold);
  const pot = r2(START + sold.reduce((a, i) => a + profit(i), 0));
  const stuck = r2(stock.reduce((a, i) => a + i.cost, 0));
  let step = 0;
  STEPS.forEach((x, i) => { if (pot >= x) step = i; });
  const first = items.map((i) => i.bought).sort()[0];
  const cash = r2(pot - stuck);
  return { sold, stock, pot, stuck, cash, step, next: STEPS[step + 1] as number | undefined, done: step === STEPS.length - 1,
    bust: items.length > 0 && !stock.length && cash <= 0, first, day: first ? Math.max(1, gap(first, now) + 1) : 1 };
}
export type Summary = ReturnType<typeof summary>;

const bySale = (a: Sold, b: Sold) => (a.sold.on === b.sold.on ? a.sold.at - b.sold.at : a.sold.on < b.sold.on ? -1 : 1);
/** The pot, step and day as they stood straight after one sale. Used on the share picture. */
export function momentOf(items: Item[], id: string) {
  const all = items.filter(isSold).sort(bySale), k = all.findIndex((i) => i.id === id);
  const s = summary(all.slice(0, k + 1)), first = summary(items).first;
  return { pot: s.pot, step: s.step, day: first && all[k] ? Math.max(1, gap(first, all[k].sold.on) + 1) : 1 };
}
export function potHistory(items: Item[]) {
  let p = START;
  return [START, ...items.filter(isSold).sort(bySale).map((i) => (p = r2(p + profit(i))))];
}

export function buyError(p: { name: string; cost: number | null; bought: string }, items: Item[], editing?: Item): string | null {
  const cash = summary(items).cash + (editing && !editing.sold ? editing.cost : 0);
  if (!p.name.trim()) return 'Give it a name first.';
  if (p.cost === null || Number.isNaN(p.cost)) return 'Type what you paid, like 6 or 6.50. Use 0 if it was free.';
  if (!editing?.sold && p.cost > r2(cash)) return `You’ve only got ${gbp(Math.max(0, cash))} to spend. The rule is to use the pot and nothing else.`;
  if (p.bought > today()) return 'That date hasn’t happened yet.';
  if (editing?.sold && p.bought > editing.sold.on) return 'You can’t buy it after you sold it. Check the date.';
  return null;
}
export function saleError(p: { price: number | null; fees: number | null; on: string }, item: Item): string | null {
  if (p.price === null || Number.isNaN(p.price)) return 'Type what it sold for, like 25.';
  if (Number.isNaN(p.fees)) return 'Check the postage and fees.';
  if (p.on < item.bought) return 'It can’t sell before you bought it. Check the date.';
  if (p.on > today()) return 'That date hasn’t happened yet.';
  return null;
}

/** The most you should pay: half of what is left after postage and fees doubles your money. */
export function whatToPay(sells: number, fees: number) {
  const left = r2(sells - fees);
  return { left, max: left > 0 ? Math.floor(left * 50) / 100 : 0 };
}

export function byCategory(items: Item[]) {
  const m = new Map<string, Sold[]>();
  items.filter(isSold).forEach((i) => m.set(i.cat, [...(m.get(i.cat) || []), i]));
  return [...m].map(([cat, l]) => ({ cat, count: l.length, avg: r2(l.reduce((a, i) => a + profit(i), 0) / l.length), days: Math.round(l.reduce((a, i) => a + gap(i.bought, i.sold.on), 0) / l.length) })).sort((a, b) => b.avg - a.avg);
}
export function personalTips(items: Item[], now = today()): string[] {
  const s = summary(items, now), o: string[] = [], g = byCategory(items).filter((c) => c.count > 1);
  if (g[0] && g[0].avg > 0) o.push(`${g[0].cat} make you ${gbp(g[0].avg)} each on average and sell ${g[0].days ? `in about ${plural(g[0].days, 'day')}` : 'the same day'}. ${g.length > 1 ? `${g[g.length - 1].cat} make ${gbp(g[g.length - 1].avg)}.` : 'Buy more of those.'}`);
  const old = s.stock.filter((i) => gap(i.bought, now) >= 14).sort((a, b) => (a.bought < b.bought ? -1 : 1))[0];
  if (old) o.push(`You’ve had ${old.name} for ${plural(gap(old.bought, now), 'day')}. Drop the price or redo the photos.`);
  if (s.stock.length && s.stuck > s.pot * 0.7) o.push(`${gbp(s.stuck)} of your ${gbp(s.pot)} is stuck in unsold stuff. Sell something before you buy again.`);
  const bad = s.sold.filter((i) => profit(i) < 0).length;
  if (bad) o.push(`You’ve lost money on ${plural(bad, 'flip')}. Check sold prices before you buy, not asking prices.`);
  return o;
}
export function stats(items: Item[]) {
  const s = summary(items), l = s.sold;
  if (!l.length) return null;
  const best = [...l].sort((a, b) => profit(b) - profit(a))[0], quick = [...l].sort((a, b) => gap(a.bought, a.sold.on) - gap(b.bought, b.sold.on))[0];
  const cost = l.reduce((a, i) => a + i.cost, 0), made = r2(s.pot - START);
  return { made, best, quick, avgDays: Math.round(l.reduce((a, i) => a + gap(i.bought, i.sold.on), 0) / l.length), winRate: Math.round((l.filter((i) => profit(i) > 0).length / l.length) * 100), back: cost > 0 ? Math.round((made / cost) * 100) : null, fees: r2(l.reduce((a, i) => a + i.sold.fees, 0)), takings: r2(l.reduce((a, i) => a + i.sold.price, 0)) };
}
export function badges(items: Item[]) {
  const l = items.filter(isSold), top = Math.max(...potHistory(items)), step = STEPS.filter((x) => top >= x).length;
  return [
    { name: 'First flip', how: 'Sell your first item', got: l.length >= 1 },
    { name: 'Doubled it', how: 'Double your money on one item', got: l.some((i) => i.cost > 0 && i.sold.price - i.sold.fees >= i.cost * 2) },
    { name: 'Quick sale', how: 'Sell something within 3 days', got: l.some((i) => gap(i.bought, i.sold.on) <= 3) },
    { name: 'High five', how: 'Sell five items', got: l.length >= 5 },
    { name: 'Three figures', how: 'Get your pot to £100', got: step >= 4 },
    { name: 'Bounced back', how: 'Make a profit straight after a loss', got: [...l].sort(bySale).some((i, k, a) => k > 0 && profit(a[k - 1]) < 0 && profit(i) > 0) },
    { name: 'Twenty up', how: 'Sell twenty items', got: l.length >= 20 },
    { name: 'The grand', how: 'Get your pot to £1,000', got: step >= 8 },
  ];
}

/** Finds likely sale prices in the words read from a screenshot. Best guess first. */
export function pricesFrom(lines: string[]) {
  const good = /sold|item price|you.?(ve|ll)? ?(earn|receive|get|made)|sale price|subtotal|order total|total/i, bad = /postage|delivery|shipping|protection|fee|discount|refund|balance|was /i;
  const rows = lines.flatMap((l) => l.split(/\n/)).map((l) => l.trim()).filter(Boolean), found: { amount: number; label: string; score: number }[] = [];
  rows.forEach((row, i) => {
    for (const m of row.matchAll(/(?:£|GBP\s?)\s?(\d{1,3}(?:,\d{3})+|\d+)([.,]\d{2})?(?!\d)/gi)) {
      const amount = r2(Number(m[1].replace(/,/g, '')) + (m[2] ? Number('0.' + m[2].slice(1)) : 0));
      const alone = row.replace(m[0], '').trim() === '', label = alone && i > 0 && !/£/.test(rows[i - 1]) ? rows[i - 1] : row.replace(m[0], '').trim();
      found.push({ amount, label, score: (good.test(label) ? 2 : 0) - (bad.test(label) ? 3 : 0) });
    }
  });
  const best = new Map<number, (typeof found)[0]>();
  found.filter((f) => f.amount > 0).forEach((f) => { const o = best.get(f.amount); if (!o || f.score > o.score) best.set(f.amount, f); });
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, 4);
}

export type ListingInput = { brand: string; what: string; size: string; colour: string; condition: string; flaws: string };
export function listing(p: ListingInput) {
  const t = (s: string) => s.trim().replace(/\s+/g, ' '), brand = t(p.brand), what = t(p.what), size = t(p.size), colour = t(p.colour), flaws = t(p.flaws);
  const title = [brand, colour, what, size && `size ${size}`].filter(Boolean).join(' ');
  const body = [`${[brand, what].filter(Boolean).join(' ')}${colour ? ` in ${colour.toLowerCase()}` : ''}.`, size && `Size: ${size}`, p.condition && `Condition: ${p.condition}`, flaws ? `Worth knowing: ${flaws}` : 'See the photos for the exact condition.', 'Posted quickly and packed well. Message me with any questions.'].filter(Boolean).join('\n');
  return { title: title.charAt(0).toUpperCase() + title.slice(1), body };
}

export function toCsv(items: Item[]) {
  // A leading = + - @ can run as a formula in Excel, so those cells get a quote mark first.
  const q = (v: string | number) => { const s = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : String(v); return `"${s.replace(/"/g, '""')}"`; };
  const rows = items.map((i) => [i.name, i.cat, i.where, i.bought, i.cost, i.sold?.where ?? '', i.sold?.on ?? '', i.sold?.price ?? '', i.sold?.fees ?? '', isSold(i) ? profit(i) : ''].map(q).join(','));
  return [['Item', 'Type', 'Bought from', 'Bought on', 'Paid', 'Sold on site', 'Sold on', 'Sold for', 'Postage and fees', 'Profit'].map(q).join(','), ...rows].join('\r\n');
}
const isDay = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && toKey(fromKey(x)) === x, isAmt = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;
/** Checks a backup file before it replaces anything. */
export function cleanItems(x: unknown): Item[] | null {
  if (!Array.isArray(x)) return null;
  const o: Item[] = [], seen = new Set<string>();
  for (const i of x) {
    if (!i || typeof i.id !== 'string' || seen.has(i.id) || typeof i.name !== 'string' || !isAmt(i.cost) || !isDay(i.bought)) return null;
    const s = i.sold;
    if (s && (!isAmt(s.price) || !isAmt(s.fees) || !isDay(s.on))) return null;
    seen.add(i.id);
    o.push({ id: i.id, name: i.name.slice(0, 60), cat: String(i.cat ?? 'Other'), cost: i.cost, where: String(i.where ?? 'Other'), bought: i.bought, photo: typeof i.photo === 'string' && /^[\w-]+\.jpg$/.test(i.photo) ? i.photo : undefined, notes: typeof i.notes === 'string' ? i.notes : undefined, ...(typeof i.buyRef === 'string' ? { buyRef: i.buyRef } : {}), sold: s ? { price: s.price, fees: s.fees, on: s.on, where: String(s.where ?? 'Other'), at: Number(s.at) || 0, ...(typeof s.ref === 'string' ? { ref: s.ref } : {}) } : null });
  }
  return o;
}

export type ShopSale = { ref: string; title: string; price: number; fees: number; on: string };
const words = (t: string) => new Set(t.toLowerCase().replace(/[’']/g, '').match(/[a-z0-9]{2,}/g) ?? []);
/** Sales from eBay that aren't logged yet, each with the unsold items it could be. The closest name comes first. */
export function matchSales(items: Item[], sales: ShopSale[], ignored: string[]) {
  const used = new Set([...ignored, ...items.map((i) => i.sold?.ref)]);
  return sales.filter((x) => !used.has(x.ref)).sort((a, b) => b.on.localeCompare(a.on)).map((sale) => {
    const w = words(sale.title), rank = (i: Item) => { const n = words(i.name); return n.size ? [...n].filter((x) => w.has(x)).length / n.size : 0; };
    const could = items.filter((i) => !i.sold && i.bought <= sale.on).map((item) => ({ item, score: rank(item) })).sort((a, b) => b.score - a.score);
    return { sale, could: could.slice(0, 5).map((x) => x.item), sure: (could[0]?.score ?? 0) >= 0.5 && (could[0]?.score ?? 0) > (could[1]?.score ?? 0) };
  });
}

/** What the leaderboard gets. Totals only, never what you bought or sold. */
export function scores(items: Item[], now = today()) {
  const s = summary(items, now), month = now.slice(0, 7), add = (l: Sold[]) => ({ profit: r2(l.reduce((a, i) => a + profit(i), 0)), sold: l.length, takings: r2(l.reduce((a, i) => a + i.sold.price, 0)) });
  const all = add(s.sold), m = add(s.sold.filter((i) => i.sold.on.startsWith(month)));
  return { pot: s.pot, step: s.step, ...all, month, m_profit: m.profit, m_sold: m.sold, m_takings: m.takings };
}
