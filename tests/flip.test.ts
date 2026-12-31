import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forecast, fromLabel, fromListing, middle, oftenFaked, soldLinks, verdict } from '../src/lib/flip';
import { toKey, type Item } from '../src/lib/engine';
test('reads labels', () => {
  assert.equal(fromLabel(['POLO', 'RALPH LAUREN', 'L', '100% COTTON', 'MADE IN CHINA']), 'Polo Ralph Lauren size L');
  assert.equal(fromLabel(['NIKE', 'UK 8.5', 'CT8527-100', 'EU 43']), 'Nike CT8527-100 size 8.5');
  assert.equal(fromLabel(["LEVI'S", 'W32 L34']), 'Levi’s size W32 L34');
  assert.equal(fromLabel(['Mystery Brand', 'Machine wash 30']), 'Mystery Brand');
  assert.equal(fromLabel(['100% COTTON']), '');
  assert.equal(fromLabel(['costume party']), 'costume party'); // not COS
});
test('flip, haggle or skip', () => {
  assert.equal(verdict([30], 6, 4).call, 'flip'); assert.equal(verdict([24], 10, 4).call, 'flip');
  const h = verdict([20, 90, 24], 12, 4); assert.deepEqual([h.call, h.offer], ['haggle', 10]); assert.match(h.why, /£8/);
  assert.match(verdict([20], 30, 4).why, /lose about £14/); assert.equal(verdict([20], 16, 4).why.includes('make nothing'), true);
  assert.equal(verdict([5], 3, 4).call, 'skip'); assert.equal(verdict([3], 1, 4).call, 'skip'); assert.equal(verdict([20], 0, 4).call, 'flip');
  // An offer must always pass the app's own test.
  for (let s = 5; s < 60; s += 1.35) { const v = verdict([s], 40, 3); if (v.offer) assert.equal(verdict([s], v.offer, 3).call, 'flip'); }
  assert.equal(middle([10, 20]), 15);
});
test('links and fakes', () => { assert.match(soldLinks('Levi’s & co').ebay, /_nkw=Levi%E2%80%99s%20%26%20co&LH_Sold=1/); assert.equal(oftenFaked('Vintage north face puffer'), true); assert.equal(oftenFaked('Next coat'), false); });
test('forecast', () => {
  const l = [1, 2, 3].map((n): Item => ({ id: String(n), name: 'x', cat: 'Other', cost: 0, where: 'x', bought: '2026-12-01', sold: { price: 30, fees: 0, where: 'x', on: '2026-12-10', at: n } }));
  assert.equal(toKey(forecast(l, '2026-12-10') as Date), '2026-12-20'); // £10 to £100 in 10 days, so £1,000 in 10 more
  assert.equal(forecast(l.slice(0, 2), '2026-12-10'), null);
  assert.equal(forecast(l.map((i) => ({ ...i, sold: { ...i.sold!, price: 0.02 } })), '2026-12-10'), 'far');
});
test('delivery counts, and never goes into the offer', () => {
  assert.equal(verdict([30], 11, 4).call, 'flip');
  const v = verdict([30], 11, 4, 4); assert.deepEqual([v.call, v.offer], ['haggle', 9]); assert.match(v.why, /£11 plus £4 delivery you’d only make about £11/);
  assert.equal(verdict([12], 5, 4, 4).call, 'skip');
  for (let s = 5; s < 60; s += 1.35) for (const d of [0, 2.39, 4]) { const o = verdict([s], 40, 3, d); if (o.offer) assert.equal(verdict([s], o.offer, 3, d).call, 'flip'); }
});
test('reads listings', () => {
  assert.deepEqual(fromListing(['10:42', 'Ralph Lauren quarter zip navy', 'M · Very good · Ralph Lauren', '£15.00', '£16.45 Includes Buyer Protection', 'Postage from £2.39', 'Make an offer', 'Buy now']), { name: 'Ralph Lauren quarter zip navy', price: 16.45, delivery: 2.39 });
  assert.deepEqual(fromListing(['Nintendo Switch console with 3 games', '£1,120.00', 'Free postage', 'Buy it now']), { name: 'Nintendo Switch console with 3 games', price: 1120, delivery: 0 });
  assert.deepEqual(fromListing(['Old wooden chair', '£10', 'Listed 2 hours ago', 'Message seller']), { name: 'Old wooden chair', price: 10, delivery: null });
  assert.deepEqual(fromListing(['Was £40', '£20.00', 'Nike hoodie']), { name: 'Nike hoodie', price: 20, delivery: null });
  assert.deepEqual(fromListing(['Sony Walkman player', '£30.00', 'Postage', '£3.50']), { name: 'Sony Walkman player', price: 30, delivery: 3.5 });
  assert.equal(fromListing(['hi']).price, null);
});
