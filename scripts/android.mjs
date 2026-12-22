// Builds the Android app and the small file its updater reads. Needs Node 24+, Java 21 and the Android SDK (see docs/RELEASING.md).
//   npm run build:android             the copy people download from you, which updates itself
//   npm run build:android -- play     the copy for Google Play
import { execFileSync } from 'node:child_process'; import { createHash } from 'node:crypto'; import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const play = process.argv.includes('play'), { version } = JSON.parse(readFileSync('package.json')), [a, b, c] = version.split('.').map(Number), run = (f, args, o) => execFileSync(f, args, { stdio: 'inherit', ...o });
if (!existsSync('android/keystore.properties') && !process.env.ANDROID_KEYSTORE) { console.error('No signing key found. Run "npm run android-key" once first, and keep the key safe forever.'); process.exit(1); }
run(process.execPath, ['node_modules/@capacitor/cli/bin/capacitor', 'sync', 'android']);
run(process.platform === 'win32' ? 'gradlew.bat' : './gradlew', [play ? 'bundlePlayRelease' : 'assembleDirectRelease'], { cwd: 'android', shell: process.platform === 'win32' }); mkdirSync('dist', { recursive: true });
if (play) copyFileSync('android/app/build/outputs/bundle/playRelease/app-play-release.aab', `dist/Ledgerwren-${version}-play.aab`);
else {
  const name = `Ledgerwren-${version}.apk`, apk = readFileSync('android/app/build/outputs/apk/direct/release/app-direct-release.apk'), notes = existsSync('docs/WHATS-NEW.md') ? readFileSync('docs/WHATS-NEW.md', 'utf8').trim() : '';
  writeFileSync('dist/' + name, apk); writeFileSync('dist/android.json', JSON.stringify({ versionCode: a * 10000 + b * 100 + c, versionName: version, minSdk: 26, url: name, sha256: createHash('sha256').update(apk).digest('hex'), notes }, null, 2) + '\n'); console.log('Made dist/' + name + ' and dist/android.json');
}
