// Locking the data file. AES-256-GCM with a random key; the key itself is wrapped by the password (PBKDF2, 600,000 rounds).
// Without a password the key sits in the file, which keeps one format but means anyone with the file can open it. The app says so.
const enc = new TextEncoder(), dec = new TextDecoder(), ITER = 600000;
export const b64 = u => { u = new Uint8Array(u); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
export const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rand = n => crypto.getRandomValues(new Uint8Array(n));
const aes = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
const pipe = async (data, t) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(t)).arrayBuffer());
const fromPass = async (pass, salt, iter) => aes(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, await crypto.subtle.importKey('raw', enc.encode(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']), 256));
const lock = async (key, bytes) => { const iv = rand(12); return { iv: b64(iv), data: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes)) }; };
const unlock = (key, box) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.data));

export async function newKey(pass) { const raw = b64(rand(32)); return { raw, head: await headFor(raw, pass) }; }
export async function headFor(raw, pass) { // the part of the file that says how to get the key
  if (!pass) return { mode: 'open', raw, at: Date.now() };
  const salt = rand(16), box = await lock(await fromPass(pass, salt, ITER), unb64(raw)); return { mode: 'pass', salt: b64(salt), iter: ITER, ...box, at: Date.now() };
}
export function parse(text) { let f; try { f = JSON.parse(text); } catch { throw new Error('This isn’t a Ledgerwren file, or it’s damaged.'); } if (f?.app !== 'ledgerwren' || !f.key) throw new Error('This isn’t a Ledgerwren file.'); if (f.v > 1) throw new Error('This file was saved by a newer version of Ledgerwren. Update the app, then open it again.'); return f; }
export async function keyFrom(f, pass) {
  if (f.key.mode === 'open') return f.key.raw;
  try { return b64(await unlock(await fromPass(pass, unb64(f.key.salt), f.key.iter), f.key)); } catch { throw new Error('That password isn’t right.'); }
}
export async function seal(obj, key) { const box = await lock(await aes(unb64(key.raw)), await pipe(enc.encode(JSON.stringify(obj)), new CompressionStream('gzip'))); return JSON.stringify({ app: 'ledgerwren', v: 1, at: Date.now(), key: key.head, ...box }); }
export async function open(f, raw) { let bytes; try { bytes = await unlock(await aes(unb64(raw)), f); } catch { throw new Error('This file is locked with a different key, or it’s damaged.'); } return JSON.parse(dec.decode(await pipe(bytes, new DecompressionStream('gzip')))); }
export const sealBytes = async (bytes, raw) => JSON.stringify(await lock(await aes(unb64(raw)), bytes));
export const openBytes = async (text, raw) => new Uint8Array(await unlock(await aes(unb64(raw)), JSON.parse(text)));
