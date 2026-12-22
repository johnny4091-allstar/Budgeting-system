// Files on disk. The vault is written to a new file and swapped in, so a crash or power cut can't leave half a file.
const fs = require('fs'), path = require('path');
module.exports = dir => {
  const vault = path.join(dir, 'ledger.lwren'), backups = path.join(dir, 'backups'), files = path.join(dir, 'files'), pad = n => String(n).padStart(2, '0');
  const day = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time = (d = new Date()) => `${day(d)}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  for (const d of [dir, backups, files]) fs.mkdirSync(d, { recursive: true });
  const read = f => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
  function write(f, data) { const t = `${f}.${process.pid}.new`, h = fs.openSync(t, 'w'); try { fs.writeFileSync(h, data); fs.fsyncSync(h); } finally { fs.closeSync(h); } for (let i = 0; ; i++) try { fs.renameSync(t, f); return; } catch (e) { if (i > 8) { fs.rmSync(t, { force: true }); throw e; } Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60); } } // virus scanners and cloud apps can hold a file for a moment
  const safe = id => { if (!/^[\w-]{1,60}$/.test(id)) throw new Error('Bad file name.'); return id; };
  function prune() { const l = fs.readdirSync(backups).filter(f => f.endsWith('.lwren')).sort().reverse(), daily = l.filter(f => f.length === 16), kept = l.filter(f => f.length !== 16); for (const f of [...daily.slice(30), ...kept.slice(10)]) fs.rmSync(path.join(backups, f), { force: true }); }
  return {
    read: () => read(vault),
    write(text) { const today = path.join(backups, day() + '.lwren'); if (fs.existsSync(vault) && !fs.existsSync(today)) { fs.copyFileSync(vault, today); prune(); } write(vault, text); },
    keep() { if (fs.existsSync(vault)) { fs.copyFileSync(vault, path.join(backups, time() + '.lwren')); prune(); } },
    backups: () => fs.readdirSync(backups).filter(f => f.endsWith('.lwren')).map(f => { const s = fs.statSync(path.join(backups, f)); return { id: f.slice(0, -6), at: s.mtimeMs, size: s.size }; }), backup: id => read(path.join(backups, safe(id) + '.lwren')),
    putFile: (id, t) => write(path.join(files, safe(id)), t), getFile: id => read(path.join(files, safe(id))), delFile: id => fs.rmSync(path.join(files, safe(id)), { force: true }),
    readAny: read, writeAny: write,
  };
};
