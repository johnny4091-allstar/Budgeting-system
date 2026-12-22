// Makes two installers that update from this computer instead of the internet, for test/windows.cjs.
import { execFileSync } from 'node:child_process'; import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('dist-test', { recursive: true });
for (const [version, dir] of [['1.0.0', 'a'], ['1.0.1', 'b']]) {
  writeFileSync(`dist-test/${dir}.cjs`, `const base = require('../electron-builder.cjs');\nmodule.exports = { ...base, compression: 'store', directories: { ...base.directories, output: 'dist-test/${dir}' }, extraMetadata: { version: '${version}' }, publish: [{ provider: 'generic', url: 'http://127.0.0.1:8765' }] };\n`);
  execFileSync(process.execPath, ['node_modules/electron-builder/cli.js', '--win', '--publish', 'never', '--config', `dist-test/${dir}.cjs`], { stdio: 'inherit' });
}
