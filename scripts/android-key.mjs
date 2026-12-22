// Makes the key that signs your Android app. Run it once. Every future version must be signed with the same key,
// or phones will refuse the update, so keep a copy of secrets/android-release.jks and its password somewhere safe.
import { execFileSync } from 'node:child_process'; import { randomBytes } from 'node:crypto'; import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
const file = 'secrets/android-release.jks'; if (existsSync(file)) { console.error(`${file} already exists, so nothing was changed.`); process.exit(1); }
mkdirSync('secrets', { recursive: true, mode: 0o700 }); const pass = randomBytes(24).toString('base64url');
execFileSync('keytool', ['-genkeypair', '-keystore', file, '-storetype', 'PKCS12', '-alias', 'ledgerwren', '-keyalg', 'RSA', '-keysize', '4096', '-validity', '36500', '-storepass:env', 'LW_PASS', '-dname', 'CN=Ledgerwren'], { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, LW_PASS: pass } });
writeFileSync('android/keystore.properties', `storeFile=../../${file}\nstorePassword=${pass}\nkeyAlias=ledgerwren\n`, { mode: 0o600 }); console.log(`Made ${file}. Its password is in android/keystore.properties. Neither is uploaded with your code.`);
