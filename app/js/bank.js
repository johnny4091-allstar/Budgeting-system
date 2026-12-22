// Bank connections through SimpleFIN. The customer signs up with SimpleFIN and pastes a setup token; no bank password ever reaches this app.
import { iso, addDays, today } from './dates.js';
import { balance, setBalance, touch } from './engine.js';
import { fold } from './importers.js';
export const SIGNUP = 'https://bridge.simplefin.org/simplefin/create';
const secure = u => { let x; try { x = new URL(u); } catch { return null; } return x.protocol === 'https:' ? x : null; };
const clean = s => String(s || '').replace(/[\u0000-\u001f<>]/g, ' ').slice(0, 300);
export async function claim(token, http) {
  let u; try { u = secure(atob(token.replace(/\s+/g, ''))); } catch { } if (!u) throw new Error('That doesn’t look like a SimpleFIN token. Copy all of it.');
  const r = await http({ method: 'POST', url: u.href, headers: { 'Content-Length': '0' } });
  if (r.status === 403) throw new Error('This token was already used or turned off. If you didn’t use it, disable it at SimpleFIN in case someone else has it, then make a new one.');
  if (r.status !== 200 || !secure(r.text.trim())) throw new Error(`SimpleFIN didn’t accept the token (code ${r.status}). Make a new one and try again.`); return r.text.trim();
}
const amount = v => Math.round(parseFloat(v) * 100), dateOf = t => { const d = new Date(t * 1000); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
export async function fetchBank(access, from, http) {
  const u = secure(access); if (!u) throw new Error('The bank connection is damaged. Connect again.');
  const auth = 'Basic ' + btoa(decodeURIComponent(u.username) + ':' + decodeURIComponent(u.password)); u.username = u.password = ''; const base = u.href.replace(/\/$/, '');
  const j = { errlist: [], connections: [], accounts: [] }, stamp = d => Math.floor(Date.parse(d + 'T00:00:00') / 1000);
  for (let a = from; a <= today(); a = addDays(a, 44)) { // the service prefers windows of 45 days or less
    const b = addDays(a, 44), r = await http({ method: 'GET', url: `${base}/accounts?version=2&pending=1&start-date=${stamp(a)}${b <= today() ? `&end-date=${stamp(b)}` : ''}`, headers: { Authorization: auth } });
    if (r.status === 403) throw new Error('SimpleFIN turned this connection off. Connect again with a new token.'); if (r.status === 402) throw new Error('Your SimpleFIN subscription needs renewing.'); if (r.status !== 200) throw new Error(`The bank connection didn’t answer (code ${r.status}). Try again later.`);
    let x; try { x = JSON.parse(r.text); } catch { throw new Error('The bank connection sent something unreadable. Try again later.'); }
    j.errlist.push(...(x.errlist || (x.errors || []).map(msg => ({ msg })))); j.connections.push(...(x.connections || []));
    for (const n of x.accounts || []) { const o = j.accounts.find(y => y.id === n.id && y.conn_id === n.conn_id); if (!o) { j.accounts.push({ ...n, transactions: n.transactions || [] }); continue; } const seen = new Set(o.transactions.map(t => t.id)); o.transactions.push(...(n.transactions || []).filter(t => !seen.has(t.id))); Object.assign(o, { balance: n.balance, 'balance-date': n['balance-date'] }); }
  }
  const conn = Object.fromEntries((j.connections || []).map(c => [c.conn_id, c.name]));
  return { problems: [...new Set(j.errlist.map(e => clean(e.msg)))], accounts: (j.accounts || []).map(a => ({
    id: String(a.conn_id || a.org?.domain || '') + '/' + a.id, name: clean(a.name), bank: clean(conn[a.conn_id] || a.conn_name || a.org?.name || 'Bank'), currency: a.currency, bal: amount(a.balance), balDate: dateOf(a['balance-date']),
    rows: (a.transactions || []).filter(t => amount(t.amount)).map(t => ({ date: dateOf(t.transacted_at || t.posted || Date.now() / 1000), payee: clean(t.payee || t.description) || 'No description', note: '', amt: amount(t.amount), pending: !!t.pending, ext: `sf:${t.id}` })) })) };
}
export function applyBank(S, data) { // fold new transactions into linked accounts, then match the bank’s balance
  const out = { added: 0, matched: 0, fixed: 0, unlinked: [] };
  for (const b of data.accounts) {
    const a = S.accounts.find(x => x.bankId === b.id); if (!a) { out.unlinked.push(b); continue; }
    if (['cash', 'card'].includes(a.type)) { const r = fold(S, a.id, b.rows); out.added += r.added; out.matched += r.matched; }
    const pend = b.rows.filter(r => r.pending).reduce((x, r) => x + r.amt, 0), mine = balance(S, a.id) - (['cash', 'card'].includes(a.type) ? pend : 0);
    if (a.type === 'invest') { touch(); if (!S.trades.some(t => t.acct === a.id) && mine !== b.bal) { setBalance(S, a.id, b.bal); out.fixed++; } }
    else if (!a.synced && mine !== b.bal) { setBalance(S, a.id, b.bal + (['cash', 'card'].includes(a.type) ? pend : 0)); out.fixed++; } else if (['loan', 'property'].includes(a.type) && mine !== b.bal) { setBalance(S, a.id, b.bal); out.fixed++; }
    a.synced = today(); a.bankBal = b.bal; a.bankDate = b.balDate;
  }
  touch(); return out;
}
export const syncFrom = S => { const l = S.accounts.filter(a => a.bankId).map(a => a.synced || ''); return l.length && l.every(Boolean) ? addDays(l.sort()[0], -7) : addDays(today(), -88); };
