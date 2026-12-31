import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/lib/engine';
const it = (id: string, cost: number, price?: number, o: Partial<E.Item> = {}, on = '2026-12-05', fees = 0): E.Item => ({ id, name: id, cat: 'Jackets', cost, where: 'Car boot', bought: '2026-12-01', sold: price === undefined ? null : { price, fees, where: 'Vinted', on, at: 1 }, ...o });

test('starts with a tenner on step 1', () => { const s = E.summary([]); assert.deepEqual([s.pot, s.cash, s.step, s.next, s.bust], [10, 10, 0, 25, false]); });
test('pot, stock and cash add up', () => { const s = E.summary([it('a', 4, 31, {}, '2026-12-05', 2.5), it('b', 12)]); assert.deepEqual([s.pot, s.stuck, s.cash, s.step], [34.5, 12, 22.5, 1]); });
test('pennies stay exact', () => { assert.equal(E.summary([it('a', 0.1, 0.3), it('b', 0.2, 0.4)]).pot, 10.4); });
test('going bust', () => assert.equal(E.summary([it('a', 10, 0)]).bust, true));
test('reaching £1,000', () => { const s = E.summary([it('a', 10, 1000)]); assert.deepEqual([s.pot, s.done, s.next], [1000, true, undefined]); });
test('money formats and reads', () => { assert.deepEqual([E.gbp(1234.5), E.gbp(-3), E.gbp(1000000)], ['£1,234.50', '-£3', '£1,000,000']); assert.deepEqual([E.money('£1,200.50'), E.money(''), E.money('-4'), E.money('6.')], [1200.5, null, NaN, 6]); });
test('you can only spend the pot', () => { const p = { name: 'x', cost: 11, bought: '2026-12-01' }; assert.match(E.buyError(p, [])!, /£10 to spend/); assert.equal(E.buyError({ ...p, cost: 10 }, []), null); const a = it('a', 8); assert.equal(E.buyError({ ...p, cost: 10 }, [a], a), null); assert.match(E.buyError({ ...p, cost: 3 }, [a])!, /£2 to spend/); });
test('sale dates make sense', () => { assert.match(E.saleError({ price: 5, fees: 0, on: '2026-11-30' }, it('a', 1))!, /before you bought/); assert.equal(E.saleError({ price: 0, fees: null, on: '2026-12-02' }, it('a', 1)), null); });
test('what to pay doubles your money', () => { assert.deepEqual(E.whatToPay(25, 4), { left: 21, max: 10.5 }); assert.equal(E.whatToPay(3, 4).max, 0); });
test('the share picture uses the pot at that moment', () => { const l = [it('a', 5, 20), it('b', 10, 60, {}, '2026-12-08')]; assert.deepEqual(E.momentOf(l, 'a'), { pot: 25, step: 1, day: 5 }); assert.deepEqual(E.momentOf(l, 'b'), { pot: 75, step: 2, day: 8 }); });
test('tips come from your own flips', () => { const t = E.personalTips([it('a', 4, 20), it('b', 4, 10), it('Boots', 5, undefined, { bought: '2026-12-01' })], '2026-12-20'); assert.match(t[0], /Jackets make you £11/); assert.match(t[1], /Boots for 19 days/); });
test('reads Vinted and eBay style screenshots', () => {
  assert.equal(E.pricesFrom(['Order total', '£27.49', 'Postage', '£2.99', 'Item price', '£24.50'])[0].amount, 27.49);
  assert.equal(E.pricesFrom(['Sold for £1,250.00', 'Postage £4.10'])[0].amount, 1250);
  assert.deepEqual(E.pricesFrom(['No money here 25']), []);
  assert.equal(E.pricesFrom(['Postage £3.20', 'You earned £18'])[0].amount, 18);
});
test('listing text', () => { const l = E.listing({ brand: 'Levi’s', what: 'denim jacket', size: 'M', colour: 'Blue', condition: 'Good', flaws: '' }); assert.equal(l.title, 'Levi’s Blue denim jacket size M'); assert.match(l.body, /in blue/); });
test('CSV is safe to open in Excel', () => { const c = E.toCsv([it('=1+1 "x"', 4, 9)]); assert.match(c, /"'=1\+1 ""x"""/); assert.match(c, /"5"$/); });
test('bad backups are refused', () => { const good = [it('a', 4, 9)]; assert.equal(E.cleanItems(JSON.parse(JSON.stringify(good)))!.length, 1); for (const b of [null, {}, [{ id: 'a' }], [{ ...good[0], cost: -1 }], [{ ...good[0], bought: '2026-13-40' }], [good[0], good[0]]]) assert.equal(E.cleanItems(b), null); assert.equal(E.cleanItems([{ ...good[0], photo: '../../x.jpg' }])![0].photo, undefined); });
test('badges', () => { const b = E.badges([it('a', 5, 2), it('b', 4, 20, {}, '2026-12-06')]); const got = b.filter((x) => x.got).map((x) => x.name); assert.deepEqual(got, ['First flip', 'Doubled it', 'Bounced back']); });
test('leaderboard scores split out this month', () => { const s = E.scores([it('a', 5, 20, {}, '2026-11-05'), it('b', 5, 15, {}, '2026-12-05', 1)], '2026-12-31'); assert.deepEqual([s.profit, s.sold, s.takings, s.m_profit, s.m_sold, s.m_takings, s.month], [24, 2, 35, 9, 1, 15, '2026-12']); });
