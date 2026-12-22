// One interface over the three places this app runs: Windows (Electron), Android (Capacitor) and a plain browser for development.
import { b64 } from './vault.js';
const cap = window.Capacitor, native = cap?.isNativePlatform?.();
const asB64 = d => typeof d === 'string' ? b64(new TextEncoder().encode(d)) : b64(d);

function windows() {
  const d = window.desktop, go = (n, ...a) => d.invoke(n, ...a).then(r => { if (r?.failed) throw new Error(r.failed); return r?.value; });
  return {
    kind: 'windows', version: () => go('version'), prefs: () => go('prefs:get'), setPrefs: p => go('prefs:set', p),
    read: () => go('vault:read'), write: t => go('vault:write', t), keep: () => go('vault:keep'), backups: () => go('vault:backups'), readBackup: id => go('vault:backup', id),
    putFile: (id, t) => go('file:put', id, t), getFile: id => go('file:get', id), delFile: id => go('file:del', id),
    secret: () => go('secret:get'), setSecret: v => go('secret:set', v), http: r => go('http', r), open: u => go('open', u),
    saveAs: (name, data) => go('saveAs', name, asB64(data)), print: () => go('print'), pdf: name => go('pdf', name), viewFile: (name, bytes) => go('viewFile', name, b64(bytes)),
    syncPick: create => go('sync:pick', create), syncRead: ref => go('sync:read', ref), syncWrite: (ref, t) => go('sync:write', ref, t),
    reminders: l => go('reminders', l), theme: dark => go('theme', dark), startup: on => go('startup', on),
    updates: { self: () => go('update:can'), check: () => go('update:check'), download: () => go('update:download'), install: () => go('update:install') }, on: (n, f) => d.on(n, f), quitReady: () => go('quitReady'),
  };
}
function android() {
  const P = cap.registerPlugin('Ledgerwren'), App = cap.registerPlugin('App'), Notes = cap.registerPlugin('LocalNotifications'), fs = {}, on = (n, f) => { (fs[n] ||= []).push(f); }, fire = (n, v) => (fs[n] || []).forEach(f => f(v));
  P.addListener('updateProgress', e => fire('update:progress', e.percent)); App.addListener('pause', () => fire('flush')); App.addListener('resume', () => fire('resume')); App.addListener('backButton', () => fire('back')); 
  const val = p => p.then(r => r.value ?? null);
  return {
    kind: 'android', version: () => val(P.version()), prefs: async () => JSON.parse(await val(P.readText({ name: 'prefs.json' })) || '{}'), setPrefs: p => P.writeText({ name: 'prefs.json', text: JSON.stringify(p) }),
    read: () => val(P.readText({ name: 'ledger.lwren' })), write: text => P.writeVault({ text }), keep: () => P.keepVault(), backups: async () => (await P.backups()).list, readBackup: id => val(P.readText({ name: 'backups/' + id })),
    putFile: (id, text) => P.writeText({ name: 'files/' + id, text }), getFile: id => val(P.readText({ name: 'files/' + id })), delFile: id => P.deleteFile({ name: 'files/' + id }),
    secret: () => val(P.getSecret()), setSecret: value => P.setSecret({ value: value || '' }), http: r => P.http(r), open: url => P.openUrl({ url }),
    saveAs: (name, data, mime) => P.saveAs({ name, mime, data: asB64(data) }).then(r => r.saved ? r.name : null), print: () => P.print({ name: 'Ledgerwren' }), viewFile: (name, bytes, mime) => P.viewFile({ name, mime, data: b64(bytes) }),
    syncPick: create => P.pickSync({ create }).then(r => r.ref ? r : null), syncRead: ref => val(P.readUri({ ref })), syncWrite: (ref, text) => P.writeUri({ ref, text }),
    fingerprint: () => val(P.canFingerprint()), askFingerprint: () => val(P.askFingerprint()), minimize: () => App.minimizeApp(), theme: dark => P.bars({ dark }),
    async reminders(list) {
      const old = await Notes.getPending(); if (old.notifications.length) await Notes.cancel({ notifications: old.notifications.map(n => ({ id: n.id })) }); if (!list.length) return;
      if ((await Notes.requestPermissions()).display !== 'granted') throw new Error('Allow notifications for Ledgerwren in Android settings to get reminders.');
      await Notes.schedule({ notifications: list.slice(0, 60).map((n, i) => ({ id: i + 1, title: n.title, body: n.body, schedule: { at: new Date(n.at), allowWhileIdle: true } })) });
    },
    updates: { self: () => val(P.canSelfUpdate()), check: () => P.checkUpdate().then(r => r.version ? r : null), download: () => P.downloadUpdate(), install: () => P.installUpdate() }, on,
  };
}
function web() { // development and tests; keeps everything in this browser
  const ls = localStorage, g = k => ls.getItem('lw:' + k), s = (k, v) => v == null ? ls.removeItem('lw:' + k) : ls.setItem('lw:' + k, v), test = window.__test || {};
  const save = (name, data, mime) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: mime })); a.download = name; a.click(); return name; };
  return {
    kind: test.kind || 'web', version: async () => null, prefs: async () => JSON.parse(g('prefs') || '{}'), setPrefs: async p => s('prefs', JSON.stringify(p)), read: async () => g('vault'),
    write: async t => { const old = g('vault'), day = new Date().toISOString().slice(0, 10); if (old && !g('b:' + day)) s('b:' + day, old); s('vault', t); }, keep: async () => { if (g('vault')) s('b:' + new Date().toISOString().slice(0, 19).replace('T', '-').replace(/:/g, ''), g('vault')); }, backups: async () => Object.keys(ls).filter(k => k.startsWith('lw:b:')).map(k => ({ id: k.slice(5), at: Date.parse(k.slice(5, 15)) })), readBackup: async id => g('b:' + id),
    putFile: async (id, t) => s('f:' + id, t), getFile: async id => g('f:' + id), delFile: async id => s('f:' + id, null), secret: async () => g('secret'), setSecret: async v => s('secret', v),
    http: test.http || (async r => { const x = await fetch(r.url, { method: r.method, headers: r.headers }); return { status: x.status, text: await x.text() }; }), open: async u => { window.open(u, '_blank', 'noopener'); },
    saveAs: async (n, d, m) => save(n, d, m), print: async () => window.print(), viewFile: async (n, b, m) => { window.open(URL.createObjectURL(new Blob([b], { type: m }))); },
    syncPick: async () => ({ ref: 'shared', name: 'Shared.lwren' }), syncRead: async () => (test.sync ? test.sync.text : g('sync')), syncWrite: async (_, t) => { if (test.sync) test.sync.text = t; else s('sync', t); },
    reminders: async l => { window.__reminders = l; }, theme: async () => {}, updates: test.updates || { self: async () => false, check: async () => null }, on: () => {},
  };
}
export const bridge = window.desktop ? windows() : native ? android() : web();
