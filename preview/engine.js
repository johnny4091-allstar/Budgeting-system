// Ledgerwren preview: sample data and money maths. No page code in here, so it can be tested on its own.
// All amounts are whole cents. All dates are 'YYYY-MM-DD' strings.
const Engine = (() => {
  const TODAY = '2026-12-22';

  /* ---------- dates ---------- */
  const pad = n => String(n).padStart(2, '0');
  const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const toUTC = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const fromUTC = t => { const d = new Date(t); return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); };
  const addDays = (s, n) => fromUTC(toUTC(s) + n * 864e5);
  const daysBetween = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 864e5);
  const weekday = s => new Date(toUTC(s)).getUTCDay();
  const monthOf = s => s.slice(0, 7);
  const lastDay = ym => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
  const addMonths = (ym, n) => { const t = +ym.slice(0, 4) * 12 + +ym.slice(5, 7) - 1 + n; return `${Math.floor(t / 12)}-${pad(t % 12 + 1)}`; };
  const onDay = (ym, day) => `${ym}-${pad(Math.min(day, lastDay(ym)))}`;
  const monthsBack = n => Array.from({ length: n }, (_, i) => addMonths(monthOf(TODAY), i - n + 1));

  /* ---------- categories ---------- */
  const CATS = [
    ['mortgage', 'Home', 'Mortgage', 1842, 'home'], ['utilities', 'Home', 'Utilities', 250, 'bolt'],
    ['internet', 'Home', 'Internet and phone', 145, 'wifi'], ['upkeep', 'Home', 'Home upkeep', 120, 'tool', 1],
    ['groceries', 'Everyday', 'Groceries', 780, 'basket'], ['dining', 'Everyday', 'Eating out', 320, 'fork'],
    ['fuel', 'Everyday', 'Fuel and transit', 190, 'car'], ['household', 'Everyday', 'Household supplies', 90, 'box'],
    ['health', 'Family', 'Health', 110, 'heart'], ['kids', 'Family', 'Kids’ activities', 160, 'ball'],
    ['pets', 'Family', 'Pets', 85, 'paw'], ['insurance', 'Family', 'Insurance', 186, 'shield'],
    ['subs', 'Lifestyle', 'Subscriptions', 75, 'repeat'], ['shopping', 'Lifestyle', 'Shopping', 180, 'bag'],
    ['fun', 'Lifestyle', 'Fun', 140, 'ticket'], ['travel', 'Lifestyle', 'Travel', 200, 'plane', 1],
    ['gifts', 'Lifestyle', 'Gifts', 50, 'gift', 1], ['giving', 'Lifestyle', 'Giving', 60, 'hand'],
    ['carloan', 'Debt', 'Car loan', 365, 'car'], ['student', 'Debt', 'Student loan', 240, 'book'],
    ['store', 'Debt', 'Store card', 120, 'card'],
    ['save', 'Saving', 'Savings goals', 600, 'target'], ['invest', 'Saving', 'Investing', 500, 'chart'],
  ].map(([id, group, name, plan, icon, roll]) => ({ id, group, name, plan: plan * 100, icon, roll: !!roll }));
  const EXTRA = [
    { id: 'income', group: 'Income', name: 'Income', icon: 'in' }, { id: 'transfer', group: 'Other', name: 'Transfer', icon: 'swap' },
    { id: 'none', group: 'Other', name: 'Needs a category', icon: 'help' }, { id: 'interest', group: 'Income', name: 'Interest', icon: 'in' },
    { id: 'biz-income', group: 'Studio', name: 'Studio sales', icon: 'in' }, { id: 'biz-software', group: 'Studio', name: 'Studio software', icon: 'box' },
    { id: 'biz-supplies', group: 'Studio', name: 'Studio supplies', icon: 'box' }, { id: 'biz-fees', group: 'Studio', name: 'Studio fees', icon: 'card' },
    { id: 'rent-income', group: 'Rental', name: 'Rent received', icon: 'in' }, { id: 'rent-repairs', group: 'Rental', name: 'Rental repairs', icon: 'tool' },
    { id: 'rent-insurance', group: 'Rental', name: 'Rental insurance', icon: 'shield' },
  ];
  const catById = Object.fromEntries([...CATS, ...EXTRA].map(c => [c.id, c]));
  const NOT_SPENDING = new Set(['transfer', 'save', 'invest', 'income', 'interest']);
  const isSpend = c => !NOT_SPENDING.has(c) && !c.startsWith('biz-') && !c.startsWith('rent-');

  /* ---------- recurring items: these write the history and drive the forecast ---------- */
  const RECUR = [
    { id: 'pay1', name: 'Northfield Health payroll', cat: 'income', amt: 238000, every: 14, from: '2026-01-08', acct: 'chk', auto: true, kind: 'income' },
    { id: 'pay2', name: 'Harbor Schools payroll', cat: 'income', amt: 128000, days: [15, 31], acct: 'chk', auto: true, kind: 'income' },
    { id: 'mort', name: 'Mortgage payment', cat: 'mortgage', amt: -184200, day: 1, acct: 'chk', auto: true, kind: 'bill', loan: 'mort' },
    { id: 'elec', name: 'Valley Electric', cat: 'utilities', amt: -13200, day: 26, acct: 'chk', auto: true, kind: 'bill', vary: 2600 },
    { id: 'water', name: 'City Water', cat: 'utilities', amt: -5840, day: 20, acct: 'chk', auto: false, kind: 'bill', vary: 500, skip: '2026-12' },
    { id: 'gas', name: 'Prairie Gas', cat: 'utilities', amt: -5400, day: 11, acct: 'chk', auto: true, kind: 'bill', vary: 1500 },
    { id: 'net', name: 'Skyline Internet', cat: 'internet', amt: -6500, day: 24, acct: 'cc2', auto: true, kind: 'bill' },
    { id: 'cell', name: 'Beacon Mobile', cat: 'internet', amt: -8000, day: 8, acct: 'cc2', auto: true, kind: 'bill' },
    { id: 'ins', name: 'Homestead Insurance', cat: 'insurance', amt: -18600, day: 28, acct: 'chk', auto: true, kind: 'bill' },
    { id: 'car', name: 'Car loan payment', cat: 'carloan', amt: -36500, day: 12, acct: 'chk', auto: true, kind: 'bill', loan: 'car' },
    { id: 'stu', name: 'Student loan payment', cat: 'student', amt: -24000, day: 18, acct: 'chk', auto: true, kind: 'bill', loan: 'stu' },
    { id: 'sto', name: 'Store card payment', cat: 'store', amt: -12000, day: 9, acct: 'chk', auto: false, kind: 'bill', loan: 'sto' },
    { id: 'stream', name: 'StreamBox', cat: 'subs', amt: -1799, day: 6, acct: 'cc2', auto: true, kind: 'sub', was: [-1549, '2026-10'] },
    { id: 'tune', name: 'Tunewave Family', cat: 'subs', amt: -1699, day: 14, acct: 'cc2', auto: true, kind: 'sub' },
    { id: 'cloud', name: 'Cloudkeep storage', cat: 'subs', amt: -299, day: 27, acct: 'cc2', auto: true, kind: 'sub' },
    { id: 'news', name: 'The Daily Ledger', cat: 'subs', amt: -1200, day: 3, acct: 'cc2', auto: true, kind: 'sub' },
    { id: 'gym', name: 'FitLoop gym', cat: 'subs', amt: -2900, day: 30, acct: 'cc2', auto: true, kind: 'sub', was: [-2500, '2026-07'] },
    { id: 'give', name: 'Riverside Food Bank', cat: 'giving', amt: -6000, day: 5, acct: 'cc2', auto: true, kind: 'bill' },
    { id: 'tosave', name: 'Move to savings', cat: 'save', amt: -60000, day: 16, acct: 'chk', to: 'sav', auto: true, kind: 'move' },
    { id: 'toinv', name: 'Move to brokerage', cat: 'invest', amt: -50000, day: 17, acct: 'chk', to: 'brk', auto: true, kind: 'move' },
  ];
  // every date a recurring item falls on, from a to b inclusive
  function datesOf(r, a, b) {
    const out = [];
    if (r.every) { for (let d = r.from; d <= b; d = addDays(d, r.every)) if (d >= a) out.push(d); return out; }
    for (let ym = monthOf(a); ym <= monthOf(b); ym = addMonths(ym, 1))
      for (const day of r.days || [r.day]) { const d = onDay(ym, day); if (d >= a && d <= b) out.push(d); }
    return out;
  }
  const amtOn = (r, d) => r.was && monthOf(d) < r.was[1] ? r.was[0] : r.amt;

  /* ---------- day-to-day spending patterns: [category, times a month, average $, spread, account, shops] ---------- */
  const HABITS = [
    ['groceries', 8, 92, .4, 'cc2', ['Greenleaf Market', 'Greenleaf Market', 'Corner Pantry', 'Harvest Hall']],
    ['dining', 7, 44, .6, 'cc1', ['Noodle Bar 88', 'Sunny Side Cafe', 'La Paloma', 'Oak and Ember', 'Bluebird Coffee']],
    ['fuel', 4, 45, .2, 'cc2', ['Fairway Fuel', 'Metro Transit', 'Fairway Fuel']],
    ['household', 2, 40, .5, 'cc2', ['Homeward Goods', 'Corner Pantry']],
    ['health', 1.6, 56, .6, 'cc1', ['Elm Street Pharmacy', 'Bright Dental', 'Dr. Osei’s office']],
    ['kids', 2, 74, .4, 'cc1', ['Riverside Swim Club', 'Art Barn', 'Little League']],
    ['pets', 1.5, 52, .5, 'cc2', ['Paws and Co', 'Oakdale Vet']],
    ['shopping', 2.6, 62, .7, 'cc1', ['Threadbare Clothing', 'Bookmark Books', 'Volt Electronics']],
    ['fun', 2.4, 48, .6, 'cc1', ['Orpheum Cinema', 'Strike Lanes', 'City Museum']],
    ['upkeep', .8, 105, .7, 'cc1', ['Hammer and Pine', 'Hammer and Pine']],
    ['travel', .5, 310, .5, 'cc1', ['Skyward Air', 'Lakeside Inn']],
    ['gifts', .7, 58, .5, 'cc1', ['Paper Crane Gifts', 'Bookmark Books']],
  ];

  const ACCOUNTS = [
    { id: 'chk', name: 'Everyday Checking', bank: 'First Prairie Bank', type: 'cash', open: 318000 },
    { id: 'sav', name: 'High-Yield Savings', bank: 'First Prairie Bank', type: 'cash', open: 588000 },
    { id: 'biz', name: 'Studio Checking', bank: 'Mesa Business Bank', type: 'cash', open: 212000, business: true },
    { id: 'cc1', name: 'Travel Card', bank: 'Summit Credit', type: 'card', open: -91200, limit: 1200000 },
    { id: 'cc2', name: 'Cashback Card', bank: 'Summit Credit', type: 'card', open: -114800, limit: 800000 },
    { id: 'brk', name: 'Brokerage', bank: 'Longview Investing', type: 'invest' },
    { id: 'k401', name: '401(k)', bank: 'Longview Investing', type: 'invest' },
    { id: 'roth', name: 'Roth IRA', bank: 'Longview Investing', type: 'invest' },
    { id: 'house', name: 'House', bank: 'Your estimate', type: 'property', open: 41800000 },
    { id: 'mort', name: 'Mortgage', bank: 'Homestead Lending', type: 'loan', open: -28640000, rate: 5.9 },
    { id: 'car', name: 'Car loan', bank: 'First Prairie Bank', type: 'loan', open: -1540000, rate: 5.4, min: 36500 },
    { id: 'stu', name: 'Student loan', bank: 'EduServe', type: 'loan', open: -1986000, rate: 5.8, min: 24000 },
    { id: 'sto', name: 'Store card', bank: 'Homeward Goods', type: 'loan', open: -342000, rate: 23.9, min: 12000 },
  ];

  const HOLDINGS = [
    { name: 'US Total Market Fund', cls: 'US stocks', acct: 'k401', shares: 312.4, cost: 9810, price: 14255 },
    { name: 'US Total Market Fund', cls: 'US stocks', acct: 'brk', shares: 84.2, cost: 11260, price: 14255 },
    { name: 'International Index Fund', cls: 'International stocks', acct: 'k401', shares: 402.5, cost: 3120, price: 3874 },
    { name: 'International Index Fund', cls: 'International stocks', acct: 'roth', shares: 141, cost: 3385, price: 3874 },
    { name: 'Total Bond Fund', cls: 'Bonds', acct: 'k401', shares: 890, cost: 1042, price: 988 },
    { name: 'Target 2050 Fund', cls: 'US stocks', acct: 'roth', shares: 418, cost: 2790, price: 3466 },
    { name: 'Real Estate Fund', cls: 'Real estate', acct: 'roth', shares: 62, cost: 8815, price: 9240 },
    { name: 'Cash reserve', cls: 'Cash', acct: 'brk', shares: 3860.5, cost: 100, price: 100 },
  ];
  const TARGET_MIX = { 'US stocks': 60, 'International stocks': 20, Bonds: 12, 'Real estate': 5, Cash: 3 };
  // value of the whole portfolio at each month end as a share of today's value (Jan..Dec)
  const GROWTH = [.846, .862, .851, .874, .893, .911, .906, .928, .941, .957, .978, 1];

  const BIG_SAVES = { '2026-04': 200000, '2026-07': 220000, '2026-10': 400000 }; // extra moved to savings in good months

  /* ---------- build the starting state ---------- */
  function seed() {
    let s = 20261; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
    const txns = []; let n = 1;
    const add = t => txns.push({ id: 't' + n++, note: '', tags: [], split: null, status: t.date <= '2026-11-30' ? 'reconciled' : t.date <= '2026-12-19' ? 'cleared' : 'pending', ...t });
    for (const r of RECUR) for (const d of datesOf(r, '2026-01-01', TODAY)) {
      if (r.skip && monthOf(d) === r.skip) continue;
      const amt = amtOn(r, d) + (r.vary ? Math.round((rnd() - .5) * 2 * r.vary) : 0);
      add({ date: d, acct: r.acct, payee: r.name, cat: r.cat, amt, rec: r.id, loan: r.loan });
      if (r.to === 'sav') add({ date: d, acct: 'sav', payee: 'From Everyday Checking', cat: 'transfer', amt: -amt });
    }
    for (const ym of monthsBack(12)) {
      const last = ym === monthOf(TODAY) ? +TODAY.slice(8) : lastDay(ym);
      for (const [cat, times, avg, spread, acct, shops] of HABITS) {
        let k = Math.floor(times + rnd());
        if (ym === '2026-12') k = cat === 'gifts' ? 4 : cat === 'dining' ? 8 : cat === 'travel' ? 0 : cat === 'upkeep' ? 1 : Math.round(k * .72);
        if (cat === 'travel' && ym === '2026-07') k = 3;
        for (let i = 0; i < k; i++) {
          const day = Math.min(last, Math.max(1, Math.round((i + rnd()) / k * last)));
          add({ date: onDay(ym, day), acct, payee: shops[Math.floor(rnd() * shops.length)], cat, amt: -Math.round(avg * 100 * (1 + (rnd() - .5) * 2 * spread)) });
        }
      }
      add({ date: onDay(ym, ym === '2026-12' ? 21 : 28), acct: 'sav', payee: 'Interest earned', cat: 'interest', amt: 4600 + Math.round(rnd() * 1500) });
      // studio and rental
      const jobs = ym === '2026-12' ? 1 : 1 + Math.floor(rnd() * 2);
      for (let i = 0; i < jobs; i++) add({ date: onDay(ym, 7 + i * 9), acct: 'biz', payee: ['Alder Bakery', 'Fern Dental', 'Kite Bikes', 'Marsh Law'][Math.floor(rnd() * 4)], cat: 'biz-income', amt: 48000 + Math.round(rnd() * 90) * 1000 });
      add({ date: onDay(ym, 4), acct: 'biz', payee: 'PixelForge suite', cat: 'biz-software', amt: -5499 });
      add({ date: onDay(ym, 10), acct: 'biz', payee: 'Inkwell Print', cat: 'biz-supplies', amt: -2500 - Math.round(rnd() * 9000) });
      add({ date: onDay(ym, 2), acct: 'biz', payee: 'Unit B rent', cat: 'rent-income', amt: 115000 });
      add({ date: onDay(ym, 15), acct: 'biz', payee: 'Homestead Insurance, Unit B', cat: 'rent-insurance', amt: -6400 });
      if (rnd() > .6) add({ date: onDay(ym, 19), acct: 'biz', payee: 'Hammer and Pine', cat: 'rent-repairs', amt: -8000 - Math.round(rnd() * 22000) });
      add({ date: onDay(ym, 20), acct: 'biz', payee: 'Owner’s draw', cat: 'transfer', amt: -150000 });
    }
    for (const [ym, x] of Object.entries(BIG_SAVES)) {
      add({ date: `${ym}-27`, acct: 'chk', payee: 'Extra to savings', cat: 'save', amt: -x });
      add({ date: `${ym}-27`, acct: 'sav', payee: 'From Everyday Checking', cat: 'transfer', amt: x });
    }
    // three things from the last few days that still need sorting
    add({ date: '2026-12-21', acct: 'cc1', payee: 'SQ *MKT 0419 POP-UP', cat: 'none', amt: -3650 });
    add({ date: '2026-12-20', acct: 'cc2', payee: 'PMT*LANTERN CO', cat: 'none', amt: -6420 });
    add({ date: '2026-12-19', acct: 'cc1', payee: 'TST* BLUEBIRD 22', cat: 'none', amt: -1875 });
    // one example of a split receipt
    const sp = txns.find(t => t.date >= '2026-12-08' && t.payee === 'Greenleaf Market');
    if (sp) { const a = Math.round(sp.amt * .7); sp.split = [{ cat: 'groceries', amt: a }, { cat: 'household', amt: sp.amt - a }]; sp.note = 'Food plus cleaning supplies'; }
    // pay each card in full on the 3rd for whatever it owed at the end of the month before
    for (const ym of monthsBack(12)) for (const c of ['cc1', 'cc2']) {
      const end = addDays(`${ym}-01`, -1), open = ACCOUNTS.find(a => a.id === c).open;
      const owed = -(open + txns.filter(t => t.acct === c && t.date <= end).reduce((a, t) => a + t.amt, 0));
      if (owed <= 0) continue;
      const nm = ACCOUNTS.find(a => a.id === c).name;
      add({ date: `${ym}-03`, acct: 'chk', payee: `${nm} payment`, cat: 'transfer', amt: -owed, pays: c });
      add({ date: `${ym}-03`, acct: c, payee: 'Payment received', cat: 'transfer', amt: owed });
    }
    txns.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
    return {
      next: n, txns, accounts: ACCOUNTS.map(a => ({ ...a })),
      recur: RECUR.map(r => ({ ...r })),
      budget: { '2026-12': { gifts: 12000, travel: 10000 }, ...Object.fromEntries(Object.entries(BIG_SAVES).map(([ym, x]) => [ym, { save: 60000 + x }])) },
      rules: [{ has: 'Greenleaf', cat: 'groceries' }, { has: 'Fairway Fuel', cat: 'fuel' }, { has: 'StreamBox', cat: 'subs' }],
      goals: [
        { id: 'g1', name: 'Emergency fund', target: 1500000, saved: 1340000, monthly: 30000, icon: 'shield' },
        { id: 'g2', name: 'Two weeks in Lisbon', target: 420000, saved: 238000, monthly: 20000, icon: 'plane' },
        { id: 'g3', name: 'New roof', target: 900000, saved: 310000, monthly: 10000, icon: 'home' },
      ],
      cushion: 50000,
      debt: { extra: 20000, order: 'rate' },
      invoices: [
        { no: 1042, who: 'Alder Bakery', what: 'Menu redesign', amt: 86000, due: '2026-12-15', paid: false },
        { no: 1043, who: 'Kite Bikes', what: 'Shop signage', amt: 124000, due: '2027-01-05', paid: false },
        { no: 1041, who: 'Fern Dental', what: 'Appointment cards', amt: 52000, due: '2026-12-01', paid: '2026-11-29' },
      ],
      miles: [
        { date: '2026-12-16', why: 'Client visit, Kite Bikes', miles: 34 }, { date: '2026-12-09', why: 'Print shop pickup', miles: 18 },
        { date: '2026-11-21', why: 'Unit B repair visit', miles: 22 }, { date: '2026-10-30', why: 'Trade fair', miles: 146 },
      ],
      mileRate: 72.5,
    };
  }

  /* ---------- reading the state ---------- */
  const sum = (a, f) => a.reduce((x, y) => x + f(y), 0);
  const parts = t => t.split || [{ cat: t.cat, amt: t.amt }];
  const growthOn = date => GROWTH[+monthOf(date).slice(5) - 1] ?? 1;
  const holdingValue = h => Math.round(h.shares * h.price);

  function loanOn(S, a, date) { // interest is added monthly, each payment comes straight off
    let bal = -a.open, interest = 0;
    for (let ym = '2026-01'; ym <= monthOf(date); ym = addMonths(ym, 1)) {
      const i = Math.round(bal * a.rate / 1200); interest += i; bal += i;
      bal -= sum(S.txns.filter(t => t.loan === a.id && monthOf(t.date) === ym && t.date <= date), t => -t.amt);
    }
    return { bal: Math.max(0, bal), interest };
  }
  function balance(S, id, date = TODAY) {
    const a = S.accounts.find(x => x.id === id);
    if (a.type === 'invest') return Math.round(sum(HOLDINGS.filter(h => h.acct === id), holdingValue) * growthOn(date));
    if (a.type === 'property') return a.open;
    if (a.type === 'loan') return -loanOn(S, a, date).bal;
    return a.open + sum(S.txns.filter(t => t.acct === id && t.date <= date), t => t.amt);
  }
  function netWorth(S, date = TODAY) {
    let assets = 0, debts = 0;
    for (const a of S.accounts) { const b = balance(S, a.id, date); b >= 0 ? assets += b : debts -= b; }
    return { assets, debts, net: assets - debts };
  }
  const netWorthHistory = S => monthsBack(12).map(ym => { const d = ym === monthOf(TODAY) ? TODAY : onDay(ym, 31); return { ym, date: d, ...netWorth(S, d) }; });

  const spentIn = (S, cat, ym) => -sum(S.txns.filter(t => monthOf(t.date) === ym), t => sum(parts(t).filter(p => p.cat === cat), p => p.amt));
  const plannedFor = (S, cat, ym) => S.budget[ym]?.[cat] ?? catById[cat].plan;
  function incomeIn(S, ym) {
    const got = sum(S.txns.filter(t => t.cat === 'income' && monthOf(t.date) === ym), t => t.amt);
    const from = ym === monthOf(TODAY) ? addDays(TODAY, 1) : `${ym}-01`;
    const due = ym < monthOf(TODAY) ? 0 : sum(S.recur.filter(r => r.kind === 'income'), r => datesOf(r, from, onDay(ym, 31)).length * r.amt);
    return { got, due, all: got + due };
  }
  function budgetFor(S, ym) {
    const rows = CATS.map(c => {
      let carry = 0;
      if (c.roll) for (let m = '2026-01'; m < ym; m = addMonths(m, 1)) carry = Math.max(0, carry + plannedFor(S, c.id, m) - spentIn(S, c.id, m));
      const plan = plannedFor(S, c.id, ym), spent = spentIn(S, c.id, ym);
      return { ...c, plan, spent, carry, left: plan + carry - spent };
    });
    const income = incomeIn(S, ym), planned = sum(rows, r => r.plan);
    return { rows, income, planned, spare: income.all - planned };
  }

  const paidIn = (S, r, date) => S.txns.some(t => t.rec === r.id && monthOf(t.date) === monthOf(date));
  // bills and subscriptions between two dates; anything unpaid from earlier this month counts as late
  function upcoming(S, a = TODAY, b = addDays(TODAY, 30), kinds = ['bill', 'sub']) {
    const out = [];
    for (const r of S.recur.filter(r => kinds.includes(r.kind))) for (const d of datesOf(r, `${monthOf(a)}-01`, b)) {
      const paid = !r.every && !r.days && paidIn(S, r, d);
      if (paid || (d < a && r.auto)) continue;
      out.push({ ...r, date: d, amt: expected(S, r), late: d < TODAY });
    }
    return out.sort((x, y) => x.date < y.date ? -1 : 1);
  }
  const expected = (S, r) => { if (!r.vary) return r.amt; const l = S.txns.filter(t => t.rec === r.id).slice(0, 3); return l.length ? Math.round(sum(l, t => t.amt) / l.length) : r.amt; };
  const nextPayday = S => S.recur.filter(r => r.kind === 'income').flatMap(r => datesOf(r, addDays(TODAY, 1), addDays(TODAY, 40))).sort()[0];

  function safeToSpend(S) {
    const until = nextPayday(S), have = balance(S, 'chk');
    const bills = -sum(upcoming(S, TODAY, addDays(until, -1)).filter(b => b.acct === 'chk'), b => b.amt);
    const cards = -sum(S.accounts.filter(a => a.type === 'card'), a => balance(S, a.id));
    return { until, have, bills, cards, cushion: S.cushion, safe: have - bills - cards - S.cushion };
  }

  function forecast(S, days, what = {}) {
    const end = addDays(TODAY, days), ev = [];
    for (const r of S.recur.filter(r => r.acct === 'chk')) {
      if (r.kind === 'bill') continue;
      for (const d of datesOf(r, addDays(TODAY, 1), end)) ev.push({ date: d, name: r.name, amt: expected(S, r) });
    }
    for (const b of upcoming(S, TODAY, end, ['bill']).filter(b => b.acct === 'chk')) ev.push({ date: b.late ? TODAY : b.date, name: b.name, amt: b.amt });
    const months = monthsBack(4).slice(0, 3);
    for (const c of S.accounts.filter(a => a.type === 'card')) {
      const typical = Math.round(sum(S.txns.filter(t => t.acct === c.id && t.cat !== 'transfer' && months.includes(monthOf(t.date))), t => t.amt) / 3);
      const rest = Math.round(typical * (31 - +TODAY.slice(8)) / 31); let first = true;
      for (let ym = addMonths(monthOf(TODAY), 1); `${ym}-03` <= end; ym = addMonths(ym, 1)) {
        ev.push({ date: `${ym}-03`, name: `${c.name} payment`, amt: first ? balance(S, c.id) + rest : typical }); first = false;
      }
    }
    if (what.buy && what.date) ev.push({ date: what.date, name: 'Your purchase', amt: -what.buy, what: true });
    if (what.monthly) for (let ym = addMonths(monthOf(TODAY), 1); `${ym}-01` <= end; ym = addMonths(ym, 1)) ev.push({ date: `${ym}-01`, name: 'Monthly change', amt: what.monthly, what: true });
    ev.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.amt - b.amt);
    let bal = balance(S, 'chk'), low = null; const pts = [];
    for (let i = 0; i <= days; i++) { const d = addDays(TODAY, i); bal += sum(ev.filter(e => e.date === d), e => e.amt); pts.push({ date: d, bal }); if (!low || bal < low.bal) low = { date: d, bal }; }
    return { pts, events: ev.filter(e => e.date <= end), low, end: bal };
  }

  // month-by-month payoff. order: 'rate' (highest interest first) or 'size' (smallest balance first) or null (minimums only)
  function payoff(debts, extra, order) {
    const ds = debts.map(d => ({ ...d, left: d.bal, done: null })), pts = [sum(ds, d => d.left)];
    const all = sum(ds, d => d.min) + extra; let interest = 0, m = 0;
    while (ds.some(d => d.left > 0) && m < 600) {
      m++;
      for (const d of ds) if (d.left > 0) { const i = Math.round(d.left * d.rate / 1200); d.left += i; interest += i; }
      let pot = all;
      for (const d of ds) if (d.left > 0) { const p = Math.min(d.min, d.left); d.left -= p; pot -= p; }
      if (order) for (const d of ds.filter(d => d.left > 0).sort((a, b) => order === 'rate' ? b.rate - a.rate : a.bal - b.bal)) { const p = Math.min(pot, d.left); d.left -= p; pot -= p; }
      for (const d of ds) if (d.left <= 0 && d.done === null) d.done = m;
      pts.push(sum(ds, d => d.left));
    }
    return { months: m, interest, pts, debts: ds, never: m >= 600 };
  }
  const debtsOf = S => S.accounts.filter(a => a.type === 'loan' && a.min).map(a => ({ id: a.id, name: a.name, rate: a.rate, min: a.min, bal: -balance(S, a.id) })).filter(d => d.bal > 0);

  function parseCSV(text) { // needs date, description and amount columns; accepts quotes and US or ISO dates
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    const head = (rows.shift() || []).map(h => h.trim().toLowerCase()), find = (...k) => head.findIndex(h => k.some(x => h.includes(x)));
    const di = find('date'), pi = find('desc', 'payee', 'name', 'merchant'), ai = find('amount');
    if (di < 0 || pi < 0 || ai < 0) return { error: 'The first row needs columns named Date, Description and Amount.' };
    const good = []; let bad = 0;
    for (const r of rows) {
      if (r.every(c => !c.trim())) continue;
      const raw = (r[di] || '').trim(), us = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/), date = us ? iso(+us[3], +us[1], +us[2]) : raw;
      let a = (r[ai] || '').replace(/[$,\s]/g, ''); if (/^\(.*\)$/.test(a)) a = '-' + a.slice(1, -1);
      const real = /^\d{4}-\d{2}-\d{2}$/.test(date) && fromUTC(toUTC(date)) === date;
      if (!real || a === '' || isNaN(+a)) { bad++; continue; }
      good.push({ date, payee: (r[pi] || '').trim() || 'No description', amt: Math.round(+a * 100) });
    }
    return { good, bad };
  }

  return { TODAY, CATS, EXTRA, catById, HOLDINGS, TARGET_MIX, GROWTH, seed, sum, parts, isSpend, balance, netWorth, netWorthHistory, loanOn, holdingValue, spentIn, plannedFor, incomeIn, budgetFor, upcoming, expected, nextPayday, safeToSpend, forecast, payoff, debtsOf, parseCSV, datesOf, amtOn,
    addDays, daysBetween, weekday, monthOf, lastDay, addMonths, onDay, monthsBack };
})();
if (typeof module !== 'undefined') module.exports = Engine;
