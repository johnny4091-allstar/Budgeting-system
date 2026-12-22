// The shape of a Ledgerwren file, the starting categories, and how changes are tracked, undone and merged between devices.
import { today, monthOf } from './dates.js';

export const newId = p => p + Date.now().toString(36) + Array.from(crypto.getRandomValues(new Uint8Array(6)), b => (b % 36).toString(36)).join('');
const cat = (id, group, name, icon, plan = 0, kind = 'spend', x = {}) => ({ id, group, name, icon, plan: plan * 100, kind, ...x });

// kind: spend, save, income, transfer, biz-in, biz-out, rent-in, rent-out
export const defaultCats = () => [
  cat('mortgage', 'Home', 'Mortgage or rent', 'home'), cat('utilities', 'Home', 'Utilities', 'bolt'), cat('internet', 'Home', 'Internet and phone', 'wifi'), cat('upkeep', 'Home', 'Home upkeep', 'tool', 0, 'spend', { roll: true }),
  cat('groceries', 'Everyday', 'Groceries', 'basket'), cat('dining', 'Everyday', 'Eating out', 'fork'), cat('fuel', 'Everyday', 'Fuel and transit', 'car'), cat('household', 'Everyday', 'Household supplies', 'box'),
  cat('health', 'Family', 'Health', 'heart', 0, 'spend', { tax: 'medical' }), cat('kids', 'Family', 'Kids’ activities', 'ball'), cat('childcare', 'Family', 'Childcare', 'ball', 0, 'spend', { tax: 'childcare' }), cat('pets', 'Family', 'Pets', 'paw'), cat('insurance', 'Family', 'Insurance', 'shield'),
  cat('subs', 'Lifestyle', 'Subscriptions', 'repeat'), cat('shopping', 'Lifestyle', 'Shopping', 'bag'), cat('fun', 'Lifestyle', 'Fun', 'ticket'), cat('travel', 'Lifestyle', 'Travel', 'plane', 0, 'spend', { roll: true }), cat('gifts', 'Lifestyle', 'Gifts', 'gift', 0, 'spend', { roll: true }), cat('giving', 'Lifestyle', 'Giving', 'hand', 0, 'spend', { tax: 'charity' }), cat('fees', 'Lifestyle', 'Fees and other', 'card'),
  cat('carloan', 'Debt', 'Car loan', 'car'), cat('student', 'Debt', 'Student loan', 'book'), cat('store', 'Debt', 'Other debt', 'card'),
  cat('taxes', 'Taxes', 'Taxes paid', 'doc', 0, 'spend', { tax: 'taxpaid', roll: true }),
  cat('save', 'Saving', 'Savings goals', 'target', 0, 'save'), cat('invest', 'Saving', 'Investing', 'chart', 0, 'save'),
  cat('income', 'Income', 'Paycheck', 'in', 0, 'income', { tax: 'wages' }), cat('interest', 'Income', 'Interest', 'in', 0, 'income', { tax: 'interest', extra: true }), cat('otherin', 'Income', 'Other income', 'in', 0, 'income', { extra: true }), cat('refund', 'Income', 'Refunds', 'in', 0, 'income', { extra: true }),
  cat('transfer', 'Transfer', 'Transfer', 'swap', 0, 'transfer'),
  ...[['biz-income', 'Sales', 'in', 'biz-in', 'gross'], ['biz-ads', 'Advertising', 'chart', 'biz-out', 'ads'], ['biz-software', 'Software and office', 'box', 'biz-out', 'office'], ['biz-supplies', 'Supplies', 'box', 'biz-out', 'supplies'], ['biz-contract', 'Contractors', 'hand', 'biz-out', 'contract'], ['biz-travel', 'Business travel', 'plane', 'biz-out', 'biztravel'], ['biz-fees', 'Fees and insurance', 'card', 'biz-out', 'bizfees']].map(([i, n, ic, k, t]) => cat(i, 'Business', n, ic, 0, k, { tax: t })),
  ...[['rent-income', 'Rent received', 'in', 'rent-in', 'rents'], ['rent-repairs', 'Repairs', 'tool', 'rent-out', 'rentrepairs'], ['rent-insurance', 'Rental insurance', 'shield', 'rent-out', 'rentins'], ['rent-tax', 'Property tax', 'doc', 'rent-out', 'renttax'], ['rent-other', 'Other rental costs', 'box', 'rent-out', 'rentother']].map(([i, n, ic, k, t]) => cat(i, 'Rental', n, ic, 0, k, { tax: t })),
].map((c, i) => ({ ...c, ord: i }));

export const LISTS = ['accounts', 'txns', 'cats', 'recur', 'budget', 'rules', 'goals', 'invoices', 'miles', 'secs', 'trades', 'prices', 'vals', 'mix', 'ents'];
export const newFile = (name = 'My money') => ({
  v: 1, id: newId('f'), created: today(), ...Object.fromEntries(LISTS.map(l => [l, []])), cats: defaultCats(),
  mix: [['US stocks', 60], ['International stocks', 20], ['Bonds', 12], ['Real estate', 5], ['Cash', 3]].map(([id, pct]) => ({ id, pct })),
  set: { name, currency: 'USD', cushion: 50000, debtExtra: 0, debtOrder: 'rate', mileRate: 72.5, payAcct: '' }, stamps: {}, gone: {},
});
export const byDate = (a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1;

/* ---------- change tracking: every record is one key, such as txns/t123 or set/cushion ---------- */
export function snapshot(S) {
  const m = new Map();
  for (const l of LISTS) for (const r of S[l]) m.set(`${l}/${r.id}`, JSON.stringify(r));
  for (const [k, v] of Object.entries(S.set)) m.set(`set/${k}`, JSON.stringify(v));
  return m;
}
// what changed since `before`; also stamps the changes so two devices can be merged later
export function commit(S, before, now = Date.now()) {
  const after = snapshot(S), changes = [];
  for (const [k, b] of after) { const a = before.get(k); if (a !== b) { changes.push({ k, a, b }); S.stamps[k] = now; delete S.gone[k]; } }
  for (const [k, a] of before) if (!after.has(k)) { changes.push({ k, a, b: undefined }); S.gone[k] = now; delete S.stamps[k]; }
  return { after, changes };
}
const cut = k => { const i = k.indexOf('/'); return [k.slice(0, i), k.slice(i + 1)]; };
export function put(S, changes, side) { // side 'a' = put the old values back, 'b' = apply the new ones
  const idx = {};
  for (const c of changes) {
    const [l, id] = cut(c.k), v = c[side];
    if (l === 'set') { if (v === undefined) delete S.set[id]; else S.set[id] = JSON.parse(v); continue; }
    const at = (idx[l] ||= new Map(S[l].map((r, i) => [r.id, i]))), i = at.get(id);
    if (v === undefined) { if (i !== undefined) S[l][i] = null; at.delete(id); } else if (i === undefined) { at.set(id, S[l].length); S[l].push(JSON.parse(v)); } else S[l][i] = JSON.parse(v);
  }
  for (const l of Object.keys(idx)) S[l] = S[l].filter(Boolean);
  S.txns.sort(byDate); S.cats.sort((a, b) => a.ord - b.ord);
}

/* ---------- merging two copies of the same file: the newest edit of each record wins ---------- */
export function merge(A, B) {
  const a = snapshot(A), b = snapshot(B), out = new Map(), stamps = {}, gone = {};
  const at = (S, m, k) => m.has(k) ? [S.stamps[k] || 0, m.get(k)] : S.gone[k] ? [S.gone[k], null] : [-1, null];
  for (const k of new Set([...a.keys(), ...b.keys(), ...Object.keys(A.gone), ...Object.keys(B.gone)])) {
    const x = at(A, a, k), y = at(B, b, k), w = x[0] !== y[0] ? (x[0] > y[0] ? x : y) : (x[1] || '') >= (y[1] || '') ? x : y;
    if (w[1] === null) gone[k] = w[0]; else { out.set(k, w[1]); if (w[0]) stamps[k] = w[0]; }
  }
  // someone deleted an account or category that the other person was still using: keep it, so no money disappears
  const keep = k => { if (!out.has(k) && (a.has(k) || b.has(k))) { out.set(k, a.get(k) ?? b.get(k)); stamps[k] = (gone[k] || 0) + 1; delete gone[k]; } };
  for (const [k, v] of [...out]) {
    if (!/^(txns|recur|trades)\//.test(k)) continue; const r = JSON.parse(v);
    keep('accounts/' + r.acct); if (r.sec) keep('secs/' + r.sec); if (r.to) keep('accounts/' + r.to);
    for (const c of r.split ? r.split.map(p => p.cat) : [r.cat]) if (c && c !== 'none') keep('cats/' + c);
  }
  const S = { ...A, ...Object.fromEntries(LISTS.map(l => [l, []])), set: {}, stamps, gone, created: A.created < B.created ? A.created : B.created };
  for (const [k, v] of out) { const [l, id] = cut(k); if (l === 'set') S.set[id] = JSON.parse(v); else S[l].push(JSON.parse(v)); }
  const ids = new Set(S.txns.map(t => t.id)); for (const t of S.txns) if (t.pair && !ids.has(t.pair)) delete t.pair;
  S.txns.sort(byDate); S.cats.sort((x, y) => x.ord - y.ord);
  return S;
}
export const same = (A, B) => { const a = snapshot(A), b = snapshot(B); return a.size === b.size && [...a].every(([k, v]) => b.get(k) === v); };

// opening files written by older versions; each step brings a file up one version
export function upgrade(S) {
  if (!S || typeof S !== 'object' || !Array.isArray(S.txns)) throw new Error('This isn’t a Ledgerwren file.');
  if (S.v > 1) throw new Error('This file was saved by a newer version of Ledgerwren. Update the app, then open it again.');
  const base = newFile(); for (const l of LISTS) S[l] ||= []; S.set = { ...base.set, ...S.set }; S.stamps ||= {}; S.gone ||= {}; S.created ||= monthOf(today()) + '-01';
  return S;
}
