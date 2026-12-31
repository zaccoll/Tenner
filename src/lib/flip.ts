// "Flip or skip?" The rules behind it, for shops, car boots and online listings. No phone code, so it's easy to test.
// Prices are always typed in by the person. eBay's API terms (section 9.6) don't allow its data to be used to suggest prices,
// so don't wire the eBay API into this without eBay's written permission.
import { gbp, r2, START, STEPS, summary, today, type Item } from './engine';

const BRANDS = ['Ralph Lauren', 'Polo Ralph Lauren', 'The North Face', 'Stone Island', 'CP Company', 'Carhartt', 'Nike', 'Jordan', 'adidas', 'New Balance', 'Asics', 'Levi’s', 'Patagonia', 'Barbour', 'Burberry', 'Lacoste', 'Tommy Hilfiger', 'Hugo Boss', 'Fred Perry', 'Umbro', 'Kappa', 'Puma', 'Reebok', 'Champion', 'Dickies', 'Stussy', 'Supreme', 'Corteiz', 'Trapstar', 'Moncler', 'Canada Goose', 'Arc’teryx', 'Berghaus', 'Columbia', 'Helly Hansen', 'Napapijri', 'Diesel', 'Armani', 'Gucci', 'Prada', 'Dr. Martens', 'Clarks', 'Timberland', 'Vans', 'Converse', 'Superdry', 'Ted Baker', 'AllSaints', 'Reiss', 'COS', 'Zara', 'Uniqlo', 'Represent', 'Cole Buxton', 'Garms Affiliated', 'LEGO', 'Nintendo', 'PlayStation', 'Xbox', 'Le Creuset', 'Denby', 'Wedgwood'];
const FAKED = ['Ralph Lauren', 'North Face', 'Stone Island', 'CP Company', 'Nike', 'Jordan', 'Supreme', 'Corteiz', 'Trapstar', 'Moncler', 'Canada Goose', 'Burberry', 'Gucci', 'Prada', 'Armani', 'Stussy', 'Represent', 'Arc’teryx'];
const flat = (t: string) => t.toLowerCase().replace(/[’'.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(), inside = (t: string, b: string) => ` ${flat(t)} `.includes(` ${flat(b)} `);
export const oftenFaked = (t: string) => FAKED.some((b) => inside(t, b));

/** Turns the words on a label into something worth searching for. */
export function fromLabel(lines: string[]): string {
  const all = lines.flatMap((l) => l.split(/\n/)).map((l) => l.trim()).filter(Boolean), text = all.join(' ');
  const brand = BRANDS.filter((b) => inside(text, b)).sort((a, b) => b.length - a.length)[0];
  const size = text.match(/\b(?:size|uk)\s*[:.]?\s*(\d{1,2}(?:\.5)?|XXS|XS|S|M|L|XL|XXL|XXXL)\b/i)?.[1] ?? all.find((l) => /^(XXS|XS|S|M|L|XL|XXL|XXXL|W?\d{2}\s?[xX/ ]\s?L?\d{2})$/i.test(l));
  // Shoe and clothing codes, like CT8527-100, find the exact item.
  const code = text.match(/\b(?=[A-Z0-9-]*\d{3})(?=[A-Z0-9-]*[A-Z])[A-Z0-9]{4,8}(?:-\d{3})?\b/)?.[0];
  const junk = /made in|wash|iron|bleach|tumble|dry clean|cotton|polyester|elastane|nylon|wool|%|www|\.com|^\W*$|^\d+$|^(size|uk|eu|us|cm)\b/i;
  const words = brand ? '' : all.filter((l) => !junk.test(l) && l !== size && /[a-z]{3}/i.test(l)).slice(0, 2).join(' ').split(/\s+/).slice(0, 5).join(' ');
  return [brand ?? words, code, size && `size ${size.toUpperCase()}`].filter(Boolean).join(' ').trim();
}

export type Listing = { name: string; price: number | null; delivery: number | null };
/** Picks the title, price and delivery out of a screenshot of someone's listing. */
export function fromListing(lines: string[]): Listing {
  const all = lines.flatMap((l) => l.split(/\n/)).map((l) => l.trim()).filter(Boolean), prices: { n: number; about: string }[] = [];
  all.forEach((l, i) => { for (const m of l.matchAll(/£\s?(\d{1,3}(?:,\d{3})+|\d+)(?:[.,](\d{2}))?(?!\d)/g)) prices.push({ n: r2(Number(m[1].replace(/,/g, '')) + Number(`0.${m[2] ?? 0}`)), about: l.replace(m[0], '').trim() ? l : [/post|deliver|shipping|was /i.test(all[i - 1] ?? '') && !/£|free/i.test(all[i - 1]) && all[i - 1], /^incl/i.test(all[i + 1] ?? '') && all[i + 1]].filter(Boolean).join(' ') }); });
  const post = /post|deliver|shipping|p&p|courier/i, was = /was |rrp|save|off\b|% /i, main = prices.filter((p) => !post.test(p.about) && !was.test(p.about) && p.n > 0);
  // Vinted adds buyer protection on top, and that is what you really pay.
  const price = main.find((p) => /includes|incl|protection/i.test(p.about)) ?? main[0];
  const junk = /£|·|^\d|buy now|make an offer|message|add to|basket|bag|favourite|reviews?|sold by|seller|condition|brand new|uploaded|ago|protection|postage|delivery|description|details|size|colour|view|item|menu|search|follow|watch|vinted|ebay|marketplace|facebook/i;
  const ok = all.filter((l) => /[a-z]{3}/i.test(l) && !junk.test(l) && l.length < 90), branded = ok.filter((l) => BRANDS.some((b) => inside(l, b))).sort((a, b) => b.split(/\s+/).length - a.split(/\s+/).length)[0];
  const free = all.some((l) => /free (postage|delivery|shipping|p&p)/i.test(l)), sent = prices.find((p) => post.test(p.about));
  return { name: (branded ?? ok.sort((a, b) => b.split(/\s+/).length - a.split(/\s+/).length)[0] ?? '').slice(0, 60), price: price?.n ?? null, delivery: free ? 0 : sent?.n ?? null };
}

export type Verdict = { call: 'flip' | 'haggle' | 'skip'; title: string; why: string; offer?: number };
/** The middle of the sold prices they typed, so one silly price doesn't throw it off. */
export function middle(l: number[]) { const s = [...l].sort((a, b) => a - b), k = Math.floor(s.length / 2); return s.length % 2 ? s[k] : r2((s[k - 1] + s[k]) / 2); }
/** `delivery` is what it costs to get an online buy sent to you. `offer` is always the item price, without delivery. */
export function verdict(soldFor: number[], ask: number, costs: number, delivery = 0): Verdict {
  const sells = middle(soldFor), left = r2(sells - costs), pay = r2(ask + delivery), made = r2(left - pay), most = Math.floor(left - delivery * 2) / 2;
  const at = `At ${gbp(ask)}${delivery ? ` plus ${gbp(delivery)} delivery` : ''}`;
  if (left <= 0) return { call: 'skip', title: 'Skip it', why: 'Postage and fees eat the whole sale.' };
  if (pay <= left / 2) return { call: 'flip', title: 'Flip it', why: pay > 0 ? `You’d make about ${gbp(made)}, so you’d at least double your money.` : `It’s free, so all ${gbp(made)} is yours.` };
  if (most >= 1 && most < ask) return { call: 'haggle', offer: most, title: `Offer ${gbp(most)}`, why: made > 0 ? `${at} you’d only make about ${gbp(made)}. Get it for ${gbp(most)} and you double your money.` : `${at} you’d ${made < 0 ? `lose about ${gbp(-made)}` : 'make nothing'}. Only buy it if they’ll take ${gbp(most)}.` };
  return { call: 'skip', title: 'Skip it', why: `You’d ${made < 0 ? `lose about ${gbp(-made)}` : `only make about ${gbp(made)}`}. It isn’t worth the hassle.` };
}
export const soldLinks = (q: string) => ({ ebay: `https://www.ebay.co.uk/sch/i.html?_nkw=${encodeURIComponent(q.trim())}&LH_Sold=1&LH_Complete=1`, vinted: `https://www.vinted.co.uk/catalog?search_text=${encodeURIComponent(q.trim())}` });

/** When they'd reach £1,000 if the pot keeps growing at the same speed. Needs three sales over five days to say anything. */
export function forecast(items: Item[], now = today()): Date | 'far' | null {
  const s = summary(items, now);
  if (s.done || s.sold.length < 3 || s.day < 5 || s.pot <= START) return null;
  const days = Math.ceil((Math.log(STEPS[STEPS.length - 1] / s.pot) / Math.log(s.pot / START)) * s.day);
  if (days > 730) return 'far';
  const [y, m, d] = now.split('-').map(Number);
  return new Date(y, m - 1, d + days, 12);
}
