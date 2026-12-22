const test = require('node:test'), assert = require('node:assert'); const load = async () => ({ ...await import('../app/js/dates.js'), ...await import('../app/js/data.js'), ...await import('../app/js/engine.js'), ...await import('../app/js/sample.js'), ...await import('../app/js/importers.js') });
const DAYS = ['2026-12-22', '2027-01-01', '2027-02-28', '2028-02-29', '2027-03-31', '2027-07-02'];

test('sample household is believable on any day of the year', async () => {
  const L = await load();
  for (const d of DAYS) {
    L.setToday(d); const S = L.sampleFile(), s = L.safeToSpend(S), b = L.budgetFor(S, d.slice(0, 7));
    assert.ok(s.have > 100000 && s.have < 1500000, `${d} checking ${s.have}`); assert.equal(s.safe, s.have - s.bills - s.cards - s.cushion); assert.ok(s.safe > 0, `${d} safe ${s.safe}`);
    assert.equal(L.upcoming(S).filter(x => x.late).length, 1, d); assert.equal(L.postDue(S), 0, d);
    for (const r of b.rows) assert.equal(r.plan + r.carry - r.spent, r.left); assert.equal(b.income.all - b.planned, b.spare); assert.ok(L.netWorth(S).net > 15000000);
    for (const t of S.txns) { if (t.split) assert.equal(L.sum(t.split, p => p.amt), t.amt); if (t.pair) { const o = S.txns.find(x => x.id === t.pair); assert.equal(o.amt, -t.amt); assert.equal(o.pair, t.id); } }
    const f = L.forecast(S, 90, { buy: 100000, date: L.addDays(d, 20), monthly: -5000 }); assert.equal(f.end, s.have + L.sum(f.events, e => e.amt)); assert.equal(f.low.bal, Math.min(...f.pts.map(p => p.bal)));
  } L.setToday(null);
});
test('repeating dates land where they should', async () => {
  const L = await load(), r = (freq, from, x = {}) => ({ freq, from, day: +from.slice(8), ...x });
  assert.deepEqual(L.datesOf(r('monthly', '2027-01-31'), '2027-01-01', '2027-04-30'), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  assert.deepEqual(L.datesOf(r('biweekly', '2026-12-24'), '2027-01-01', '2027-02-01'), ['2027-01-07', '2027-01-21']);
  assert.deepEqual(L.datesOf(r('quarterly', '2026-11-15'), '2026-12-01', '2027-09-01'), ['2027-02-15', '2027-05-15', '2027-08-15']);
  assert.deepEqual(L.datesOf(r('yearly', '2028-02-29'), '2028-01-01', '2030-12-31'), ['2028-02-29', '2029-02-28', '2030-02-28']);
  assert.deepEqual(L.datesOf(r('twice', '2027-01-15', { day2: 31 }), '2027-02-01', '2027-02-28'), ['2027-02-15', '2027-02-28']);
  assert.deepEqual(L.datesOf(r('once', '2027-01-15'), '2027-01-01', '2027-02-28'), ['2027-01-15']); assert.deepEqual(L.datesOf(r('monthly', '2027-01-05', { end: '2027-02-28' }), '2026-01-01', '2028-01-01'), ['2027-01-05', '2027-02-05']);
});
test('older imported history does not change today’s balance', async () => {
  const L = await load(); L.setToday('2027-01-10'); const S = L.newFile(); S.accounts.push({ id: 'a', name: 'A', type: 'cash', open: 100000, openDate: '2027-01-10' });
  S.txns.push({ id: '1', acct: 'a', date: '2026-12-01', amt: -2500, cat: 'dining', payee: 'x', tags: [] }); L.touch(); assert.equal(L.balance(S, 'a'), 100000); assert.equal(L.balance(S, 'a', '2026-11-30'), 102500);
  S.txns.push({ id: '2', acct: 'a', date: '2027-01-10', amt: -500, cat: 'dining', payee: 'x', tags: [] }); L.touch(); assert.equal(L.balance(S, 'a'), 99500); L.setBalance(S, 'a', 70000); assert.equal(L.balance(S, 'a'), 70000); L.setToday(null);
});
test('loans: interest, payments and corrections', async () => {
  const L = await load(); L.setToday('2027-03-20'); const S = L.newFile(); S.accounts.push({ id: 'l', name: 'L', type: 'loan', open: -1000000, openDate: '2027-01-01', rate: 12, cat: 'carloan', escrow: 1000 }, { id: 'c', type: 'cash', open: 0, openDate: '2027-01-01' });
  for (const m of ['01', '02', '03']) S.txns.push({ id: m, acct: 'c', date: `2027-${m}-15`, amt: -51000, cat: 'carloan', payee: 'p', tags: [] }); L.touch();
  let b = 1000000; for (let i = 0; i < 3; i++) b = b + Math.round(b * .01) - 50000; assert.equal(L.balance(S, 'l'), -b); L.setBalance(S, 'l', -800000, '2027-02-28'); assert.equal(L.balance(S, 'l'), -(800000 + 8000 - 50000)); L.setToday(null);
});
test('investments: oldest shares first, splits, dividends, long and short gains', async () => {
  const L = await load(); L.setToday('2027-06-01'); const S = L.newFile(); S.accounts.push({ id: 'b', type: 'invest', open: 1000000, openDate: '2025-01-01' }); S.secs.push({ id: 's', name: 'S', cls: 'US stocks' });
  const t = (id, date, type, shares, price, x = {}) => S.trades.push({ id, acct: 'b', sec: 's', date, type, shares, price, fee: 0, ...x });
  t('1', '2025-02-01', 'buy', 10, 10000, { fee: 500 }); t('2', '2027-01-05', 'buy', 10, 20000); t('3', '2027-02-01', 'split', 2, 0); t('4', '2027-03-01', 'sell', 30, 12000, { fee: 300 }); t('5', '2027-04-01', 'div', 0, 0, { amt: 1234 }); L.touch();
  const p = L.positions(S); assert.equal(p.list[0].shares, 10); assert.equal(p.list[0].cost, 100000); assert.deepEqual(p.sold.map(x => [x.long, x.shares, x.cost]), [[true, 20, 100500], [false, 10, 100000]]); assert.equal(L.sum(p.sold, x => x.proceeds), 359700);
  assert.equal(L.balance(S, 'b'), 1000000 - 100500 - 200000 + 359700 + 1234 + 10 * 12000); L.setToday(null);
});
test('payoff matches the standard loan formula and never loops forever', async () => {
  const L = await load(), p = L.payoff([{ id: 'x', bal: 1000000, rate: 6, min: 20000 }], 0, null), i = .005; assert.equal(p.months, Math.ceil(-Math.log(1 - 10000 * i / 200) / Math.log(1 + i))); assert.ok(L.payoff([{ id: 'x', bal: 1000000, rate: 24, min: 10000 }], 0, null).never);
  L.setToday('2026-12-22'); const d = L.debtsOf(L.sampleFile()); for (const x of [0, 10000, 50000]) assert.ok(L.payoff(d, x, 'rate').interest <= L.payoff(d, x, 'size').interest); L.setToday(null);
});
test('undo puts everything back, and redo matches', async () => {
  const L = await load(); const S = L.sampleFile(), before = L.snapshot(S), copy = structuredClone(S); S.txns.splice(3, 2); S.goals[0].saved += 5; S.set.cushion = 1; S.rules.push({ id: 'zz', has: 'q', cat: 'fun' });
  const { changes } = L.commit(S, before); assert.equal(changes.length, 5); const after = structuredClone(S); L.put(S, changes, 'a'); assert.ok(L.same(S, copy)); L.put(S, changes, 'b'); assert.ok(L.same(S, after));
});
test('two devices merge: both edits survive, newest wins, order does not matter', async () => {
  const L = await load(), base = L.sampleFile(), A = structuredClone(base), B = structuredClone(base); let a = L.snapshot(A), b = L.snapshot(B); const [t0, t1, t2] = A.txns;
  A.txns[0].note = 'from A'; A.txns.splice(1, 1); L.commit(A, a, 1000); a = L.snapshot(A); const find = (S, id) => S.txns.find(t => t.id === id);
  find(B, t0.id).note = 'from B, later'; find(B, t2.id).note = 'only B'; B.goals.push({ id: 'new', name: 'Bike', target: 1, saved: 0, monthly: 0 }); L.commit(B, b, 2000);
  const x = L.merge(A, B), y = L.merge(B, A); assert.ok(L.same(x, y)); assert.equal(find(x, t0.id).note, 'from B, later'); assert.equal(find(x, t2.id).note, 'only B'); assert.equal(find(x, t1.id), undefined); assert.ok(x.goals.some(g => g.id === 'new')); assert.ok(L.same(L.merge(x, A), x)); assert.ok(L.same(L.merge(B, x), x));
});
test('merging never loses money when one side deletes an account the other still uses', async () => {
  const L = await load(), base = L.newFile(); base.accounts.push({ id: 'w', name: 'Wallet', type: 'cash', open: 0, openDate: '2027-01-01' }); const A = structuredClone(base), B = structuredClone(base), s = L.snapshot(base);
  A.accounts = []; L.commit(A, s, 1000); B.txns.push({ id: 'k', acct: 'w', date: '2027-01-02', amt: -5, cat: 'fun', payee: 'p', tags: [] }); L.commit(B, s, 900); const m = L.merge(A, B); assert.equal(m.accounts.length, 1); assert.equal(m.txns.length, 1); assert.ok(L.same(m, L.merge(B, A))); assert.ok(L.same(L.merge(m, A), m));
});
test('repeating bills are spotted in history', async () => {
  const L = await load(); L.setToday('2027-01-20'); const S = L.newFile(); S.accounts.push({ id: 'a', type: 'cash', open: 0, openDate: '2026-01-01' });
  for (const [i, d] of ['2026-10-05', '2026-11-05', '2026-12-04', '2027-01-05'].entries()) S.txns.push({ id: 'r' + i, acct: 'a', date: d, amt: -1500 - i, cat: 'subs', payee: 'Acme TV', tags: [] }); for (const [i, d] of ['2026-10-05', '2026-10-25', '2027-01-05'].entries()) S.txns.push({ id: 'n' + i, acct: 'a', date: d, amt: -900, cat: 'dining', payee: 'Cafe', tags: [] });
  L.touch(); const f = L.findRepeating(S); assert.equal(f.length, 1); assert.equal(f[0].freq, 'monthly'); assert.equal(f[0].name, 'Acme TV'); L.setToday(null);
});
