import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSign, generateKeyPairSync, createHash } from 'node:crypto';
import { awinDeals, checkShop, mayVisit, saleIn } from '../supabase/functions/_shared/sales.ts';
import { buysFrom, challenge, checkClaims, consentUrl, isFromEbay, lock, recentBuys, recentSales, salesFrom, unlock } from '../supabase/functions/_shared/ebay.ts';
import { cleanItems, matchSales, type Item } from '../src/lib/engine';
const E = { id: 'a', secret: 'b', ruName: 'Zac-Tenner-x' }, res = (b: unknown, status = 200) => new Response(typeof b === 'string' ? b : JSON.stringify(b), { status });
const web = (m: Record<string, () => Response>) => (async (u: string | URL | Request) => { const k = Object.keys(m).find((x) => String(u).startsWith(x)); if (!k) throw new Error('no page ' + u); return m[k](); }) as typeof fetch;

test('spots the sale headline and ignores other offers', () => {
  assert.equal(saleIn('<h1>Winter <b>Sale</b></h1><p>Up to <span>60%</span> off</p><p>up to 40% off bags</p>'), 'Up to 60% off');
  assert.equal(saleIn('<script>var x="up to 70% off"</script><p>New in</p>'), null);
  assert.equal(saleIn('<p>Students save up to 20% off all year</p>'), null);
  assert.equal(saleIn('<p>Up to 99% off</p>'), null);
});
test('follows robots.txt', () => {
  assert.equal(mayVisit('User-agent: *\nDisallow: /', '/sale'), false);
  assert.equal(mayVisit('User-agent: *\nDisallow: /basket\nDisallow: /*?sort=', '/sale'), true);
  assert.equal(mayVisit('User-agent: *\nDisallow: /a\nAllow: /a/sale', '/a/sale'), true);
  assert.equal(mayVisit('User-agent: Bad\nUser-agent: TennerSalesBot\nDisallow: /\n\nUser-agent: *\nAllow: /', '/'), false);
  assert.equal(mayVisit('User-agent: *\nDisallow: /*.pdf$', '/x.pdf'), false);
  assert.equal(mayVisit('', '/'), true);
});
test('checks a shop politely', async () => {
  const s = { id: '1', name: 'X', url: 'https://x.test/sale' };
  assert.deepEqual(await checkShop(s, web({ 'https://x.test/robots': () => res('', 404), 'https://x.test/sale': () => res('Up to 50% off') })), { status: 'sale', note: 'Up to 50% off' });
  assert.equal((await checkShop(s, web({ 'https://x.test/robots': () => res('User-agent: *\nDisallow: /sale') }))).status, 'not allowed');
  assert.equal((await checkShop(s, web({ 'https://x.test/robots': () => res(''), 'https://x.test/sale': () => res('no', 403) }))).status, 'blocked');
  assert.equal((await checkShop(s, web({}))).status, 'error');
});
test('Awin offers: best per shop, marked as ads, no expired ones', async () => {
  const p = (name: string, title: string, endDate: string) => ({ advertiser: { name, joined: true }, title, endDate, urlTracking: 'https://awin1.test/' + title.length });
  const l = await awinDeals('1', 'k', web({ 'https://api.awin.com': () => res({ data: [p('END UK', '20% off', '2027-01-09T00:00:00.000'), p('END UK', 'Up to 60% off', '2027-01-09T00:00:00.000'), p('Old', '50% off', '2026-12-01T00:00:00.000')] }) }), new Date('2026-12-31'));
  assert.deepEqual(l.map((x) => [x.name, x.note, x.ad, x.ends_at]), [['END', 'Up to 60% off', true, '2027-01-09T00:00:00.000Z']]);
});
const order = (o: object = {}) => ({ orderId: '1', creationDate: '2026-12-30T10:00:00.000Z', orderPaymentStatus: 'PAID', totalMarketplaceFee: { value: '3.00', currency: 'GBP' }, lineItems: [{ lineItemId: 'a', title: 'Levi’s Denim Jacket M', lineItemCost: { value: '20.00', currency: 'GBP' } }, { lineItemId: 'b', title: 'Mug', lineItemCost: { value: '10.00', currency: 'GBP' } }], ...o });
test('eBay orders become sales, with fees shared out', () => {
  assert.deepEqual(salesFrom([order()]).map((s) => [s.ref, s.price, s.fees, s.on]), [['ebay:1:a', 20, 2, '2026-12-30'], ['ebay:1:b', 10, 1, '2026-12-30']]);
  assert.equal(salesFrom([order({ cancelStatus: { cancelState: 'CANCELED' } }), order({ orderPaymentStatus: 'FULLY_REFUNDED' }), order({ lineItems: [{ lineItemId: 'z', lineItemCost: { value: '5', currency: 'USD' } }] })]).length, 0);
});
test('eBay reads every page, and says when to reconnect', async () => {
  let n = 0;
  assert.equal((await recentSales(E, 't', (async () => { n++; return res({ total: 350, orders: [order({ orderId: String(n) })] }); }) as typeof fetch)).length, 4); assert.equal(n, 2);
  await assert.rejects(recentSales(E, 't', (async () => res('', 401)) as typeof fetch), /reconnect/);
  assert.match(consentUrl(E, 'st'), /^https:\/\/auth\.ebay\.com\/oauth2\/authorize\?client_id=a&redirect_uri=Zac-Tenner-x&response_type=code&scope=.*readonly&state=st$/);
});
test('only real eBay messages can delete data', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' }), body = '{"metadata":{}}', pem = publicKey.export({ type: 'spki', format: 'pem' }).toString().replace(/\n/g, '');
  const f = web({ 'https://api.ebay.com/identity': () => res({ access_token: 'x' }), 'https://api.ebay.com/commerce/notification/v1/public_key/k1': () => res({ key: pem }) });
  const head = btoa(JSON.stringify({ kid: 'k1', signature: createSign('SHA1').update(body).sign(privateKey, 'base64') }));
  assert.equal(await isFromEbay(E, body, head, f), true); assert.equal(await isFromEbay(E, body + ' ', head, f), false); assert.equal(await isFromEbay(E, body, null, f), false);
  assert.equal(challenge('a', 'b', 'c'), createHash('sha256').update('abc').digest('hex'));
});
test('eBay logins are stored scrambled', async () => { const k = btoa('x'.repeat(32)), l = await lock('secret', k); assert.ok(!l.includes('secret')); assert.equal(await unlock(l, k), 'secret'); await assert.rejects(unlock(l, btoa('y'.repeat(32)))); });
test('eBay sales are matched to flips once', () => {
  const i = (id: string, name: string, bought = '2026-12-01', ref?: string): Item => ({ id, name, cat: 'Other', cost: 1, where: 'x', bought, sold: ref ? { price: 1, fees: 0, where: 'eBay', on: bought, at: 1, ref } : null });
  const s = salesFrom([order()]), m = matchSales([i('1', 'Boots'), i('2', 'Levi’s jacket'), i('3', 'Late jacket', '2026-12-31')], s, []);
  assert.equal(m[0].could[0].id, '2'); assert.equal(m[0].sure, true); assert.equal(m[0].could.length, 2); assert.equal(m[1].sure, false);
  assert.equal(matchSales([i('9', 'x', '2026-12-01', 'ebay:1:a')], s, ['ebay:1:b']).length, 0);
  assert.equal(cleanItems([i('9', 'x', '2026-12-01', 'ebay:1:a')])![0].sold!.ref, 'ebay:1:a');
});
const buy = (o: { id?: string; title?: string; status?: string; paid?: string; when?: string; cur?: string } = {}) => `<Order><OrderID>9</OrderID><OrderStatus>${o.status ?? 'Completed'}</OrderStatus><AmountPaid currencyID="${o.cur ?? 'GBP'}">${o.paid ?? '9.00'}</AmountPaid><CreatedTime>2026-12-01T10:00:00.000Z</CreatedTime>${o.when === '' ? '' : `<PaidTime>${o.when ?? '2026-12-01T10:00:00.000Z'}</PaidTime>`}<TransactionArray><Transaction><Item><ItemID>1</ItemID><Title>${o.title ?? 'Tom &amp; Jerry mug'}</Title></Item><QuantityPurchased>1</QuantityPurchased><TransactionPrice currencyID="GBP">4.00</TransactionPrice><OrderLineItemID>${o.id ?? '1-1'}</OrderLineItemID></Transaction><Transaction><Item><Title>Cap</Title></Item><QuantityPurchased>1</QuantityPurchased><TransactionPrice currencyID="GBP">2.00</TransactionPrice><OrderLineItemID>1-2</OrderLineItemID></Transaction></TransactionArray></Order>`;
test('eBay purchases include postage and skip unpaid or cancelled ones', async () => {
  assert.deepEqual(buysFrom(buy()).map((b) => [b.ref, b.title, b.price, b.on]), [['ebuy:1-1', 'Tom & Jerry mug', 6, '2026-12-01'], ['ebuy:1-2', 'Cap', 3, '2026-12-01']]);
  assert.equal(buysFrom(buy({ status: 'Cancelled' }) + buy({ when: '' }) + buy({ cur: 'USD' })).length, 0);
  let n = 0; const f = (async (_: unknown, o: RequestInit) => { n++; assert.match(String(o.body), /<OrderRole>Buyer</); return res(`<R><Ack>Success</Ack><HasMoreOrders>${n < 2}</HasMoreOrders>${buy()}</R>`); }) as unknown as typeof fetch;
  assert.equal((await recentBuys(E, 't', f)).length, 4); assert.equal(n, 2);
  await assert.rejects(recentBuys(E, 't', (async () => res('<Ack>Failure</Ack>')) as typeof fetch), /down/);
});
test('the checked board can’t be fooled', () => {
  const s = [{ ref: 's1', title: '', price: 30, fees: 1, on: '2026-12-10' }, { ref: 's2', title: '', price: 8, fees: 0, on: '2026-12-10' }], b = [{ ref: 'b1', title: '', price: 6, fees: 0, on: '2026-12-01' }, { ref: 'late', title: '', price: 1, fees: 0, on: '2026-12-20' }];
  assert.deepEqual(checkClaims([{ sale: 's1', buy: 'b1', price: 9999 } as never], s, b), [{ sale_ref: 's1', sold_on: '2026-12-10', price: 30, fees: 1, buy_ref: 'b1', cost: 6 }]); // a made-up price is ignored
  assert.equal(checkClaims([{ sale: 'invented' }, { sale: 's1' }, { sale: 's1' }], s, b).length, 1);
  assert.equal(checkClaims([{ sale: 's1', buy: 'late' }], s, b)[0].cost, null); // bought after it sold
  assert.equal(checkClaims([{ sale: 's1', buy: 'b1' }, { sale: 's2', buy: 'b1' }], s, b)[1].cost, null); // one buy, one flip
  assert.deepEqual(checkClaims([null as never], s, b), []);
});

test('the server works out its own settings, and only the eBay secret is missing', async () => {
  const { ebayAddress, ebayApp, ebayWord, lockKey } = await import('../supabase/functions/_shared/setup.ts');
  const base: Record<string, string> = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'server' }, get = (k: string) => base[k];
  assert.equal(ebayAddress(get), 'https://x.supabase.co/functions/v1/ebay-public'); assert.match(ebayWord(get), /^[\w-]{32,80}$/);
  assert.throws(() => ebayApp((k) => ({ ...base, EBAY_CLIENT_ID: 'a', EBAY_RUNAME: 'b' } as Record<string, string>)[k]), /EBAY_CLIENT_SECRET/);
  const key = lockKey(get); assert.equal(await unlock(await lock('hello', key), key), 'hello');
  assert.notEqual(key, lockKey((k) => (k === 'SUPABASE_SERVICE_ROLE_KEY' ? 'other' : base[k])));
});
test('switches from the server can only turn on things that look right', async () => {
  const { readSettings } = await import('../src/lib/settings.ts'), off = { ebay: false, revenueCat: '', privacy: '' }, row = (key: string, value: string) => ({ key, value });
  assert.deepEqual(readSettings([row('ebay_on', 'true'), row('revenuecat_ios_key', 'appl_abc1'), row('privacy_url', 'https://a.b/c')], off), { ebay: true, revenueCat: 'appl_abc1', privacy: 'https://a.b/c' });
  assert.deepEqual(readSettings([row('ebay_on', 'yes'), row('revenuecat_ios_key', 'sk_secret'), row('privacy_url', 'javascript:x')], off), off);
  assert.deepEqual(readSettings(null, off), off);
});
