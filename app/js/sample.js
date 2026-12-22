// A made-up household for people who want to look around first. Built backwards from today, so it always looks current.
import { today, addDays, daysBetween, monthOf, monthsBack, onDay, lastDay } from './dates.js';
import { newFile, byDate } from './data.js';
import { datesOf, touch, balance } from './engine.js';

export function sampleFile() {
  const S = newFile('Sample household'), now = today(), nowM = monthOf(now), ms = monthsBack(12), start = ms[0] + '-01', M = i => ms[i];
  let s = 20261, n = 1; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647, id = p => p + 's' + n++;
  S.created = start; S.sample = true;
  const plans = { mortgage: 1842, utilities: 250, internet: 145, upkeep: 120, groceries: 780, dining: 320, fuel: 190, household: 90, health: 110, kids: 160, pets: 85, insurance: 186, subs: 75, shopping: 180, fun: 140, travel: 200, gifts: 50, giving: 60, carloan: 365, student: 240, store: 120, save: 600, invest: 500 };
  for (const c of S.cats) { c.plan = (plans[c.id] || 0) * 100; if (['childcare', 'taxes', 'fees'].includes(c.id)) c.hide = true; if (c.id === 'mortgage') c.name = 'Mortgage'; if (c.id === 'store') c.name = 'Store card'; }
  S.ents = [{ id: 'studio', name: 'Studio', type: 'business' }, { id: 'unitb', name: 'Unit B', type: 'rental' }];
  const A = (id, name, bank, type, open, x = {}) => ({ id, name, bank, type, open, openDate: start, ...x });
  S.accounts = [
    A('chk', 'Everyday Checking', 'First Prairie Bank', 'cash', 318000), A('sav', 'High-Yield Savings', 'First Prairie Bank', 'cash', 588000), A('biz', 'Studio Checking', 'Mesa Business Bank', 'cash', 212000, { ent: 'studio' }),
    A('cc1', 'Travel Card', 'Summit Credit', 'card', -91200, { limit: 1200000, due: 3 }), A('cc2', 'Cashback Card', 'Summit Credit', 'card', -114800, { limit: 800000, due: 3 }),
    A('brk', 'Brokerage', 'Longview Investing', 'invest', 86050), A('k401', '401(k)', 'Longview Investing', 'invest', 0, { sheltered: true }), A('roth', 'Roth IRA', 'Longview Investing', 'invest', 0, { sheltered: true }),
    A('house', 'House', 'Your estimate', 'property', 41800000), A('mort', 'Mortgage', 'Homestead Lending', 'loan', -28640000, { rate: 5.9, min: 184200, cat: 'mortgage', home: true }), A('car', 'Car loan', 'First Prairie Bank', 'loan', -1540000, { rate: 5.4, min: 36500, cat: 'carloan' }),
    A('stu', 'Student loan', 'EduServe', 'loan', -1986000, { rate: 5.8, min: 24000, cat: 'student', student: true }), A('sto', 'Store card', 'Homeward Goods', 'loan', -342000, { rate: 23.9, min: 12000, cat: 'store' }),
  ];
  S.set.payAcct = 'chk';
  const R = (id, name, cat, amt, day, acct, kind, x = {}) => ({ id, name, cat, amt, day, acct, kind, freq: 'monthly', from: start, auto: true, ...x });
  const lateDay = +addDays(now, -2).slice(8), rises = M(9) + '-01', rises2 = M(6) + '-01';
  S.recur = [
    { id: 'pay1', name: 'Northfield Health payroll', cat: 'income', amt: 238000, freq: 'biweekly', from: addDays(now, 2 - 14 * Math.floor((daysBetween(start, now) + 2) / 14)), acct: 'chk', auto: true, kind: 'income' },
    R('pay2', 'Harbor Schools payroll', 'income', 128000, 15, 'chk', 'income', { freq: 'twice', day2: 31 }),
    R('mort', 'Mortgage payment', 'mortgage', -184200, 1, 'chk', 'bill'), R('elec', 'Valley Electric', 'utilities', -13200, 26, 'chk', 'bill', { vary: true }), R('water', 'City Water', 'utilities', -5840, lateDay, 'chk', 'bill', { vary: true, auto: false }), R('gas', 'Prairie Gas', 'utilities', -5400, 11, 'chk', 'bill', { vary: true }),
    R('net', 'Skyline Internet', 'internet', -6500, 24, 'cc2', 'bill'), R('cell', 'Beacon Mobile', 'internet', -8000, 8, 'cc2', 'bill'), R('ins', 'Homestead Insurance', 'insurance', -18600, 28, 'chk', 'bill'),
    R('carp', 'Car loan payment', 'carloan', -36500, 12, 'chk', 'bill'), R('stup', 'Student loan payment', 'student', -24000, 18, 'chk', 'bill'), R('stop', 'Store card payment', 'store', -12000, 9, 'chk', 'bill'),
    R('stream', 'StreamBox', 'subs', -1799, 6, 'cc2', 'sub'), R('tune', 'Tunewave Family', 'subs', -1699, 14, 'cc2', 'sub'), R('cloud', 'Cloudkeep storage', 'subs', -299, 27, 'cc2', 'sub'), R('news', 'The Daily Ledger', 'subs', -1200, 3, 'cc2', 'sub'), R('gym', 'FitLoop gym', 'subs', -2900, 30, 'cc2', 'sub'),
    R('give', 'Riverside Food Bank', 'giving', -6000, 5, 'cc2', 'bill'), R('tosave', 'Move to savings', 'save', -60000, 16, 'chk', 'move', { to: 'sav' }), R('toinv', 'Move to brokerage', 'invest', -50000, 17, 'chk', 'move', { to: 'brk' }),
  ];
  const add = t => { const x = { id: id('t'), note: '', tags: [], split: null, status: t.date < nowM + '-01' ? 'reconciled' : t.date <= addDays(now, -3) ? 'cleared' : 'pending', ...t }; S.txns.push(x); return x; };
  const move = (t, to) => { const a = add(t), b = add({ date: t.date, acct: to, payee: `From ${S.accounts.find(x => x.id === t.acct).name}`, cat: 'transfer', amt: -t.amt, pair: a.id }); a.pair = b.id; };
  const VARY = { elec: 2600, water: 500, gas: 1500 };
  for (const r of S.recur) for (const d of datesOf(r, start, now)) {
    if (r.id === 'water' && d === addDays(now, -2)) continue;
    const amt = r.id === 'stream' && d < rises ? -1549 : r.id === 'gym' && d < rises2 ? -2500 : r.amt + (VARY[r.id] ? Math.round((rnd() - .5) * 2 * VARY[r.id]) : 0), t = { date: d, acct: r.acct, payee: r.name, cat: r.cat, amt, rec: r.id, recDate: d };
    if (r.to) move(t, r.to); else add(t);
  }
  const HABITS = [['groceries', 8, 92, .4, 'cc2', ['Greenleaf Market', 'Greenleaf Market', 'Corner Pantry', 'Harvest Hall']], ['dining', 7, 44, .6, 'cc1', ['Noodle Bar 88', 'Sunny Side Cafe', 'La Paloma', 'Oak and Ember', 'Bluebird Coffee']], ['fuel', 4, 45, .2, 'cc2', ['Fairway Fuel', 'Metro Transit', 'Fairway Fuel']], ['household', 2, 40, .5, 'cc2', ['Homeward Goods', 'Corner Pantry']], ['health', 1.6, 56, .6, 'cc1', ['Elm Street Pharmacy', 'Bright Dental', 'Dr. Osei’s office']], ['kids', 2, 74, .4, 'cc1', ['Riverside Swim Club', 'Art Barn', 'Little League']], ['pets', 1.5, 52, .5, 'cc2', ['Paws and Co', 'Oakdale Vet']], ['shopping', 2.6, 62, .7, 'cc1', ['Threadbare Clothing', 'Bookmark Books', 'Volt Electronics']], ['fun', 2.4, 48, .6, 'cc1', ['Orpheum Cinema', 'Strike Lanes', 'City Museum']], ['upkeep', .8, 105, .7, 'cc1', ['Hammer and Pine']], ['travel', .5, 310, .5, 'cc1', ['Skyward Air', 'Lakeside Inn']], ['gifts', .7, 58, .5, 'cc1', ['Paper Crane Gifts', 'Bookmark Books']]];
  const share = +now.slice(8) / lastDay(nowM);
  for (const ym of ms) {
    const cur = ym === nowM, last = cur ? +now.slice(8) : lastDay(ym);
    for (const [c, times, avg, spread, acct, shops] of HABITS) {
      let k = Math.floor(times + rnd()); if (cur) k = c === 'travel' ? 0 : c === 'dining' ? Math.max(1, Math.round(10 * share)) : Math.round(k * share); if (c === 'travel' && ym === M(7)) k = 3;
      for (let i = 0; i < k; i++) add({ date: onDay(ym, Math.min(last, Math.max(1, Math.round((i + rnd()) / k * last)))), acct, payee: shops[Math.floor(rnd() * shops.length)], cat: c, amt: -Math.round(avg * 100 * (1 + (rnd() - .5) * 2 * spread)) });
    }
    const on = (day, t) => { const date = onDay(ym, day); if (date <= now) add({ date, ...t }); };
    on(28, { acct: 'sav', payee: 'Interest earned', cat: 'interest', amt: 4600 + Math.round(rnd() * 1500) });
    for (let i = 0; i < 1 + Math.floor(rnd() * 2); i++) on(7 + i * 9, { acct: 'biz', payee: ['Alder Bakery', 'Fern Dental', 'Kite Bikes', 'Marsh Law'][Math.floor(rnd() * 4)], cat: 'biz-income', amt: 48000 + Math.round(rnd() * 90) * 1000 });
    on(4, { acct: 'biz', payee: 'PixelForge suite', cat: 'biz-software', amt: -5499 }); on(10, { acct: 'biz', payee: 'Inkwell Print', cat: 'biz-supplies', amt: -2500 - Math.round(rnd() * 9000) });
    on(2, { acct: 'biz', payee: 'Unit B rent', cat: 'rent-income', amt: 115000, ent: 'unitb' }); on(15, { acct: 'biz', payee: 'Homestead Insurance, Unit B', cat: 'rent-insurance', amt: -6400, ent: 'unitb' });
    if (rnd() > .6) on(19, { acct: 'biz', payee: 'Hammer and Pine', cat: 'rent-repairs', amt: -8000 - Math.round(rnd() * 22000), ent: 'unitb' });
    on(20, { acct: 'biz', payee: 'Owner’s draw', cat: 'transfer', amt: -150000 });
  }
  for (const [i, x] of [[3, 200000], [6, 220000], [9, 400000]]) { move({ date: M(i) + '-27', acct: 'chk', payee: 'Extra to savings', cat: 'save', amt: -x }, 'sav'); S.budget.push({ id: `${M(i)}/save`, amt: 60000 + x }); }
  S.budget.push({ id: nowM + '/gifts', amt: 9000 }, { id: nowM + '/travel', amt: 10000 });
  add({ date: addDays(now, -1), acct: 'cc1', payee: 'Mkt 0419 Pop-Up', cat: 'none', amt: -3650 }); add({ date: addDays(now, -2), acct: 'cc2', payee: 'Lantern Co', cat: 'none', amt: -6420 }); add({ date: addDays(now, -3), acct: 'cc1', payee: 'Tst Bluebird 22', cat: 'none', amt: -1875 });
  const sp = S.txns.filter(t => t.payee === 'Greenleaf Market').sort(byDate)[0]; if (sp) { const a = Math.round(sp.amt * .7); sp.split = [{ cat: 'groceries', amt: a }, { cat: 'household', amt: sp.amt - a }]; sp.note = 'Food plus cleaning supplies'; }
  for (const ym of ms) for (const c of ['cc1', 'cc2']) { // each card is paid in full on the 3rd
    const date = ym + '-03', a = S.accounts.find(x => x.id === c); if (date > now) continue;
    const owed = -(a.open + S.txns.filter(t => t.acct === c && t.date < ym + '-01').reduce((x, t) => x + t.amt, 0)); if (owed > 0) move({ date, acct: 'chk', payee: `${a.name} payment`, cat: 'transfer', amt: -owed }, c);
  }
  // investments: opening shares, monthly prices and a purchase each month
  const GROW = [.846, .862, .851, .874, .893, .911, .906, .928, .941, .957, .978, 1], SEC = [['ustot', 'US Total Market Fund', 'US stocks', 14255], ['intl', 'International Index Fund', 'International stocks', 3874], ['bond', 'Total Bond Fund', 'Bonds', 988], ['t2050', 'Target 2050 Fund', 'US stocks', 3466], ['reit', 'Real Estate Fund', 'Real estate', 9240]];
  S.secs = SEC.map(([id, name, cls]) => ({ id, name, sym: '', cls })); const px = (id, i) => Math.round(SEC.find(x => x[0] === id)[3] * (id === 'bond' ? 1 : GROW[i]));
  ms.forEach((ym, i) => SEC.forEach(([id]) => { const date = ym === nowM ? now : onDay(ym, 31); S.prices.push({ id: `${id}/${date}`, sec: id, date, price: px(id, i) }); }));
  for (const [acct, sec, shares, price] of [['k401', 'ustot', 312.4, 9810], ['brk', 'ustot', 40, 11260], ['k401', 'intl', 402.5, 3120], ['roth', 'intl', 141, 3385], ['k401', 'bond', 890, 1042], ['roth', 't2050', 418, 2790], ['roth', 'reit', 62, 8815]]) S.trades.push({ id: id('x'), acct, sec, date: start, from: addDays(start, -500), type: 'add', shares, price, fee: 0 });
  ms.forEach((ym, i) => { const date = onDay(ym, 18), p = px('ustot', i); if (date <= now) S.trades.push({ id: id('x'), acct: 'brk', sec: 'ustot', date, type: 'buy', shares: +(50000 / p).toFixed(3), price: p, fee: 0 }); });
  S.rules = [['Greenleaf', 'groceries'], ['Fairway Fuel', 'fuel'], ['StreamBox', 'subs']].map(([has, cat]) => ({ id: id('u'), has, cat }));
  S.goals = [['Emergency fund', 1500000, 1340000, 30000, 'shield'], ['Two weeks in Lisbon', 420000, 238000, 20000, 'plane'], ['New roof', 900000, 310000, 10000, 'home']].map(([name, target, saved, monthly, icon]) => ({ id: id('g'), name, target, saved, monthly, icon }));
  const inv = (no, who, what, price, due, paid) => ({ id: id('i'), no, who, date: addDays(due, -30), due, paid, lines: [{ what, qty: 1, price }], tax: 0, note: '', ent: 'studio' });
  S.invoices = [inv(1043, 'Kite Bikes', 'Shop signage', 124000, addDays(now, 14), ''), inv(1042, 'Alder Bakery', 'Menu redesign', 86000, addDays(now, -7), ''), inv(1041, 'Fern Dental', 'Appointment cards', 52000, addDays(now, -21), addDays(now, -23))];
  S.miles = [[-6, 'Client visit, Kite Bikes', 34, 'studio'], [-13, 'Print shop pickup', 18, 'studio'], [-31, 'Unit B repair visit', 22, 'unitb'], [-53, 'Trade fair', 146, 'studio']].map(([d, why, miles, ent]) => ({ id: id('m'), date: addDays(now, d), why, miles, ent }));
  S.set.debtExtra = 20000; S.txns.sort(byDate); touch();
  const sav = balance(S, 'sav'), aside = S.goals.reduce((a, g) => a + g.saved, 0); if (sav < aside) S.accounts[1].open += aside - sav + 150000; touch(); return S;
}
