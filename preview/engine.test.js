// Run with: node --test preview/
const test = require('node:test'), assert = require('node:assert'), E = require('./engine.js');

test('budget rows add up to what was spent', () => {
  const S = E.seed(), b = E.budgetFor(S, '2026-12');
  assert.equal(b.income.all - b.planned, b.spare);
  for (const r of b.rows) assert.equal(r.plan + r.carry - r.spent, r.left);
});
test('cards are paid to zero each month and payments match on both sides', () => {
  const S = E.seed();
  for (const id of ['cc1', 'cc2']) {
    const inn = S.txns.filter(t => t.acct === id && t.cat === 'transfer').reduce((a, t) => a + t.amt, 0), out = S.txns.filter(t => t.pays === id).reduce((a, t) => a + t.amt, 0);
    assert.equal(inn, -out);
  }
});
test('split parts equal the total', () => { for (const t of E.seed().txns) if (t.split) assert.equal(t.split.reduce((a, p) => a + p.amt, 0), t.amt); });
test('forecast ends at today’s balance plus every event', () => {
  const S = E.seed(), f = E.forecast(S, 90, { buy: 100000, date: '2027-01-15', monthly: -5000 });
  assert.equal(f.end, E.balance(S, 'chk') + f.events.reduce((a, e) => a + e.amt, 0));
  assert.equal(f.low.bal, Math.min(...f.pts.map(p => p.bal)));
});
test('payoff matches the standard loan formula', () => {
  const p = E.payoff([{ id: 'x', bal: 1000000, rate: 6, min: 20000 }], 0, null), i = .005;
  assert.equal(p.months, Math.ceil(-Math.log(1 - 10000 * i / 200) / Math.log(1 + i)));
  assert.ok(E.payoff([{ id: 'x', bal: 1000000, rate: 24, min: 10000 }], 0, null).never);
});
test('paying highest interest first never costs more than smallest balance first', () => {
  const d = E.debtsOf(E.seed()); for (const x of [0, 10000, 50000]) assert.ok(E.payoff(d, x, 'rate').interest <= E.payoff(d, x, 'size').interest);
});
test('CSV import reads quotes, brackets and dates, and skips bad rows', () => {
  const r = E.parseCSV('Date,Description,Amount\r\n1/5/2026,"Shop, ""Main""","$1,204.50"\n2026-02-03,Fee,(12.00)\n2/30/2026,Bad,5\n1/1/2026,Bad,abc\n');
  assert.deepEqual(r, { good: [{ date: '2026-01-05', payee: 'Shop, "Main"', amt: 120450 }, { date: '2026-02-03', payee: 'Fee', amt: -1200 }], bad: 2 });
  assert.ok(E.parseCSV('a,b\n1,2').error);
});
