// Licence keys for buyers.
//   node scripts/license.mjs init                                     make the signing key (once; keep it safe and private)
//   node scripts/license.mjs make "Ann Lee" complete [2027-12-31]     make a key: complete or personal, with an optional end date
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { randomUUID, webcrypto } from 'node:crypto';
const { subtle } = webcrypto, dir = new URL('../secrets/', import.meta.url), file = new URL('licence-private.json', dir), cfg = new URL('../app/js/config.js', import.meta.url);
const alg = { name: 'ECDSA', namedCurve: 'P-256' }, u = b => Buffer.from(b).toString('base64url'), [, , cmd, name, edition = 'complete', exp] = process.argv;
if (cmd === 'init') {
  if (existsSync(file)) { console.error('secrets/licence-private.json already exists. Making a new one would break every key you have sold.'); process.exit(1); }
  const k = await subtle.generateKey(alg, true, ['sign', 'verify']), pub = await subtle.exportKey('jwk', k.publicKey); mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify(await subtle.exportKey('jwk', k.privateKey)), { mode: 0o600 });
  writeFileSync(cfg, readFileSync(cfg, 'utf8').replace(/licencePublicKey: \{.*\}/, `licencePublicKey: { kty: 'EC', crv: 'P-256', x: '${pub.x}', y: '${pub.y}' }`)); console.log('Made secrets/licence-private.json and put the public half in app/js/config.js.');
} else if (cmd === 'make' && name && ['complete', 'personal'].includes(edition) && (!exp || /^\d{4}-\d\d-\d\d$/.test(exp))) {
  const jwk = JSON.parse(process.env.LICENCE_PRIVATE_KEY || readFileSync(file, 'utf8')), key = await subtle.importKey('jwk', jwk, alg, false, ['sign']);
  const body = u(JSON.stringify({ n: name, ed: edition, id: randomUUID().slice(0, 8), at: new Date().toISOString().slice(0, 10), ...(exp && { exp }) })); console.log(`LW1-${body}.${u(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(body)))}`);
} else { console.error('Use: node scripts/license.mjs init | make "Buyer name" complete|personal [YYYY-MM-DD]'); process.exit(1); }
