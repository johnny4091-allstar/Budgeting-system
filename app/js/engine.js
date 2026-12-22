// Money maths. No page code in here, so it can be tested on its own. Amounts are whole cents.
import { today, addDays, daysBetween, monthOf, addMonths, monthsBetween, onDay, monthsBack, monthRange, yearOf } from './dates.js';
import { newId, byDate } from './data.js';

export const sum = (a, f = x => x) => a.reduce((x, y) => x + f(y), 0);
export const parts = t => t.split || [{ cat: t.cat, amt: t.amt }];
export const NONE = { id: 'none', group: '', name: 'Needs a category', icon: 'help', kind: 'spend' };

/* ---------- a lookup built once per change; call touch() after changing anything ---------- */
let memo = null;
export const touch = () => { memo = null; };
export function look(S) {
  if (memo?.S === S && memo.day === today()) return memo;
  const cats = new Map([['none', NONE]]), byAcct = {}, month = {}, recs = {}; let first = monthOf(today());
  for (const c of S.cats) cats.set(c.id, c);
  for (const t of S.txns) {
    (byAcct[t.acct] ||= []).push(t); const ym = monthOf(t.date), m = month[ym] ||= {}; if (ym < first) first = ym;
    for (const p of parts(t)) m[p.cat] = (m[p.cat] || 0) + p.amt;
    if (t.rec) (recs[t.rec] ||= []).push(t);
  }
  const plan = new Map(S.budget.map(b => [b.id, b.amt]));
  return memo = { S, day: today(), cats, byAcct, month, recs, plan, first, acct: new Map(S.accounts.map(a => [a.id, a])) };
}
export const cat = (S, id) => look(S).cats.get(id) || NONE;
export const acct = (S, id) => look(S).acct.get(id);
export const isSpend = (S, id) => cat(S, id).kind === 'spend';
export const entOf = (S, t) => t.ent || acct(S, t.acct)?.ent || '';

/* ---------- investments: replay the trades, oldest shares sold first ---------- */
const tradeCash = t => t.type === 'buy' ? -Math.round(t.shares * t.price) - (t.fee || 0) : t.type === 'sell' ? Math.round(t.shares * t.price) - (t.fee || 0) : t.type === 'div' ? t.amt : 0;
export function positions(S, date = today(), only = null) {
  const pos = {}, sold = [], income = []; let cash = 0;
  const order = { add: 0, split: 1, buy: 2, reinvest: 2, div: 3, sell: 4, remove: 5 };
  for (const t of S.trades.filter(t => t.date <= date && (!only || t.acct === only)).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : order[a.type] - order[b.type] || (a.id < b.id ? -1 : 1))) {
    const p = pos[t.acct + '|' + t.sec] ||= { acct: t.acct, sec: t.sec, lots: [] }; cash += tradeCash(t);
    if (['buy', 'add', 'reinvest'].includes(t.type)) p.lots.push({ date: t.from || t.date, shares: t.shares, cost: Math.round(t.shares * t.price) + (t.fee || 0) });
    if (t.type === 'div' || t.type === 'reinvest') income.push({ date: t.date, sec: t.sec, acct: t.acct, amt: t.amt || Math.round(t.shares * t.price) });
    if (t.type === 'split') for (const l of p.lots) l.shares *= t.shares;
    if (t.type === 'sell' || t.type === 'remove') {
      let need = t.shares; const each = (t.type === 'sell' ? Math.round(t.shares * t.price) - (t.fee || 0) : 0) / t.shares;
      while (need > 1e-9 && p.lots.length) {
        const l = p.lots[0], n = Math.min(need, l.shares), cost = Math.round(l.cost * n / l.shares);
        if (t.type === 'sell') sold.push({ date: t.date, bought: l.date, sec: t.sec, acct: t.acct, shares: n, proceeds: Math.round(each * n), cost, long: daysBetween(l.date, t.date) > 365 });
        l.shares -= n; l.cost -= cost; need -= n; if (l.shares <= 1e-9) p.lots.shift();
      }
    }
  }
  const list = Object.values(pos).map(p => ({ acct: p.acct, sec: p.sec, lots: p.lots, shares: sum(p.lots, l => l.shares), cost: sum(p.lots, l => l.cost) })).filter(p => p.shares > 1e-9);
  return { list, sold, income, cash };
}
export function priceOn(S, sec, date = today()) {
  let best = null; for (const p of S.prices) if (p.sec === sec && p.date <= date && (!best || p.date > best.date)) best = p;
  for (const t of S.trades) if (t.sec === sec && t.price && t.type !== 'split' && t.date <= date && (!best || t.date > best.date)) best = t;
  return best ? { price: best.price, date: best.date } : { price: 0, date: null };
}
export const holdings = (S, date = today(), only = null) => positions(S, date, only).list.map(p => { const q = priceOn(S, p.sec, date); return { ...p, price: q.price, priced: q.date, value: Math.round(p.shares * q.price) }; });

/* ---------- balances ---------- */
// an account's starting balance is what it held at the start of openDate; older transactions count backwards from there
function cashOn(S, a, date) {
  const l = look(S).byAcct[a.id] || [];
  return date >= a.openDate ? a.open + sum(l.filter(t => t.date >= a.openDate && t.date <= date), t => t.amt) : a.open - sum(l.filter(t => t.date < a.openDate && t.date > date), t => t.amt);
}
const lastVal = (S, id, date) => { let v = null; for (const x of S.vals) if (x.acct === id && x.date <= date && (!v || x.date > v.date)) v = x; return v; };
// interest is added each month; payments come from the loan's payment category, or transfers into the loan
export function loanOn(S, a, date = today()) {
  const v = lastVal(S, a.id, date), from = v ? addDays(v.date, 1) : a.openDate; let bal = -(v ? v.bal : a.open); const interest = {};
  if (date < from) return { bal: Math.max(0, bal), interest };
  const paid = {}, add = (t, amt) => { if (t.date >= from && t.date <= date) paid[monthOf(t.date)] = (paid[monthOf(t.date)] || 0) + amt; };
  for (const t of S.txns) { if (t.acct === a.id) add(t, t.amt); else if (a.cat) for (const p of parts(t)) if (p.cat === a.cat) add(t, -p.amt - (a.escrow || 0)); }
  for (const ym of monthRange(monthOf(from), monthOf(date))) {
    if (ym > monthOf(from) || from.endsWith('-01')) { const i = Math.round(Math.max(0, bal) * (a.rate || 0) / 1200); interest[ym] = i; bal += i; }
    bal -= paid[ym] || 0;
  }
  return { bal: Math.max(0, bal), interest };
}
export function balance(S, id, date = today()) {
  const a = acct(S, id); if (!a) return 0;
  if (a.type === 'loan') return -loanOn(S, a, date).bal;
  if (a.type === 'property') return lastVal(S, id, date)?.bal ?? a.open;
  if (a.type === 'invest') return cashOn(S, a, date) + positions(S, date, id).cash + sum(holdings(S, date, id), h => h.value);
  return cashOn(S, a, date);
}
export const investCash = (S, id, date = today()) => cashOn(S, acct(S, id), date) + positions(S, date, id).cash;
export function setBalance(S, id, want, date = today()) { // make the balance match what the bank says, without inventing a transaction
  const a = S.accounts.find(x => x.id === id);
  if (a.type === 'loan' || a.type === 'property') { const k = `${id}/${date}`, v = S.vals.find(x => x.id === k); if (v) v.bal = want; else S.vals.push({ id: k, acct: id, date, bal: want }); } else a.open += want - balance(S, id, date);
  touch();
}
export const openAccounts = S => S.accounts.filter(a => !a.closed);
export function netWorth(S, date = today()) {
  let assets = 0, debts = 0; for (const a of S.accounts) { if (a.closed && a.closed <= date) continue; const b = balance(S, a.id, date); if (b >= 0) assets += b; else debts -= b; }
  return { assets, debts, net: assets - debts };
}
export const netWorthHistory = (S, n = 12) => { const from = [look(S).first, ...S.accounts.map(a => monthOf(a.openDate))].sort()[0]; return monthsBack(Math.max(2, Math.min(n, monthsBetween(from, monthOf(today())) + 1))).map(ym => { const d = ym === monthOf(today()) ? today() : onDay(ym, 31); return { ym, date: d, ...netWorth(S, d) }; }); };

/* ---------- budget ---------- */
export const spentIn = (S, id, ym) => -(look(S).month[ym]?.[id] || 0) || 0;
export const plannedFor = (S, id, ym) => look(S).plan.get(`${ym}/${id}`) ?? cat(S, id).plan ?? 0;
export function setPlan(S, ym, id, amt) { const k = `${ym}/${id}`, b = S.budget.find(x => x.id === k); if (b) b.amt = amt; else S.budget.push({ id: k, amt }); touch(); }
export const budgetCats = S => S.cats.filter(c => ['spend', 'save'].includes(c.kind) && !c.hide);
export function incomeIn(S, ym) {
  const inc = S.cats.filter(c => c.kind === 'income'), got = sum(inc, c => look(S).month[ym]?.[c.id] || 0), now = monthOf(today());
  const due = ym < now ? 0 : sum(S.recur.filter(r => r.kind === 'income' && cat(S, r.cat).kind === 'income'), r => datesOf(r, ym === now ? addDays(today(), -5) : ym + '-01', onDay(ym, 31)).filter(d => !isPaid(S, r, d)).length * r.amt);
  return { got, due, all: got + due };
}
export function budgetFor(S, ym) {
  const start = [look(S).first, monthOf(S.created)].sort()[0], old = ym < start ? [] : monthRange(start, addMonths(ym, -1)).slice(-60);
  const rows = budgetCats(S).map(c => {
    let carry = 0; if (c.roll) for (const m of old) carry = Math.max(0, carry + plannedFor(S, c.id, m) - spentIn(S, c.id, m));
    const plan = plannedFor(S, c.id, ym), spent = spentIn(S, c.id, ym); return { ...c, plan, spent, carry, left: plan + carry - spent };
  });
  const income = incomeIn(S, ym), planned = sum(rows, r => r.plan); return { rows, income, planned, spare: income.all - planned };
}
export const averageSpend = (S, id, ym, n = 3) => { const ms = monthsBack(n, addMonths(ym, -1)).filter(m => m >= look(S).first); return ms.length ? Math.max(0, Math.round(sum(ms, m => spentIn(S, id, m)) / ms.length)) : 0; };

/* ---------- bills, paychecks and other repeating items ---------- */
export const FREQ = [['weekly', 'Every week'], ['biweekly', 'Every 2 weeks'], ['twice', 'Twice a month'], ['monthly', 'Every month'], ['bimonthly', 'Every 2 months'], ['quarterly', 'Every 3 months'], ['halfyear', 'Every 6 months'], ['yearly', 'Every year'], ['once', 'Just once']];
const STEP = { monthly: 1, twice: 1, bimonthly: 2, quarterly: 3, halfyear: 6, yearly: 12 };
export const perYear = r => ({ weekly: 52, biweekly: 26, twice: 24, monthly: 12, bimonthly: 6, quarterly: 4, halfyear: 2, yearly: 1, once: 0 })[r.freq];
export function datesOf(r, a, b) {
  if (r.from > a) a = r.from; if (r.end && r.end < b) b = r.end; const out = []; if (a > b) return out;
  if (r.freq === 'once') return r.from >= a && r.from <= b ? [r.from] : [];
  if (r.freq === 'weekly' || r.freq === 'biweekly') { const n = r.freq === 'weekly' ? 7 : 14; for (let d = addDays(r.from, Math.ceil(daysBetween(r.from, a) / n) * n); d <= b; d = addDays(d, n)) out.push(d); return out; }
  const step = STEP[r.freq] || 1, f = monthOf(r.from); let m = addMonths(f, Math.floor(monthsBetween(f, monthOf(a)) / step) * step);
  for (; m <= monthOf(b); m = addMonths(m, step)) for (const day of r.freq === 'twice' ? [r.day, r.day2] : [r.day]) { const d = onDay(m, day); if (d >= a && d <= b && !out.includes(d)) out.push(d); }
  return out.sort();
}
export const isPaid = (S, r, d) => (r.skip || []).includes(d) || (look(S).recs[r.id] || []).some(t => t.recDate === d);
export const expected = (S, r) => { if (!r.vary) return r.amt; const l = (look(S).recs[r.id] || []).slice(0, 3); return l.length ? Math.round(sum(l, t => t.amt) / l.length) : r.amt; };
const since = r => r.since && r.since > r.from ? r.since : r.from;
export function upcoming(S, b = addDays(today(), 30), kinds = ['bill', 'sub']) { // unpaid items due by b, late ones first
  const out = [], back = addDays(today(), -45);
  for (const r of S.recur) if (kinds.includes(r.kind)) for (const d of datesOf(r, [back, since(r)].sort()[1], b)) if (!isPaid(S, r, d) && !(d < today() && r.auto)) out.push({ ...r, date: d, amt: expected(S, r), late: d < today() });
  return out.sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : 0);
}
export function addPair(S, t, to) { // the other half of a transfer
  const o = { id: newId('t'), date: t.date, acct: to, payee: `From ${acct(S, t.acct)?.name || 'another account'}`, cat: 'transfer', amt: -t.amt, note: '', tags: [], split: null, status: t.status, pair: t.id };
  if (t.amt > 0) o.payee = `To ${acct(S, t.acct)?.name}`; t.pair = o.id; S.txns.push(o); return o;
}
export function payRecur(S, r, d, date = d) {
  const t = { id: newId('t'), date, acct: r.acct, payee: r.name, cat: r.cat, amt: expected(S, r), rec: r.id, recDate: d, note: '', tags: [], split: null, status: 'pending' };
  S.txns.push(t); if (r.to && acct(S, r.to)) addPair(S, t, r.to); S.txns.sort(byDate); touch(); return t;
}
export function postDue(S) { // enter automatic items whose day has come, unless the bank connection will bring them in
  let n = 0;
  for (const r of S.recur) if (r.auto && !acct(S, r.acct)?.bankId) for (const d of datesOf(r, since(r), today())) if (!isPaid(S, r, d)) { payRecur(S, r, d).auto = true; n++; }
  return n;
}
const key = s => s.toLowerCase().replace(/[^a-z]+/g, ' ').trim();
export function findRepeating(S) { // spot likely bills and paychecks in the history
  const g = {}, from = addDays(today(), -400);
  for (const t of S.txns) if (!t.rec && !t.split && t.date >= from && cat(S, t.cat).kind !== 'transfer' && key(t.payee)) (g[t.acct + '|' + key(t.payee) + '|' + Math.sign(t.amt)] ||= []).push(t);
  const out = [];
  for (const l of Object.values(g)) {
    if (l.length < 3) continue; l.sort((a, b) => a.date < b.date ? -1 : 1); const last = l.slice(-6), gaps = last.slice(1).map((t, i) => daysBetween(last[i].date, t.date)), avg = sum(last, t => t.amt) / last.length;
    if (last.some(t => Math.abs(t.amt - avg) > Math.abs(avg) * .2)) continue;
    const fits = (lo, hi) => gaps.every(x => x >= lo && x <= hi), freq = fits(6, 8) ? 'weekly' : fits(13, 15) ? 'biweekly' : fits(27, 34) ? 'monthly' : fits(88, 95) ? 'quarterly' : null, t = last.at(-1);
    if (!freq || daysBetween(t.date, today()) > { weekly: 10, biweekly: 20, monthly: 40, quarterly: 100 }[freq] || S.recur.some(r => key(r.name) === key(t.payee))) continue;
    out.push({ name: t.payee, amt: t.amt, acct: t.acct, cat: t.cat, freq, from: t.date, day: +t.date.slice(8), kind: t.amt > 0 ? 'income' : 'bill', ids: l.map(x => x.id) });
  }
  return out.sort((a, b) => a.amt - b.amt);
}

/* ---------- safe to spend and the forecast ---------- */
export const payAcct = S => acct(S, S.set.payAcct) || openAccounts(S).find(a => a.type === 'cash' && !a.ent);
export const nextPayday = S => S.recur.filter(r => r.kind === 'income' && r.acct === payAcct(S)?.id).flatMap(r => datesOf(r, addDays(today(), 1), addDays(today(), 40))).sort()[0];
const myCards = S => openAccounts(S).filter(a => a.type === 'card' && !a.ent);
const cardDue = (S, c, bal) => bal >= 0 ? 0 : c.carry ? Math.min(-bal, c.min || 0) : -bal;
export function safeToSpend(S) {
  const a = payAcct(S); if (!a) return null; const pay = nextPayday(S), until = pay || addDays(today(), 14), have = balance(S, a.id);
  const bills = -sum(upcoming(S, addDays(until, -1), ['bill', 'sub', 'move']).filter(b => b.acct === a.id && b.amt < 0), b => b.amt), cards = sum(myCards(S), c => cardDue(S, c, balance(S, c.id)));
  return { acct: a, until, pay: !!pay, have, bills, cards, cushion: S.set.cushion, safe: have - bills - cards - S.set.cushion };
}
export function forecast(S, days, what = {}) {
  const a = payAcct(S), t0 = today(), end = addDays(t0, days), ev = [];
  for (const r of upcoming(S, end, ['bill', 'sub', 'income', 'move'])) { if (r.acct === a.id) ev.push({ date: r.late ? t0 : r.date, name: r.name, amt: r.amt }); if (r.to === a.id) ev.push({ date: r.late ? t0 : r.date, name: r.name, amt: -r.amt }); }
  const three = monthsBack(4).slice(0, 3).filter(m => m >= look(S).first), usual = (id, f) => three.length ? Math.round(sum((look(S).byAcct[id] || []).filter(t => three.includes(monthOf(t.date)) && f(t)), t => t.amt) / three.length) : 0;
  for (const c of myCards(S)) {
    const typical = Math.min(0, usual(c.id, t => cat(S, t.cat).kind !== 'transfer')), due = c.due || 3; let first = true;
    for (let ym = +t0.slice(8) < due ? monthOf(t0) : addMonths(monthOf(t0), 1); onDay(ym, due) <= end; ym = addMonths(ym, 1)) {
      const left = first && ym > monthOf(t0) ? Math.round(typical * (30 - Math.min(30, +t0.slice(8))) / 30) : 0;
      const amt = c.carry ? -(c.min || 0) : first ? Math.min(0, balance(S, c.id) + left) : typical; if (amt) ev.push({ date: onDay(ym, due), name: `${c.name} payment`, amt }); first = false;
    }
  }
  const daily = Math.min(0, usual(a.id, t => !t.rec && !t.split && cat(S, t.cat).kind === 'spend'));
  if (daily) for (let d = addDays(t0, 7); d <= end; d = addDays(d, 7)) ev.push({ date: d, name: 'Usual day-to-day spending', amt: Math.round(daily * 7 / 30.4) });
  if (what.buy && what.date >= t0 && what.date <= end) ev.push({ date: what.date, name: 'Your purchase', amt: -what.buy, what: true });
  if (what.monthly) for (let ym = addMonths(monthOf(t0), 1); ym + '-01' <= end; ym = addMonths(ym, 1)) ev.push({ date: ym + '-01', name: 'Monthly change', amt: what.monthly, what: true });
  ev.sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : x.amt - y.amt);
  let bal = balance(S, a.id), low = null; const pts = [];
  for (let i = 0; i <= days; i++) { const d = addDays(t0, i); bal += sum(ev.filter(e => e.date === d), e => e.amt); pts.push({ date: d, bal }); if (!low || bal < low.bal) low = { date: d, bal }; }
  return { acct: a, pts, events: ev, low, end: bal };
}

/* ---------- debt payoff. order: 'rate' = highest interest first, 'size' = smallest balance first, null = minimums only ---------- */
export function payoff(debts, extra, order) {
  const ds = debts.map(d => ({ ...d, left: d.bal, done: null })), pts = [sum(ds, d => d.left)], all = sum(ds, d => d.min) + extra; let interest = 0, m = 0;
  while (ds.some(d => d.left > 0) && m < 600) {
    m++; for (const d of ds) if (d.left > 0) { const i = Math.round(d.left * d.rate / 1200); d.left += i; interest += i; }
    let pot = all; for (const d of ds) if (d.left > 0) { const p = Math.min(d.min, d.left); d.left -= p; pot -= p; }
    if (order) for (const d of ds.filter(d => d.left > 0).sort((a, b) => order === 'rate' ? b.rate - a.rate : a.bal - b.bal)) { const p = Math.min(pot, d.left); d.left -= p; pot -= p; }
    for (const d of ds) if (d.left <= 0 && d.done === null) d.done = m; pts.push(sum(ds, d => d.left));
  }
  return { months: m, interest, pts, debts: ds, never: ds.some(d => d.left > 0) };
}
export const debtsOf = S => openAccounts(S).filter(a => (a.type === 'loan' && !a.home) || (a.type === 'card' && a.carry)).map(a => ({ id: a.id, name: a.name, rate: a.rate || 0, min: a.min || 0, bal: -balance(S, a.id) })).filter(d => d.bal > 0);

/* ---------- reports and taxes ---------- */
export const between = (S, a, b, f = () => true) => S.txns.filter(t => t.date >= a && t.date <= b && f(t));
export function spendBy(S, a, b, f) { const m = {}; for (const t of between(S, a, b, f)) for (const p of parts(t)) if (isSpend(S, p.cat)) m[p.cat] = (m[p.cat] || 0) - p.amt; return Object.entries(m).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]); }
export function profit(S, ent, a, b) { // income and costs of one business or rental
  const m = {}; for (const t of between(S, a, b)) if (entOf(S, t) === ent) for (const p of parts(t)) if (/^(biz|rent)-/.test(cat(S, p.cat).kind)) m[p.cat] = (m[p.cat] || 0) + p.amt;
  const rows = Object.entries(m).map(([id, v]) => ({ id, name: cat(S, id).name, amt: v, in: cat(S, id).kind.endsWith('-in') })).sort((x, y) => y.in - x.in || x.amt - y.amt); return { rows, net: sum(rows, r => r.amt) };
}
export function taxYear(S, y) {
  const a = `${y}-01-01`, b = [`${y}-12-31`, today()].sort()[0], tag = {}; for (const t of between(S, a, b)) for (const p of parts(t)) { const c = cat(S, p.cat); if (c.tax) tag[c.tax] = (tag[c.tax] || 0) + p.amt; }
  const paid = k => -(tag[k] || 0) || 0, got = k => tag[k] || 0, loan = f => sum(S.accounts.filter(x => x.type === 'loan' && f(x)), x => sum(Object.entries(loanOn(S, x, b).interest), ([m, i]) => yearOf(m) === String(y) ? i : 0));
  const out = [], inv = positions(S, b), sold = inv.sold.filter(s => yearOf(s.date) === String(y)), taxable = new Set(S.accounts.filter(x => x.type === 'invest' && !x.sheltered).map(x => x.id)), gain = l => sum(sold.filter(s => taxable.has(s.acct) && s.long === l), s => s.proceeds - s.cost);
  out.push(['Income', [['Paychecks, as deposited', got('wages'), 'Use your W-2 for the amount before deductions'], ['Interest (Schedule B)', got('interest')], ['Dividends (Schedule B)', sum(inv.income.filter(i => yearOf(i.date) === String(y) && taxable.has(i.acct)), i => i.amt)], ['Short-term gains (Schedule D)', gain(false)], ['Long-term gains (Schedule D)', gain(true)]]]);
  for (const e of S.ents) {
    const p = profit(S, e.id, a, b), mi = Math.round(sum(S.miles.filter(m => m.ent === e.id && yearOf(m.date) === String(y)), m => m.miles) * S.set.mileRate);
    if (!p.rows.length && !mi) continue;
    out.push([`${e.name} (Schedule ${e.type === 'rental' ? 'E' : 'C'})`, [...p.rows.map(r => [r.name, r.in ? r.amt : -r.amt]), ...(mi ? [['Car expenses from mileage', mi]] : []), [e.type === 'rental' ? 'Net before depreciation' : 'Net profit', p.net - mi, e.type === 'rental' ? 'Ask your accountant about depreciation' : '']]]);
  }
  out.push(['Possible deductions and credits', [['Mortgage interest', loan(x => x.home), 'Worked out from your rate; use the lender’s Form 1098'], ['Student loan interest', loan(x => x.student), 'Income limits apply'], ['Charitable giving', paid('charity')], ['Medical and dental', paid('medical'), 'Only counts above a share of income'], ['Childcare', paid('childcare')], ['Tax already paid', paid('taxpaid')]]]);
  return out.map(([g, l]) => [g, l.filter(r => r[1])]).filter(([, l]) => l.length);
}
export const invoiceTotal = i => { const s = sum(i.lines, l => Math.round(l.qty * l.price)); return { sub: s, tax: Math.round(s * (i.tax || 0) / 100), all: s + Math.round(s * (i.tax || 0) / 100) }; };
