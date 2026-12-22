// Starting up, locking, moving between screens, and wiring buttons to actions.
import { bridge } from './bridge.js';
import { config } from './config.js';
import { X, hooks, act, use, save, flush, savePrefs, refreshRights, syncNow, remind, undo, redo } from './store.js';
import * as vault from './vault.js';
import { newFile, upgrade } from './data.js';
import { sampleFile } from './sample.js';
import { readKey } from './license.js';
import { postDue, upcoming, invoiceTotal, touch } from './engine.js';
import { today, addDays } from './dates.js';
import { V, START, unsorted, CURRENCIES } from './screens.js';
import { ACT, CHG, INP, TICKS, GATED, importOpen, bankSync, updatePrices, askPassword } from './dialogs.js';
import { $, h, usd, day, full, many, icon, bird, btn, opt, F, tick, val, dlg, open, close, form, info, confirm, fail, toast, charts, draw } from './ui.js';

const main = $('#main'), nav = $('#nav'), NAV = [['home', 'Home', 'home'], ['transactions', 'Transactions', 'list'], ['accounts', 'Accounts', 'bank'], ['budget', 'Budget', 'pie'], ['bills', 'Bills', 'cal'], 'Plan ahead', ['forecast', 'Cash forecast', 'wave'], ['goals', 'Goals', 'target'], ['debt', 'Debt payoff', 'down'], 'Bigger picture', ['investments', 'Investments', 'chart'], ['reports', 'Reports', 'bars'], ['business', 'Business and rental', 'brief'], ['taxes', 'Taxes', 'doc']], LAST = [['preferences', 'Preferences', 'gear']];
const oops = e => { const m = e?.message || 'Something went wrong. Try again.'; if ($('#err') && (dlg.el().open || $('#unlock'))) fail(m); else toast(m); };
const dark = matchMedia('(prefers-color-scheme: dark)');
let last = Date.now(), hidden = 0, date = today();

/* ---------- drawing the frame ---------- */
function banner() {
  const r = X.rights, u = X.update || {}, b = (t, a = '', c = '') => `<div class="banner noprint ${c}"><span>${t}</span>${a}</div>`;
  return (X.saveError ? b(h(X.saveError), btn('Try again', 'saveNow', { sm: 1 }), 'bad') : '') + (X.S.sample ? b('This is a made-up household. Click anything.', btn('Start my own budget', 'startOver', { sm: 1 })) : '')
    + (u.state === 'ready' && X.view !== 'preferences' ? b(`Version ${h(u.version)} is ready.`, btn(bridge.kind === 'windows' ? 'Restart and install' : 'Install', 'updInstall', { sm: 1 })) : '')
    + (r.state === 'ended' && !X.S.sample ? b('Your free trial has ended. You can still see, search, back up and export everything.', btn('Enter a licence key', 'licence', { sm: 1 }), 'warn') : r.state === 'trial' && r.left <= 7 && !X.S.sample ? b(`${many(r.left, 'day')} left in your free trial.`, btn('Enter a licence key', 'licence', { sm: 1 })) : '');
}
function status() { const s = X.sync, el = $('#nav .state'); if (el) el.innerHTML = X.prefs.sync ? `<button data-act="go" data-id="preferences">${{ busy: 'Sharing: updating', ok: 'Sharing: up to date', error: 'Sharing: needs a look' }[s.state] || 'Sharing: on'}</button>` : ''; const b = $('#banners'); if (b && X.S) b.innerHTML = banner(); }
export function render(jump) {
  if (!X.S) return; document.body.classList.remove('sheet');
  const a = document.activeElement, id = a && main.contains(a) && a.id, sel = id && a.type !== 'date' && a.type !== 'range' && 'selectionStart' in a ? [a.selectionStart, a.selectionEnd] : null, at = main.scrollTop, n = { transactions: unsorted().length, bills: upcoming(X.S).filter(b => b.late).length };
  const link = ([v, t, i]) => `<a href="#${v}" ${v === X.view ? 'aria-current="page"' : ''}>${icon(i)}${t}${n[v] ? `<em aria-label="${n[v]} to look at">${n[v] > 999 ? '999+' : n[v]}</em>` : ''}</a>`;
  nav.innerHTML = `<button class="add" data-act="add">${icon('plus')}Add transaction</button>` + NAV.map(x => typeof x === 'string' ? `<h2>${x}</h2>` : link(x)).join('') + `<div class="end">${LAST.map(link).join('')}<div class="state"></div></div>`;
  const tab = (v, t, i) => `<a href="#${v}" ${v === X.view ? 'aria-current="page"' : ''}>${icon(i)}<span>${t}</span>${n[v] ? '<em></em>' : ''}</a>`; $('#tabs').innerHTML = tab('home', 'Home', 'home') + tab('transactions', 'Transactions', 'list') + `<button class="plus" data-act="add" aria-label="Add transaction">${icon('plus')}</button>` + tab('budget', 'Budget', 'pie') + `<button data-act="menu" ${['home', 'transactions', 'budget'].includes(X.view) ? '' : 'class="on"'}>${icon('more')}<span>More</span></button>`;
  charts.list = []; $('#tip').hidden = true; main.innerHTML = `<div id="banners">${banner()}</div>` + V[X.view](); draw(); status(); $('#who').textContent = X.S.set.name;
  if (jump) main.scrollTop = 0; else { main.scrollTop = at; if (id) { const e = document.getElementById(id); e?.focus({ preventScroll: true }); if (sel && e?.setSelectionRange) try { e.setSelectionRange(...sel); } catch { } } }
}
const shut = () => { nav.classList.remove('open'); $('#menu').setAttribute('aria-expanded', false); };
function route() { if (!X.S) return; const v = location.hash.slice(1); X.view = V[v] ? v : 'home'; if (X.view !== 'transactions') X.U.tx.pick = null; shut(); render(true); }
function bare(html) { document.body.classList.add('bare'); main.innerHTML = `<div class="front"><div class="brand">${bird}<b>${config.name}</b></div>${html}</div>`; }

/* ---------- the app object: things dialogs need from here ---------- */
export const app = {
  render: () => render(), menu() { const o = nav.classList.toggle('open'); $('#menu').setAttribute('aria-expanded', o); },
  go(v) { close(); location.hash = v; route(); },
  look() { const p = X.prefs.theme, on = p === 'dark' || (p !== 'light' && dark.matches); document.documentElement.dataset.theme = on ? 'dark' : 'light'; document.documentElement.dataset.size = X.prefs.size || 'm'; bridge.theme(on)?.catch?.(() => { }); if (X.S) draw(); },
  async begin(S, key, restored) {
    if (restored && X.prefs.sync) { delete X.prefs.sync; X.sync = { state: 'off', msg: '' }; } use(S, key); X.U = START(); X.sync.state = X.prefs.sync ? 'on' : 'off'; await savePrefs(); document.body.classList.remove('bare'); close(); last = Date.now();
    if (X.rights.edit) act('', S => postDue(S), { quiet: true }); save(); await flush(); if (X.prefs.stay && key.head.mode === 'pass') bridge.setSecret(key.raw).catch(() => { }); route(); background();
  },
  confirmReplace(fn) { if (!X.S || X.S.sample) return fn(); confirm('Replace what’s open?', `“${h(X.S.set.name)}” will be replaced on this device. A copy is kept, and you can go back to it from Preferences.`, 'Replace', async () => { await flush(); await bridge.keep(); await fn(); }); },
  lock() { if (!X.S || X.key.head.mode !== 'pass') return; flush().then(() => { const head = X.key.head; X.S = X.key = X.snap = null; X.undo = []; X.redo = []; touch(); close(); nav.innerHTML = ''; $('#tabs').innerHTML = ''; $('#toast').innerHTML = ''; $('#sheet').innerHTML = ''; unlock({ key: head }); }); },
  fresh() { welcome(!!X.S); },
  async updates(manual) {
    if (!X.canSelf || ['loading', 'ready', 'checking'].includes(X.update?.state)) return; X.update = { state: 'checking' }; if (manual) render();
    try { const r = await bridge.updates.check(); X.update = r ? { state: 'found', ...r } : { state: 'none' }; if (r && X.prefs.autoup !== false && !manual) return app.updGet(); } catch (e) { X.update = manual ? { state: 'error', msg: e.message } : {}; } if (X.view === 'preferences') render();
  },
  async updGet() { X.update = { ...X.update, state: 'loading', pct: 0 }; if (X.view === 'preferences') render(); try { await bridge.updates.download(); X.update.state = 'ready'; } catch (e) { X.update = { state: 'error', msg: e.message }; } render(); },
  palette() {
    if (!X.S) return; let i = 0, hits = []; const S = X.S, all = [...[...NAV, ...LAST].filter(Array.isArray).map(([v, t, ic]) => [t, 'Go to', ic, () => app.go(v)]), ...[['Add transaction', 'plus', 'add'], ['Transfer between accounts', 'swap', 'transfer'], ['Import a file', 'file', 'import'], ['Add a bill', 'cal', 'addBill'], ['Add a goal', 'target', 'addGoal'], ['Add an account', 'bank', 'addAcct'], ['Record a trade', 'chart', 'addTrade'], ['Edit categories', 'gear', 'cats'], ['Save a full backup', 'in', 'backup'], ...(X.key.head.mode === 'pass' ? [['Lock', 'lock', 'lock']] : [])].map(([t, ic, a]) => [t, 'Do', ic, () => run(a, {})]), ...S.accounts.filter(a => ['cash', 'card'].includes(a.type)).map(a => [a.name, 'Account', 'bank', () => ACT.openAcct({ id: a.id })])];
    const find = q => q ? [...all.filter(x => x[0].toLowerCase().includes(q)), ...S.txns.filter(t => t.payee.toLowerCase().includes(q)).slice(0, 6).map(t => [t.payee, `${day(t.date)}, ${usd(Math.abs(t.amt))}`, 'list', () => ACT.edit({ id: t.id })])].slice(0, 9) : all.slice(0, 8);
    const paint = () => { hits = find($('#pal').value.trim().toLowerCase()); i = Math.min(i, Math.max(0, hits.length - 1)); $('#hits').innerHTML = hits.map((x, k) => `<button class="${k === i ? 'on' : ''}" data-hit="${k}">${icon(x[2])}<span>${h(x[0])}</span><span>${h(x[1])}</span></button>`).join('') || '<p class="soft none">Nothing found.</p>'; };
    open('<input id="pal" type="text" placeholder="Search or jump to" aria-label="Search or jump to" autocomplete="off"><div id="hits"></div>'); $('#pal').focus(); paint(); $('#pal').oninput = () => { i = 0; paint(); };
    const pick = k => { const x = hits[k]; if (!x) return; close(); x[3](); }; $('#hits').onclick = e => { const b = e.target.closest('[data-hit]'); if (b) pick(+b.dataset.hit); };
    $('#pal').onkeydown = e => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d && hits.length) { e.preventDefault(); i = (i + d + hits.length) % hits.length; paint(); } else if (e.key === 'Enter') { e.preventDefault(); pick(i); } };
  },
};
Object.assign(hooks, { render: () => render(), toast, status, paywall() { info('Your free trial has ended', '<p>You can still see, search, back up and export everything. Enter a licence key to add and change things.</p>', btn('Not now', 'close') + (config.buyUrl && X.canSelf ? btn('Buy a licence', 'buy') : '') + btn('Enter a key', 'licence', { go: 1 })); } });
Object.assign(ACT, { saveNow() { save(); return flush(); }, wSetup: setup, wSample: () => app.confirmReplace(async () => { await app.begin(sampleFile(), await vault.newKey('')); app.go('home'); }), wJoin: join, wBack() { document.body.classList.remove('bare'); route(); }, wRestore: rescue, unlockPrint: () => finger(true) });

/* ---------- first screens ---------- */
function welcome(back) {
  const c = (a, ic, t, s) => `<button class="choice" data-act="${a}">${icon(ic)}<span><b>${t}</b><span class="small soft">${s}</span></span></button>`;
  bare(`<h1>Know what’s safe to spend</h1><p class="lede">Your budget stays on this device, in your own file.</p>${c('wSetup', 'plus', 'Start my budget', 'Takes about a minute')}${c('wSample', 'pie', 'Look around first', 'A made-up household with a year of history')}${c('openFile', 'file', 'Open a backup file', 'From another device, or one you saved')}${c('wJoin', 'link', 'Join a shared budget', 'A file someone put in OneDrive, Google Drive or Dropbox')}${back ? btn('Go back', 'wBack') : ''}`);
}
function setup() {
  let cur = 'USD'; try { cur = { US: 'USD', CA: 'CAD', GB: 'GBP', AU: 'AUD', NZ: 'NZD', IN: 'INR', MX: 'MXN', BR: 'BRL', ZA: 'ZAR', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', SG: 'SGD', HK: 'HKD', PH: 'PHP', NG: 'NGN', KE: 'KES', JP: 'JPY' }[new Intl.Locale(navigator.language).region] || (/^(de|fr|es|it|nl|pt|fi|el|ga)\b/.test(navigator.language) ? 'EUR' : 'USD'); } catch { }
  form('Start my budget', `<div class="pair">${F('Name', '<input id="w-name" value="My money">')}${F('Currency', `<select id="w-cur">${opt(CURRENCIES, cur)}</select>`)}</div>${F('Password', '<input type="password" id="w-new" autocomplete="new-password">', 'Optional, but a good idea. It locks your file so nobody else can read it.')}${F('Type it again', '<input type="password" id="w-two" autocomplete="new-password">')}<p class="small soft">Write the password down somewhere safe. If you forget it, it can’t be recovered.</p>`, 'Start', () => {
    const a = $('#w-new').value; if (a !== $('#w-two').value) throw new Error('The two passwords don’t match.'); if (a && a.length < 8) throw new Error('Use at least 8 characters.'); const S = newFile(val('w-name') || 'My money'); S.set.currency = val('w-cur');
    const go = async () => { await app.begin(S, await vault.newKey(a)); app.go('home'); }; if (!X.S || X.S.sample) return go(); app.confirmReplace(go); return false;
  });
}
async function join() {
  const r = await bridge.syncPick(false); if (!r) return; const text = await bridge.syncRead(r.ref); if (!text) throw new Error('That file is empty. Wait for your cloud app to finish downloading it, then try again.'); const f = vault.parse(text);
  await askPassword(f, 'Join a shared budget', 'Type the password for this shared file.', async raw => { const S = await vault.open(f, raw); app.confirmReplace(async () => { await app.begin(S, { raw, head: f.key }); X.prefs.sync = r; await savePrefs(); app.go('home'); toast('You’re both on the same budget now'); syncNow(); }); });
}
let locked = null;
function unlock(f) {
  locked = f; bare(`<form id="unlock" novalidate><h1>Welcome back</h1>${F('Password', '<input type="password" id="u-pass" autocomplete="current-password" autofocus>')}<p class="err" id="err" role="alert"></p><div class="acts"><button class="btn go" id="ok">Unlock</button>${X.prefs.stay && bridge.askFingerprint ? btn('Use fingerprint or face', 'unlockPrint') : ''}</div><p class="small soft gap"><button type="button" class="link" data-act="wRestore">Can’t get in?</button></p></form>`); $('#u-pass').focus();
}
const enter = async raw => { const f = vault.parse(await bridge.read()); await app.begin(await vault.open(f, raw), { raw, head: f.key }); };
async function finger(asked) { if (!X.prefs.stay) return false; if (bridge.askFingerprint && !await bridge.askFingerprint()) return false; const raw = await bridge.secret(); if (!raw) { if (asked) throw new Error('Type your password this time.'); return false; } await enter(raw); return true; }
function rescue() { info('Can’t get in?', '<p>Nobody can open your file without its password, including us. If you have an older backup with a password you remember, you can open that instead.</p>', btn('Close', 'close') + btn('Earlier days', 'restore') + btn('Open a backup file', 'openFile') + btn('Start again', 'wSetup')); }

/* ---------- quiet jobs ---------- */
let begun = false;
function background() {
  const soon = (ms, f) => setTimeout(() => { if (X.S) f(); }, ms); if (X.prefs.sync) syncNow(); soon(1500, () => remind()); soon(3000, () => { if (X.prefs.bank && Date.now() - (X.prefs.bankAt || 0) > 6 * 36e5) bankSync(true); }); soon(6000, () => { if (X.prefs.priceKey && Date.now() - (X.prefs.pricesAt || 0) > 20 * 36e5) updatePrices(true); });
  if (begun) return; begun = true; setTimeout(() => app.updates(), 5000); setInterval(() => app.updates(), 6 * 36e5); setInterval(() => { if (X.S && X.prefs.sync) syncNow(); if (X.S && X.prefs.bank && Date.now() - (X.prefs.bankAt || 0) > 12 * 36e5) bankSync(true); }, 12e4);
  setInterval(() => { idle(); if (X.S && today() !== date) { date = today(); touch(); if (X.rights.edit) act('', S => postDue(S), { quiet: true }); refreshRights(); render(); } }, 15e3);
}
function idle() { const m = X.prefs.autolock ?? 15; if (X.S && m && X.key.head.mode === 'pass' && Date.now() - last > m * 6e4) app.lock(); }
export function invoiceSheet(i) {
  const e = X.S.ents.find(x => x.id === i.ent) || {}, t = invoiceTotal(i), pre = s => h(s).replace(/\n/g, '<br>');
  $('#sheet').innerHTML = `<div class="ends"><div><h1>Invoice</h1><p>Number ${i.no}</p></div><div class="r"><b>${h(e.name)}</b><p>${pre(e.addr)}</p></div></div><div class="ends"><div><h3>Bill to</h3><p><b>${h(i.who)}</b><br>${pre(i.to)}</p></div><div class="r"><p>Date: ${full(i.date)}</p><p>Due: <b>${full(i.due)}</b></p>${i.paid ? `<p>Paid ${full(i.paid)}</p>` : ''}</div></div><table><thead><tr><th>Item</th><th class="r">Quantity</th><th class="r">Price</th><th class="r">Amount</th></tr></thead><tbody>${i.lines.map(l => `<tr><td>${h(l.what)}</td><td class="r">${l.qty}</td><td class="r num">${usd(l.price)}</td><td class="r num">${usd(Math.round(l.qty * l.price))}</td></tr>`).join('')}</tbody></table><table class="tot"><tbody>${t.tax ? `<tr><td>Subtotal</td><td class="r num">${usd(t.sub)}</td></tr><tr><td>Tax, ${i.tax}%</td><td class="r num">${usd(t.tax)}</td></tr>` : ''}<tr><td><b>${i.paid ? 'Total' : 'To pay'}</b></td><td class="r num"><b>${usd(t.all)}</b></td></tr></tbody></table>${i.note ? `<p>${pre(i.note)}</p>` : ''}${e.pay ? `<h3>How to pay</h3><p>${pre(e.pay)}</p>` : ''}`; document.body.classList.add('sheet');
}

/* ---------- events ---------- */
function run(a, data, el) { if (X.S && GATED.has(a) && !X.rights.edit && !X.S.sample) return hooks.paywall(); try { ACT[a]?.(data, el)?.catch?.(oops); } catch (e) { oops(e); } }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (b) { if (b.closest('#nav')) shut(); return run(b.dataset.act, b.dataset, b); }
  const a = e.target.closest('#nav a, #tabs a'); if (a) { if (a.hash === location.hash) { shut(); main.scrollTop = 0; } } else if (!e.target.closest('#nav')) shut(); if (e.target === dlg.el() && !$('#dlg form')) close();
});
document.addEventListener('change', e => { const t = e.target, f = t.dataset?.chg ? CHG[t.dataset.chg] : TICKS[t.id] || (t.type === 'checkbox' && CHG[t.id]); if (f) try { f(t)?.catch?.(oops); } catch (x) { oops(x); } });
document.addEventListener('input', e => { const f = e.target.dataset?.inp; if (f) INP[f](e.target); });
document.addEventListener('submit', async e => {
  e.preventDefault(); const ok = $('#ok'); if (ok?.disabled) return; if (ok) ok.disabled = true; if ($('#err')) $('#err').textContent = '';
  try { if (e.target.id === 'unlock') { await enter(await vault.keyFrom(locked, $('#u-pass').value)); } else if (dlg.save && await dlg.save() !== false) close(); } catch (x) { oops(x); } if (ok) ok.disabled = false;
});
document.addEventListener('keydown', e => {
  last = Date.now(); const typing = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && !['checkbox', 'range'].includes(e.target.type), mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), box = dlg.el().open; if (!X.S) return;
  if (mod && k === 'k') { e.preventDefault(); if (!box) app.palette(); } else if (mod && k === 'p') { e.preventDefault(); if (!box) run(['reports', 'taxes'].includes(X.view) ? 'print' : 'none', {}); } else if (mod && !typing && !box && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); redo(); } else if (mod && k === 'z' && !typing && !box) { e.preventDefault(); undo(); } else if (k === 'n' && !mod && !e.altKey && !typing && !box) { e.preventDefault(); run('add', {}); } else if (e.key === 'Escape') shut();
});
for (const t of ['pointerdown', 'wheel', 'touchmove']) addEventListener(t, () => { last = Date.now(); }, { passive: true });
addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer?.files[0]; if (!f || !X.S || $('#f-file')) return; if (!X.rights.edit && !X.S.sample) return hooks.paywall(); importOpen(f).catch(oops); });
addEventListener('hashchange', () => { if (location.hash.slice(1) !== X.view) route(); }); addEventListener('unhandledrejection', e => { console.error(e.reason); oops(e.reason); }); dark.addEventListener('change', app.look);
document.addEventListener('visibilitychange', () => { if (document.hidden) { hidden = Date.now(); flush(); } else back(); }); const back = () => { idle(); if (X.S && X.prefs.sync && Date.now() - hidden > 5000) syncNow(); };
bridge.on('flush', () => flush()); bridge.on('resume', back); bridge.on('update:progress', p => { if (X.update) X.update.pct = Math.round(p); const e = $('#up-pct'); if (e) e.textContent = Math.round(p) + '%'; });
bridge.on('back', () => { if (dlg.el().open) close(); else if (nav.classList.contains('open')) shut(); else if (X.S && X.view !== 'home') app.go('home'); else bridge.minimize(); });
bridge.on('quit', async () => { await flush(); bridge.quitReady?.(); }); bridge.on('sync', () => syncNow());
let W = 0; new ResizeObserver(() => { if (main.clientWidth !== W) { W = main.clientWidth; draw(); } }).observe(main);

/* ---------- go ---------- */
async function boot() {
  X.prefs = await bridge.prefs().catch(() => ({})) || {}; document.documentElement.dataset.on = bridge.kind; app.look(); [X.version, X.canSelf] = await Promise.all([bridge.version(), bridge.updates.self()].map(p => p.catch(() => null))); if (X.prefs.licence) { const l = await readKey(X.prefs.licence); X.lic = l.error ? null : l; }
  const text = await bridge.read(); if (!text) return welcome(); let f;
  try { f = vault.parse(text); if (f.key.mode === 'open') return await enter(f.key.raw); } catch (e) { bare(`<h1>Your file didn’t open</h1><p class="lede">${h(e.message)}</p><p>Your backups are separate and should still be fine.</p><div class="acts gap">${btn('Earlier days', 'restore', { go: 1 })}${btn('Open a backup file', 'openFile')}${btn('Start again', 'wSetup')}</div>`); return; }
  unlock(f); finger().catch(() => { });
}
boot().catch(e => { bare(`<h1>Something went wrong</h1><p class="lede">${h(e.message)}</p>`); console.error(e); });
if (window.__test) Object.assign(window.__test, { X, app, upgrade, addDays, tick });
