// eBay rules with no server code in them, so they can be tested. Used by the ebay and ebay-public functions.
import { createHash, createVerify } from 'node:crypto';

export type EbayEnv = { id: string; secret: string; ruName: string; sandbox?: boolean };
export type EbaySale = { ref: string; title: string; price: number; fees: number; on: string };
type Fetch = typeof fetch;
export const SCOPES = ['https://api.ebay.com/oauth/api_scope/sell.fulfillment.readonly', 'https://api.ebay.com/oauth/api_scope/commerce.identity.readonly'];
const host = (e: { sandbox?: boolean }, name: string) => `https://${name}.${e.sandbox ? 'sandbox.' : ''}ebay.com`;

export function consentUrl(e: EbayEnv, state: string) {
  return `${host(e, 'auth')}/oauth2/authorize?${new URLSearchParams({ client_id: e.id, redirect_uri: e.ruName, response_type: 'code', scope: SCOPES.join(' '), state })}`;
}
async function token(e: EbayEnv, body: Record<string, string>, f: Fetch) {
  const r = await f(`${host(e, 'api')}/identity/v1/oauth2/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: `Basic ${btoa(`${e.id}:${e.secret}`)}` }, body: new URLSearchParams(body).toString() });
  if (!r.ok) throw new Error(r.status === 400 || r.status === 401 ? 'reconnect' : 'ebay is down');
  return await r.json() as { access_token: string; refresh_token?: string };
}
export const swapCode = (e: EbayEnv, code: string, f: Fetch = fetch) => token(e, { grant_type: 'authorization_code', code, redirect_uri: e.ruName }, f);
export const freshToken = async (e: EbayEnv, refresh: string, f: Fetch = fetch) => (await token(e, { grant_type: 'refresh_token', refresh_token: refresh, scope: SCOPES.join(' ') }, f)).access_token;
export async function whoIs(e: EbayEnv, access: string, f: Fetch = fetch) {
  const r = await f(`${host(e, 'apiz')}/commerce/identity/v1/user/`, { headers: { Authorization: `Bearer ${access}` } });
  if (!r.ok) throw new Error('ebay is down');
  return (await r.json()).userId as string;
}

// deno-lint-ignore no-explicit-any
type Json = any;
const gbpOf = (a: Json) => (a?.currency === 'GBP' && Number.isFinite(Number(a.value)) ? Number(a.value) : null);
const r2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;
/** One sale per item. Leaves out cancelled, fully refunded and non-pound orders. */
export function salesFrom(orders: Json[]): EbaySale[] {
  return orders.flatMap((o) => {
    if (o.cancelStatus?.cancelState === 'CANCELED' || !['PAID', 'PARTIALLY_REFUNDED'].includes(o.orderPaymentStatus)) return [];
    const lines = (o.lineItems ?? []).map((l: Json) => ({ l, cost: gbpOf(l.lineItemCost) })).filter((x: { cost: number | null }) => x.cost !== null);
    const all = lines.reduce((a: number, x: { cost: number }) => a + x.cost, 0), fee = gbpOf(o.totalMarketplaceFee) ?? 0;
    // An order's fee is shared between its items by price.
    return lines.map(({ l, cost }: { l: Json; cost: number }) => ({ ref: `ebay:${o.orderId}:${l.lineItemId}`, title: String(l.title ?? 'eBay item').slice(0, 120), price: r2(cost), fees: r2(all ? (fee * cost) / all : 0), on: String(o.creationDate).slice(0, 10) }));
  });
}
/** eBay only gives the last 90 days. */
export async function recentSales(e: EbayEnv, access: string, f: Fetch = fetch, now = Date.now()) {
  const from = new Date(now - 89 * 864e5).toISOString(), out: EbaySale[] = [];
  for (let offset = 0; offset < 1000; offset += 200) {
    const r = await f(`${host(e, 'api')}/sell/fulfillment/v1/order?${new URLSearchParams({ filter: `creationdate:[${from}..]`, limit: '200', offset: String(offset) })}`, { headers: { Authorization: `Bearer ${access}` } });
    if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'reconnect' : 'ebay is down');
    const j = await r.json();
    out.push(...salesFrom(j.orders ?? []));
    if (offset + 200 >= (j.total ?? 0)) break;
  }
  return out;
}

// Things they bought. eBay only offers this through its older XML service, which it plans to switch off on 30 June 2027.
const tag = (x: string, t: string) => x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`))?.[1] ?? '';
const plain = (t: string) => t.replace(/^<!\[CDATA\[|\]\]>$/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');
const pounds = (x: string, t: string) => { const m = x.match(new RegExp(`<${t} currencyID="GBP">([\\d.]+)</${t}>`)); return m ? Number(m[1]) : null; };
export function buysFrom(xml: string): EbaySale[] {
  return [...xml.matchAll(/<Order>([\s\S]*?)<\/Order>/g)].flatMap(([, o]) => {
    const paid = pounds(o, 'AmountPaid'), when = tag(o, 'PaidTime');
    if (!when || paid === null || /^(Cancelled|Inactive)$/.test(tag(o, 'OrderStatus')) || /CancelComplete/.test(tag(o, 'CancelStatus'))) return [];
    const lines = [...o.matchAll(/<Transaction>([\s\S]*?)<\/Transaction>/g)].map(([, t]) => ({ id: tag(t, 'OrderLineItemID'), title: plain(tag(t, 'Title')), cost: (pounds(t, 'TransactionPrice') ?? 0) * (Number(tag(t, 'QuantityPurchased')) || 1) })).filter((t) => t.id);
    const all = lines.reduce((a, t) => a + t.cost, 0);
    // What they really paid, postage included, shared between the items by price.
    return lines.map((t) => ({ ref: `ebuy:${t.id}`, title: t.title.slice(0, 120) || 'eBay item', price: r2(all ? (paid * t.cost) / all : paid / lines.length), fees: 0, on: when.slice(0, 10) }));
  });
}
export async function recentBuys(e: EbayEnv, access: string, f: Fetch = fetch, now = Date.now()) {
  const out: EbaySale[] = [], iso = (n: number) => new Date(n).toISOString();
  for (let page = 1; page <= 10; page++) {
    const r = await f(`${host(e, 'api')}/ws/api.dll`, { method: 'POST', headers: { 'Content-Type': 'text/xml', 'X-EBAY-API-CALL-NAME': 'GetOrders', 'X-EBAY-API-SITEID': '3', 'X-EBAY-API-COMPATIBILITY-LEVEL': '1349', 'X-EBAY-API-IAF-TOKEN': access },
      body: `<?xml version="1.0" encoding="utf-8"?><GetOrdersRequest xmlns="urn:ebay:apis:eBLBaseComponents"><DetailLevel>ReturnAll</DetailLevel><OrderRole>Buyer</OrderRole><OrderStatus>All</OrderStatus><CreateTimeFrom>${iso(now - 89 * 864e5)}</CreateTimeFrom><CreateTimeTo>${iso(now)}</CreateTimeTo><Pagination><EntriesPerPage>100</EntriesPerPage><PageNumber>${page}</PageNumber></Pagination></GetOrdersRequest>` });
    const x = await r.text();
    if (!r.ok || !/<Ack>(Success|Warning)<\/Ack>/.test(x)) throw new Error('ebay is down');
    out.push(...buysFrom(x));
    if (tag(x, 'HasMoreOrders') !== 'true') break;
  }
  return out;
}

export type Claim = { sale: string; buy?: string | null };
export type Checked = { sale_ref: string; sold_on: string; price: number; fees: number; buy_ref: string | null; cost: number | null };
/** The heart of the checked leaderboard. The app only says which sale goes with which buy. Every price comes from eBay. */
export function checkClaims(claims: Claim[], sales: EbaySale[], buys: EbaySale[]): Checked[] {
  const s = new Map(sales.map((x) => [x.ref, x])), b = new Map(buys.map((x) => [x.ref, x])), usedS = new Set<string>(), usedB = new Set<string>();
  return claims.slice(0, 500).flatMap((c) => {
    const sale = s.get(String(c?.sale)), buy = b.get(String(c?.buy));
    if (!sale || usedS.has(sale.ref)) return [];
    usedS.add(sale.ref);
    const ok = buy && buy.on <= sale.on && !usedB.has(buy.ref); if (ok) usedB.add(buy.ref);
    return [{ sale_ref: sale.ref, sold_on: sale.on, price: sale.price, fees: sale.fees, buy_ref: ok ? buy.ref : null, cost: ok ? buy.price : null }];
  });
}

/** eBay checks you own the address by asking for this. The order of the three parts matters. */
export const challenge = (code: string, verify: string, endpoint: string) => createHash('sha256').update(code).update(verify).update(endpoint).digest('hex');
/** Proves a "delete this person's data" message really came from eBay. */
export async function isFromEbay(e: EbayEnv, body: string, header: string | null, f: Fetch = fetch) {
  try {
    const s = JSON.parse(atob(header ?? ''));
    if (!/^[\w-]+$/.test(s.kid)) return false;
    const app = await token(e, { grant_type: 'client_credentials', scope: 'https://api.ebay.com/oauth/api_scope' }, f);
    const r = await f(`${host(e, 'api')}/commerce/notification/v1/public_key/${s.kid}`, { headers: { Authorization: `Bearer ${app.access_token}` } });
    if (!r.ok) return false;
    const raw = String((await r.json()).key).replace(/-----[^-]+-----|\s/g, ''), pem = `-----BEGIN PUBLIC KEY-----\n${raw.match(/.{1,64}/g)!.join('\n')}\n-----END PUBLIC KEY-----`;
    return createVerify('SHA1').update(body).verify(pem, s.signature, 'base64');
  } catch { return false; }
}

const bytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const aes = (k: string) => crypto.subtle.importKey('raw', bytes(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
/** eBay logins are scrambled before they're stored, so a leaked database is no use without the key. */
export async function lock(text: string, key: string) { const iv = crypto.getRandomValues(new Uint8Array(12)); return `${b64(iv)}.${b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(key), new TextEncoder().encode(text))))}`; }
export async function unlock(text: string, key: string) { const [iv, d] = text.split('.'); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(iv) }, await aes(key), bytes(d))); }
