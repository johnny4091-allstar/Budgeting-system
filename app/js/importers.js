// Reading bank files (CSV, OFX, QFX, QIF) and folding them into the file without creating duplicates.
import { iso, isDate, daysBetween, addDays, today } from './dates.js';
import { newId, byDate } from './data.js';
import { acct, cat, datesOf, isPaid, touch } from './engine.js';

export const cents = v => { let a = String(v ?? '').replace(/[$€£¥\s\u00a0]/g, ''); let neg = /^\(.*\)$/.test(a) || /^[-−]|[-−]$/.test(a); a = a.replace(/[()−+-]/g, ''); if (/,\d{1,2}$/.test(a) && !/\.\d/.test(a.slice(a.lastIndexOf(',')))) a = a.replace(/\./g, '').replace(',', '.'); else a = a.replace(/,/g, ''); return a === '' || isNaN(+a) ? NaN : Math.round(+a * 100) * (neg ? -1 : 1); };

/* ---------- CSV ---------- */
export function splitCSV(text) {
  text = text.replace(/^\ufeff/, ''); const top = text.split(/\r?\n/).filter(l => l.trim()).slice(0, 12), sep = [',', ';', '\t'].map(s => [s, top.filter(l => l.split(s).length > 2).length, Math.max(...top.map(l => l.split(s).length), 0)]).sort((a, b) => b[1] - a[1] || b[2] - a[2])[0][0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && !cell.trim()) { q = true; cell = ''; } else if (c === sep) { row.push(cell.trim()); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell.trim()); rows.push(row); row = []; cell = ''; } else cell += c;
  }
  if (cell || row.length) { row.push(cell.trim()); rows.push(row); } return rows.filter(r => r.some(c => c));
}
export function readDate(s, fmt = 'mdy') {
  s = String(s || '').trim(); let m = s.match(/^(\d{4})[-/.]?(\d{2})[-/.]?(\d{2})/); if (m) { const d = iso(+m[1], +m[2], +m[3]); return isDate(d) ? d : null; }
  m = s.match(/^(\d{1,2})[-/. ](\d{1,2})[-/.' ]\s*(\d{2,4})/); if (!m) { const t = /[a-z]{3}/i.test(s) && Date.parse(s + ' UTC'); return t ? new Date(t).toISOString().slice(0, 10) : null; }
  let y = +m[3]; if (y < 100) y += y > 70 ? 1900 : 2000; const d = fmt === 'dmy' ? iso(y, +m[2], +m[1]) : iso(y, +m[1], +m[2]); return isDate(d) ? d : null;
}
export function guessColumns(rows) {
  const at = rows.findIndex(r => r.some(c => /date/i.test(c)) && r.some(c => /amount|debit|credit|withdraw|deposit|paid/i.test(c))), head = at >= 0 ? rows[at].map(c => c.toLowerCase()) : null;
  const find = (...k) => { for (const x of k) { const i = head.findIndex(h => h.includes(x)); if (i >= 0) return i; } return -1; };
  const body = rows.slice(at + 1); let map;
  if (head) map = { date: find('posting date', 'posted', 'transaction date', 'date'), payee: find('description', 'payee', 'merchant', 'name', 'details', 'memo'), amount: find('amount'), out: find('debit', 'withdraw', 'paid out', 'money out'), in: find('credit', 'deposit', 'paid in', 'money in'), note: find('memo', 'note'), cat: find('category') };
  else { const r = body[0] || [], d = r.findIndex(c => readDate(c)), n = r.findIndex((c, i) => i !== d && /\d/.test(c) && !isNaN(cents(c))); map = { date: d, amount: n, payee: r.findIndex((c, i) => i !== d && i !== n && /[a-z]/i.test(c)), out: -1, in: -1, note: -1, cat: -1 }; }
  if (map.amount >= 0) map.out = map.in = -1; if (map.note === map.payee) map.note = -1;
  const ds = body.map(r => r[map.date] || ''), over = i => ds.some(s => { const m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.]/); return m && +m[i] > 12; });
  return { map, body, head: at >= 0 ? rows[at] : null, fmt: over(1) && !over(2) ? 'dmy' : 'mdy' };
}
export function readCSV(text, opt = {}) {
  const rows = splitCSV(text), g = guessColumns(rows), map = { ...g.map, ...opt.map }, fmt = opt.fmt || g.fmt, good = []; let bad = 0;
  if (map.date < 0 || map.payee < 0 || (map.amount < 0 && map.out < 0 && map.in < 0)) return { error: 'Couldn’t find the date, description and amount columns. Choose them below.', map, head: g.head || rows[0] || [], fmt, good, bad };
  const seen = {};
  for (const r of g.body) {
    const date = readDate(r[map.date], fmt); let amt = map.amount >= 0 ? cents(r[map.amount]) : (Math.abs(cents(r[map.in]) || 0)) - Math.abs(cents(r[map.out]) || 0); if (opt.flip) amt = -amt;
    if (!date || isNaN(amt) || !amt) { bad++; continue; }
    const payee = r[map.payee] || 'No description', k = `${date}|${amt}|${payee}`; seen[k] = (seen[k] || 0) + 1;
    good.push({ date, payee, amt, ext: `csv:${k}|${seen[k]}`, note: map.note >= 0 ? r[map.note] || '' : '', catName: map.cat >= 0 ? r[map.cat] || '' : '' });
  }
  return { good, bad, map, fmt, head: g.head || g.body[0]?.map((_, i) => `Column ${i + 1}`) || [] };
}

/* ---------- OFX and QFX ---------- */
const unesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').trim();
export function readOFX(text) {
  const tag = (s, n) => { const m = s.match(new RegExp(`<${n}>([^<\\r\\n]*)`, 'i')); return m ? unesc(m[1]) : ''; }, out = [];
  for (const st of text.match(/<(CC)?STMTRS>[\s\S]*?(?=<\/(CC)?STMTRS>|<(CC)?STMTRS>|$)/gi) || []) {
    const good = []; let bad = 0; const id = tag(st, 'ACCTID');
    for (const t of st.match(/<STMTTRN>[\s\S]*?(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>|$)/gi) || []) {
      const date = readDate(tag(t, 'DTPOSTED')), amt = cents(tag(t, 'TRNAMT')), fit = tag(t, 'FITID'); if (!date || isNaN(amt)) { bad++; continue; } if (!amt) continue;
      const name = tag(t, 'NAME') || tag(t, 'MEMO') || 'No description', memo = tag(t, 'MEMO');
      good.push({ date, payee: name, amt, ext: `ofx:${fit || `${date}|${amt}|${name}`}`, note: memo && memo !== name ? memo : '', num: tag(t, 'CHECKNUM') });
    }
    const led = st.match(/<LEDGERBAL>[\s\S]*?(?=<\/LEDGERBAL>|<AVAILBAL>|$)/i)?.[0] || '', bal = cents(tag(led, 'BALAMT'));
    out.push({ last4: id.slice(-4), card: /CCSTMTRS/i.test(st), good, bad, bal: isNaN(bal) ? null : bal, balDate: readDate(tag(led, 'DTASOF')) });
  }
  return out.length ? { accounts: out } : { error: 'No bank or card transactions found in this file.' };
}

/* ---------- QIF: the format older money programs export ---------- */
export function readQIF(text, fmt) {
  const lines = text.split(/\r?\n/), out = []; let cur = null, list = false, rec = {}, name = '', type = 'Bank', splits = [];
  const ds = lines.filter(l => /^D\d/.test(l)); fmt ||= ds.some(l => +l.slice(1).split(/[-/.]/)[0] > 12) ? 'dmy' : 'mdy';
  const book = () => { cur = out.find(a => a.name === name && name) || null; if (!cur) out.push(cur = { name, card: /CCard/i.test(type), good: [], bad: 0, bal: null }); };
  for (const raw of lines) {
    const c = raw[0], v = raw.slice(1).trim(); if (!c) continue;
    if (c === '!') { if (/^!Account/i.test(raw)) { list = true; rec = {}; } else if (/^!Type:(Bank|CCard|Cash|Oth)/i.test(raw)) { list = false; type = raw.split(':')[1]; book(); rec = {}; splits = []; } else if (/^!Type/i.test(raw)) { list = false; cur = null; } continue; }
    if (c !== '^') { if (c === 'S') splits.push({ catName: v }); else if (c === '$' && splits.length) splits.at(-1).amt = cents(v); else if (c !== 'E') rec[c] = v; continue; }
    if (list) { name = rec.N || name; } else if (cur && (rec.D || rec.T || rec.U)) {
      const date = readDate(rec.D.replace(/ /g, ''), fmt), amt = cents(rec.T || rec.U);
      if (/^Opening Balance/i.test(rec.P || '')) { cur.name ||= (rec.L || '').replace(/^\[|\]$/g, ''); cur.open = amt; cur.openDate = date; }
      else if (!date || isNaN(amt)) cur.bad++; else if (amt) { const n = cur.good.filter(g => g.date === date && g.amt === amt && g.payee === (rec.P || rec.M || 'No description')).length + 1, payee = rec.P || rec.M || 'No description';
        cur.good.push({ date, payee, amt, ext: `qif:${date}|${amt}|${payee}|${n}`, note: rec.M && rec.P ? rec.M : '', catName: rec.L || '', num: rec.N || '', status: /[XR]/.test(rec.C || '') ? 'reconciled' : 'cleared', split: splits.length > 1 && splits.every(s => s.amt) && splits.reduce((a, s) => a + s.amt, 0) === amt ? splits : null }); }
    }
    rec = {}; splits = [];
  }
  const accounts = out.filter(a => a.good.length); return accounts.length ? { accounts } : { error: 'No bank or card transactions found in this file.' };
}
export function readFile(name, text, opt) {
  if (/<OFX>|OFXHEADER/i.test(text)) return { kind: 'ofx', ...readOFX(text) };
  if (/\.qif$/i.test(name) || /^!(Type|Account|Option)/im.test(text.slice(0, 400))) return { kind: 'qif', ...readQIF(text, opt?.fmt) };
  const r = readCSV(text, opt); return { kind: 'csv', ...r, accounts: r.error ? [] : [{ good: r.good, bad: r.bad, bal: null }] };
}

/* ---------- folding rows into the file ---------- */
export function tidy(raw) { // 'SQ *BLUEBIRD COFFEE 0419 SEATTLE' reads better as 'Bluebird Coffee Seattle'
  let s = raw.replace(/^(SQ|TST|SP|PY|PP|PAYPAL|POS|DEBIT|CHECKCARD|PURCHASE|ACH|RECURRING)\b[\s*:#-]*/i, '').replace(/^(SQ|TST|SP|PY|PP|PAYPAL)\s*\*\s*/i, '').replace(/\s*[#*]?\b[\dX]{3,}\b.*$/i, m => /[a-z]{4,}/i.test(m) ? ' ' + m.replace(/\b\S*\d\S*\b/g, '') : '').replace(/[*#]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (s.length < 3) s = raw.trim(); if (s === s.toUpperCase()) s = s.toLowerCase().replace(/(^|[\s/&.-])([a-z])/g, (_, a, b) => a + b.toUpperCase()); return s;
}
const norm = s => s.toLowerCase().replace(/[^a-z]+/g, ' ').trim();
const like = (a, b) => { const x = norm(a), y = norm(b); return !!x && !!y && (x.includes(y) || y.includes(x) || x.split(' ').some(w => w.length > 3 && y.split(' ').includes(w))); };
export const ruleFor = (S, payee) => S.rules.find(r => payee.toLowerCase().includes(r.has.toLowerCase()));
export function guessCat(S, payee) { // a rule first, then however this payee was filed last time
  const r = ruleFor(S, payee); if (r) return r.cat; const n = norm(payee); return (n && S.txns.find(t => !t.split && t.cat !== 'none' && t.cat !== 'transfer' && norm(t.payee) === n)?.cat) || 'none';
}
export function fold(S, id, rows, { makeCats = false } = {}) {
  const have = new Set(), open = S.txns.filter(t => t.acct === id && !t.ext), byName = new Map(S.cats.map(c => [c.name.toLowerCase(), c.id])); for (const t of S.txns) if (t.acct === id && t.ext) have.add(t.ext);
  const linked = new Map(S.txns.filter(t => t.acct === id && t.ext).map(t => [t.ext, t])), res = { added: 0, matched: 0, skipped: 0 }, fresh = [];
  const catFor = n => { n = (n || '').split('|')[0].trim(); if (!n) return null; if (/^\[.*\]$/.test(n)) return 'transfer'; const leaf = n.split(':').pop().trim(); const hit = byName.get(leaf.toLowerCase()) || byName.get(n.toLowerCase()); if (hit || !makeCats) return hit || null; const c = { id: newId('c'), group: 'Imported', name: leaf, icon: 'box', plan: 0, kind: 'spend', ord: S.cats.length }; S.cats.push(c); byName.set(leaf.toLowerCase(), c.id); return c.id; };
  const seen = acct(S, id);
  for (const r of rows) {
    if (have.has(r.ext)) { const t = linked.get(r.ext); if (t && t.status === 'pending' && !r.pending) { t.status = 'cleared'; t.date = r.date; t.amt === r.amt || t.split || (t.amt = r.amt); } res.skipped++; continue; }
    have.add(r.ext); const i = open.map((t, i) => [t, i]).filter(([t]) => Math.abs(daysBetween(t.date, r.date)) <= 5 && (t.amt === r.amt || (t.auto && Math.sign(t.amt) === Math.sign(r.amt) && Math.abs(t.amt - r.amt) <= Math.abs(t.amt) * .3 && like(t.payee, r.payee)))).sort((a, b) => (like(b[0].payee, r.payee) - like(a[0].payee, r.payee)) || Math.abs(daysBetween(a[0].date, r.date)) - Math.abs(daysBetween(b[0].date, r.date)))[0]?.[1];
    if (i !== undefined) { const t = open.splice(i, 1)[0]; t.ext = r.ext; if (!t.split) t.amt = r.amt; if (t.status === 'pending' && !r.pending) t.status = 'cleared'; delete t.auto; res.matched++; continue; }
    const rule = ruleFor(S, r.payee), payee = rule?.name || tidy(r.payee), split = r.split?.map(s => ({ cat: catFor(s.catName) || 'none', amt: s.amt })) || null;
    const t = { id: newId('t'), date: r.date, acct: id, payee, cat: rule?.cat || catFor(r.catName) || guessCat(S, payee), amt: r.amt, note: r.note || '', tags: [], split, status: r.pending ? 'pending' : r.status || 'cleared', ext: r.ext }; if (r.num) t.num = r.num;
    fresh.push(t); res.added++;
  }
  S.txns.push(...fresh); S.txns.sort(byDate); touch();
  for (const t of fresh) linkBill(S, t);
  res.pairs = linkTransfers(S, fresh.filter(t => t.amt)); res.ids = fresh.map(t => t.id); touch(); return res;
}
export function linkBill(S, t) { // is this a bill or paycheck we were expecting?
  const hit = S.recur.filter(r => r.acct === t.acct && Math.sign(r.amt) === Math.sign(t.amt) && like(r.name, t.payee) && Math.abs(r.amt - t.amt) <= Math.abs(r.amt) * .35).flatMap(r => datesOf(r, addDays(t.date, -8), addDays(t.date, 8)).filter(d => !isPaid(S, r, d)).map(d => ({ r, d, far: Math.abs(daysBetween(d, t.date)) }))).sort((a, b) => a.far - b.far)[0];
  if (!hit) return; t.rec = hit.r.id; t.recDate = hit.d; if (t.cat === 'none') t.cat = hit.r.cat; if (!hit.r.vary && t.date >= addDays(today(), -40)) hit.r.amt = t.amt; touch();
}
// two opposite amounts in different accounts within a few days, where both look like a transfer or card payment
export function linkTransfers(S, list = S.txns) {
  const hint = t => t.cat === 'transfer' || /transfer|xfer|payment|autopay|thank you|from |to /i.test(t.payee); let n = 0;
  for (const t of list) {
    if (t.pair || t.rec || !hint(t) || !['none', 'transfer'].includes(t.cat)) continue;
    const o = S.txns.find(x => x.acct !== t.acct && !x.pair && x.amt === -t.amt && Math.abs(daysBetween(x.date, t.date)) <= 4 && hint(x) && (['none', 'transfer'].includes(x.cat) || cat(S, x.cat).kind === 'save'));
    if (o) { t.pair = o.id; o.pair = t.id; t.cat = 'transfer'; if (o.cat === 'none') o.cat = 'transfer'; n++; }
  }
  return n;
}

/* ---------- writing files out ---------- */
const cell = v => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+@\t-]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const toCSV = rows => '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
export const txnsCSV = (S, list) => toCSV([['Date', 'Name', 'Category', 'Account', 'Amount', 'Note', 'Tags', 'Status'], ...list.flatMap(t => (t.split || [{ cat: t.cat, amt: t.amt }]).map(p => [t.date, t.payee, cat(S, p.cat).name, acct(S, t.acct)?.name || '', p.amt / 100, t.note, t.tags.join(' '), t.status]))]);
