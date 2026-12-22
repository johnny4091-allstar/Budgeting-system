const { app, BrowserWindow, Menu, Notification, Tray, dialog, ipcMain, nativeImage, net, protocol, safeStorage, screen, session, shell } = require('electron');
const { autoUpdater } = require('electron-updater'), fs = require('fs'), path = require('path');
const HOME = 'app://ledgerwren/index.html', ROOT = path.join(__dirname, '../app'), TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', woff2: 'font/woff2', json: 'application/json' };
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true } }]);
app.setName('Ledgerwren'); app.setAppUserModelId('com.ledgerwren.app');
if (!app.requestSingleInstanceLock()) app.quit(); else {
  let win, tray, quitting = false, store, prefs = {}, dirs, reminders = [];
  const icon = nativeImage.createFromPath(path.join(__dirname, 'icon.png')), hidden = process.argv.includes('--hidden');
  const hide = v => safeStorage.isEncryptionAvailable() ? 'x:' + safeStorage.encryptString(v).toString('base64') : 'p:' + v, show = v => !v ? null : v.startsWith('x:') ? safeStorage.decryptString(Buffer.from(v.slice(2), 'base64')) : v.slice(2);
  const load = (n, none) => { try { return JSON.parse(show(store.readAny(dirs[n]))) ?? none; } catch { return none; } }, keep = (n, v) => store.writeAny(dirs[n], hide(JSON.stringify(v)));
  const send = (n, v) => { if (win && !win.isDestroyed()) win.webContents.send(n, v); };

  /* ---------- the window ---------- */
  const bars = dark => ({ color: dark ? '#232c9c' : '#3443e0', symbolColor: '#ffffff', height: 44 });
  function create() {
    let b = {}; try { b = JSON.parse(fs.readFileSync(dirs.window, 'utf8')); } catch { } const seen = b.x !== undefined && screen.getAllDisplays().some(d => b.x < d.workArea.x + d.workArea.width - 80 && b.x + b.width > d.workArea.x + 80 && b.y >= d.workArea.y - 10 && b.y < d.workArea.y + d.workArea.height - 80);
    win = new BrowserWindow({ width: b.width || 1280, height: b.height || 860, ...(seen ? { x: b.x, y: b.y } : {}), minWidth: 380, minHeight: 520, show: false, icon, backgroundColor: '#f5f4f2', title: 'Ledgerwren', titleBarStyle: 'hidden', titleBarOverlay: bars(prefs.theme === 'dark'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false } });
    if (b.max) win.maximize(); win.once('ready-to-show', () => { if (!hidden || tray?.opened) win.show(); }); win.loadURL(HOME);
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', (e, u) => { if (!u.startsWith('app://ledgerwren/')) e.preventDefault(); });
    win.webContents.on('context-menu', (_, p) => { if (p.isEditable || p.selectionText) Menu.buildFromTemplate([...(p.isEditable ? [{ role: 'cut' }] : []), { role: 'copy' }, ...(p.isEditable ? [{ role: 'paste' }, { role: 'selectAll' }] : [])]).popup(); });
    win.webContents.on('render-process-gone', (_, d) => { if (d.reason !== 'clean-exit' && !quitting) win.reload(); });
    win.on('close', e => {
      try { fs.writeFileSync(dirs.window, JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() })); } catch { } if (quitting) return; e.preventDefault();
      if (prefs.startup && prefs.remind) { send('flush'); win.hide(); return; } leave();
    });
  }
  const front = () => { if (!win || win.isDestroyed()) create(); if (tray) tray.opened = true; if (win.isMinimized()) win.restore(); win.show(); win.focus(); };
  let leaving; const leave = () => { if (leaving) return; send('quit'); leaving = setTimeout(done, 4000); }, done = () => { clearTimeout(leaving); quitting = true; app.quit(); };
  function trayOn(on) { if (on && !tray) { tray = new Tray(icon.resize({ width: 16, height: 16 })); tray.setToolTip('Ledgerwren'); tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Open Ledgerwren', click: front }, { label: 'Quit', click: leave }])); tray.on('click', front); } else if (!on && tray) { tray.destroy(); tray = null; } }

  /* ---------- reminders ---------- */
  function remindNow() { const now = Date.now(), due = reminders.filter(r => Date.parse(r.at) <= now); if (!due.length) return; reminders = reminders.filter(r => Date.parse(r.at) > now); keep('reminders', reminders); for (const r of due.filter(r => now - Date.parse(r.at) < 36 * 36e5).slice(0, 5)) { const n = new Notification({ title: r.title, body: r.body, icon }); n.on('click', front); n.show(); } }

  /* ---------- what the page may ask for ---------- */
  const picked = new Set(), synced = ref => { if (typeof ref !== 'string' || !(picked.has(ref) || prefs.sync?.ref === ref)) throw new Error('Choose the shared file again.'); return ref; }, VIEW = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }, b64 = s => Buffer.from(s, 'base64'), clean = n => String(n).replace(/[<>:"/\\|?*\x00-\x1f]/g, '').slice(0, 120) || 'Ledgerwren';
  const saveAs = async (name, data) => { const n = clean(name), ext = path.extname(n).slice(1), r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), n), filters: ext ? [{ name: { csv: 'Spreadsheet', pdf: 'PDF', lwren: 'Ledgerwren file' }[ext] || ext, extensions: [ext] }] : [] }); if (r.canceled) return null; fs.writeFileSync(r.filePath, data); return path.basename(r.filePath); };
  const API = {
    version: () => app.getVersion(), 'prefs:get': () => prefs, 'prefs:set': p => { prefs = p; keep('prefs', p); trayOn(!!(p.startup && p.remind)); },
    'vault:read': () => store.read(), 'vault:write': t => store.write(t), 'vault:keep': () => store.keep(), 'vault:backups': () => store.backups(), 'vault:backup': id => store.backup(id), 'file:put': (id, t) => store.putFile(id, t), 'file:get': id => store.getFile(id), 'file:del': id => store.delFile(id),
    'secret:get': () => show(store.readAny(dirs.secret)), 'secret:set': v => { if (!v) return fs.rmSync(dirs.secret, { force: true }); if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows couldn’t protect the key on this computer.'); store.writeAny(dirs.secret, hide(v)); },
    async http({ method, url, headers = {} }) {
      const u = new URL(url); if (u.protocol !== 'https:') throw new Error('Only secure connections are allowed.'); const h = Object.fromEntries(Object.entries(headers).filter(([k]) => k.toLowerCase() !== 'content-length'));
      let r; try { r = await net.fetch(u.href, { method: method === 'POST' ? 'POST' : 'GET', headers: h, credentials: 'omit', signal: AbortSignal.timeout(90000), bypassCustomProtocolHandlers: true }); } catch { throw new Error('Couldn’t connect. Check your internet connection.'); } const text = await r.text(); if (text.length > 4e7) throw new Error('The answer was too large.'); return { status: r.status, text };
    },
    open: u => { if (/^https:\/\//.test(u)) return shell.openExternal(u); }, saveAs: (n, d) => saveAs(n, b64(d)), print: () => new Promise(r => win.webContents.print({ printBackground: true }, () => r())),
    pdf: async name => { const us = /-(US|CA|MX|PH|CL|CO|VE)$/i.test(app.getLocale()); return saveAs(name, await win.webContents.printToPDF({ printBackground: true, pageSize: us ? 'Letter' : 'A4', margins: { top: .6, bottom: .6, left: .6, right: .6 } })); },
    viewFile: async (n, d) => { const ext = Object.values(VIEW).includes(path.extname(n).slice(1).toLowerCase()) ? '' : null; if (ext === null) throw new Error('This kind of file can’t be opened here.'); fs.mkdirSync(dirs.view, { recursive: true }); const f = path.join(dirs.view, clean(n)); fs.writeFileSync(f, b64(d)); const e = await shell.openPath(f); if (e) throw new Error(e); },
    'sync:pick': async create => { const f = [{ name: 'Ledgerwren file', extensions: ['lwren'] }], r = create ? await dialog.showSaveDialog(win, { title: 'Choose a folder that OneDrive, Google Drive or Dropbox keeps in step', defaultPath: 'Ledgerwren shared.lwren', filters: f }) : await dialog.showOpenDialog(win, { filters: f, properties: ['openFile'] }), p = create ? r.filePath : r.filePaths?.[0]; if (r.canceled || !p) return null; picked.add(p); return { ref: p, name: path.basename(p) }; },
    'sync:read': ref => store.readAny(synced(ref)), 'sync:write': (ref, t) => { const p = synced(ref); if (!fs.existsSync(path.dirname(p))) throw new Error('The shared folder isn’t there. Check that your cloud app is running.'); store.writeAny(p, t); },
    reminders: l => { reminders = Array.isArray(l) ? l.slice(0, 200) : []; keep('reminders', reminders); remindNow(); }, startup: on => { app.setLoginItemSettings({ openAtLogin: !!on, args: ['--hidden'] }); }, theme: dark => { try { win.setTitleBarOverlay(bars(dark)); } catch { } },
    'update:can': () => app.isPackaged, 'update:check': async () => { let r; try { r = await autoUpdater.checkForUpdates(); } catch (e) { throw new Error(/404|No published|latest\.yml/i.test(e.message) ? 'No updates have been published yet.' : 'Couldn’t check for updates. Try again later.'); } return r?.isUpdateAvailable ? { version: r.updateInfo.version, notes: notes(r.updateInfo.releaseNotes) } : null; },
    'update:download': async () => { try { await autoUpdater.downloadUpdate(); } catch { throw new Error('The update didn’t download. Try again later.'); } }, 'update:install': () => { quitting = true; autoUpdater.quitAndInstall(true, true); }, quitReady: () => { if (leaving) done(); },
  };
  const notes = n => (Array.isArray(n) ? n.map(x => x.note).join('\n') : n || '').replace(/<\/(p|li|h\d)>/g, '\n').replace(/<li>/g, '• ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, '’').replace(/&quot;/g, '"').trim().slice(0, 1500);
  ipcMain.handle('call', async (e, name, ...args) => { if (e.sender !== win?.webContents || !e.senderFrame?.url.startsWith('app://ledgerwren/') || !Object.hasOwn(API, name)) return { failed: 'Not allowed.' }; try { return { value: await API[name](...args) }; } catch (x) { return { failed: x.message || 'Something went wrong.' }; } });

  /* ---------- starting ---------- */
  autoUpdater.autoDownload = false; autoUpdater.autoInstallOnAppQuit = true; autoUpdater.logger = null; autoUpdater.on('error', () => { }); autoUpdater.on('download-progress', p => send('update:progress', p.percent));
  app.on('second-instance', front); app.on('window-all-closed', () => app.quit()); app.on('before-quit', e => { if (!quitting && win && !win.isDestroyed()) { e.preventDefault(); leave(); } }); app.on('will-quit', () => { try { fs.rmSync(dirs.view, { recursive: true, force: true }); } catch { } });
  app.whenReady().then(() => {
    const d = app.getPath('userData'); dirs = Object.fromEntries([['prefs', 'prefs.dat'], ['secret', 'key.dat'], ['reminders', 'reminders.dat'], ['window', 'window.json'], ['view', 'viewing']].map(([k, f]) => [k, path.join(d, f)])); store = require('./store.js')(d); prefs = load('prefs', {}); reminders = load('reminders', []);
    protocol.handle('app', q => { const u = new URL(q.url), f = path.normalize(path.join(ROOT, decodeURIComponent(u.pathname))); if (u.host !== 'ledgerwren' || !f.startsWith(ROOT + path.sep) || !fs.existsSync(f)) return new Response('', { status: 404 }); return new Response(fs.readFileSync(f), { headers: { 'content-type': TYPES[path.extname(f).slice(1)] || 'application/octet-stream', 'x-content-type-options': 'nosniff' } }); });
    session.defaultSession.setPermissionRequestHandler((_, p, cb) => cb(p === 'clipboard-sanitized-write')); session.defaultSession.setPermissionCheckHandler((_, p) => p === 'clipboard-sanitized-write'); Menu.setApplicationMenu(null);
    trayOn(!!(prefs.startup && prefs.remind)); create(); setInterval(remindNow, 6e4); setTimeout(remindNow, 5000);
  });
}
