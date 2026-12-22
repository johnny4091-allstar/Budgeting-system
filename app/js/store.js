// The open file: changing it, undoing, saving, and keeping two devices in step.
import { bridge } from './bridge.js';
import { snapshot, commit, put, merge, same, upgrade } from './data.js';
import { touch, upcoming } from './engine.js';
import * as vault from './vault.js';
import { today, addDays } from './dates.js';
import { rights } from './license.js';

export const X = { S: null, key: null, snap: null, undo: [], redo: [], prefs: {}, lic: null, rights: { edit: true, business: true }, view: 'home', U: {}, sync: { state: 'off', msg: '' }, saveError: '' };
export const hooks = { render() {}, toast() {}, paywall() {}, status() {} };

export const savePrefs = () => bridge.setPrefs(X.prefs);
export const refreshRights = () => { X.prefs.firstRun ||= today(); X.rights = rights(X.lic, [X.prefs.firstRun, X.S?.sample ? null : X.S?.created].filter(Boolean).sort()[0]); };

/* ---------- changing things ---------- */
export function act(msg, fn, { more = '', free = false, quiet = false } = {}) {
  if (!X.rights.edit && !free && !X.S.sample) { hooks.paywall(); return false; }
  fn?.(X.S); touch(); const { after, changes } = commit(X.S, X.snap); X.snap = after;
  if (changes.length) { X.undo.push(changes); if (X.undo.length > 60) X.undo.shift(); X.redo = []; save(); }
  if (!quiet) hooks.render(); if (msg) hooks.toast(msg, changes.length > 0, more); return true;
}
export const revert = () => { put(X.S, commit(X.S, X.snap).changes, 'a'); touch(); hooks.render(); };
function step(from, to, side, done, none) {
  const c = from.pop(); if (!c) return hooks.toast(none); put(X.S, c, side); touch(); X.snap = commit(X.S, X.snap).after; to.push(c); save(); hooks.render(); hooks.toast(done);
}
export const undo = () => step(X.undo, X.redo, 'a', 'Undone', 'Nothing to undo');
export const redo = () => step(X.redo, X.undo, 'b', 'Done again', 'Nothing to redo');

/* ---------- saving ---------- */
let timer, chain = Promise.resolve(), dirty = false;
export function save() { dirty = true; clearTimeout(timer); timer = setTimeout(flush, 350); }
export function flush() {
  clearTimeout(timer); if (!dirty || !X.S || !X.key) return chain; dirty = false;
  return chain = chain.then(async () => {
    try { await bridge.write(await vault.seal(X.S, X.key)); if (X.saveError) { X.saveError = ''; hooks.status(); } remind(); syncSoon(); }
    catch (e) { dirty = true; X.saveError = `Your last change isn’t saved: ${e.message}`; hooks.status(); }
  });
}
export function use(S, key) { X.S = upgrade(S); X.key = key; touch(); X.snap = snapshot(X.S); X.undo = []; X.redo = []; refreshRights(); }
export async function setPassword(pass) { X.key = { raw: X.key.raw, head: await vault.headFor(X.key.raw, pass) }; dirty = true; await flush(); if (X.saveError) throw new Error(X.saveError); if (X.prefs.stay || !pass) await bridge.setSecret(pass ? X.key.raw : ''); }

/* ---------- two devices, one budget: both read and write one locked file in a cloud folder ---------- */
let syncTimer, busy = false;
export const syncSoon = () => { if (!X.prefs.sync) return; clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 2500); };
const say = (state, msg = '') => { X.sync = { ...X.sync, state, msg, at: state === 'ok' ? Date.now() : X.sync.at }; hooks.status(); };
export async function syncNow() {
  if (!X.prefs.sync || !X.S || !X.key || busy) return; busy = true; say('busy');
  try {
    const text = await bridge.syncRead(X.prefs.sync.ref); let out = X.S;
    if (text && text.trim()) {
      const f = vault.parse(text); let R; try { R = upgrade(await vault.open(f, X.key.raw)); } catch { throw new Error('The shared file belongs to a different budget.'); }
      if (R.id !== X.S.id) throw new Error('The shared file belongs to a different budget.'); if (f.key.mode === 'pass' && f.key.at > X.key.head.at) { X.key.head = f.key; dirty = true; }
      const M = merge(X.S, R); if (!same(M, X.S)) { X.S = { ...M, sample: X.S.sample }; touch(); X.snap = snapshot(X.S); X.undo = []; X.redo = []; dirty = true; hooks.render(); } else { X.S.stamps = M.stamps; X.S.gone = M.gone; } out = X.S;
      if (same(M, R) && f.key.at >= X.key.head.at) out = null;
    }
    if (out) await bridge.syncWrite(X.prefs.sync.ref, await vault.seal(out, X.key)); say('ok');
  } catch (e) { say('error', e.message); }
  busy = false; if (dirty) { clearTimeout(timer); timer = setTimeout(flush, 350); }
}

/* ---------- reminders ---------- */
let lastReminders = '';
export async function remind(force) {
  const before = X.prefs.remindDays ?? 1, money = c => new Intl.NumberFormat(undefined, { style: 'currency', currency: X.S.set.currency }).format(-c / 100);
  const list = X.prefs.remind ? upcoming(X.S, addDays(today(), 45)).filter(b => !b.late).map(b => ({ at: `${addDays(b.date, -before)}T09:00:00`, title: `${b.name} is due ${before === 0 ? 'today' : before === 1 ? 'tomorrow' : `in ${before} days`}`, body: `${money(b.amt)}${b.auto ? ', paid automatically' : ''}` })).filter(n => Date.parse(n.at) > Date.now()) : [];
  const k = JSON.stringify(list); if (k === lastReminders && !force) return; lastReminders = k; try { await bridge.reminders(list); } catch (e) { if (force) throw e; }
}
