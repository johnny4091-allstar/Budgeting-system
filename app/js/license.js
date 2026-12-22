// Licence keys are signed with a private key only the seller holds. The app carries the public half, so keys work offline.
import { today, addDays, daysBetween } from './dates.js';
import { unb64 } from './vault.js';
import { config } from './config.js';
export const TRIAL = 30;
const url64 = s => unb64(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
export async function readKey(text, pub = config.licencePublicKey) {
  const m = String(text || '').replace(/\s+/g, '').match(/^LW1-([\w-]+)\.([\w-]+)$/); if (!m) return { error: 'That doesn’t look like a licence key. Copy all of it, starting with LW1.' };
  try {
    const key = await crypto.subtle.importKey('jwk', pub, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    if (!await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, url64(m[2]), new TextEncoder().encode(m[1]))) return { error: 'This key isn’t valid. Check that you copied all of it.' };
    const k = JSON.parse(new TextDecoder().decode(url64(m[1]))); if (k.exp && k.exp < today()) return { error: `This key ended on ${k.exp}.`, expired: true };
    return { name: k.n, edition: k.ed, id: k.id, exp: k.exp || null };
  } catch { return { error: 'This key isn’t valid. Check that you copied all of it.' }; }
}
// what the app may do right now
export function rights(lic, firstRun) {
  if (lic && !lic.error) return { state: 'paid', edition: lic.edition, edit: true, business: lic.edition === 'complete', name: lic.name };
  const left = Math.max(0, daysBetween(today(), addDays(firstRun, TRIAL))); return { state: left ? 'trial' : 'ended', left, edit: left > 0, business: true };
}
