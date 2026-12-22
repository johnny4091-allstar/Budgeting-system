// Makes two installers that update from this computer instead of the internet, for test/windows.cjs.
import { createRequire } from 'node:module'; import { build, Platform } from 'electron-builder';
const base = createRequire(import.meta.url)('../electron-builder.cjs');
for (const [version, output] of [['1.0.0', 'dist-test/a'], ['1.0.1', 'dist-test/b']]) await build({ targets: Platform.WINDOWS.createTarget(), publish: 'never', config: { ...base, compression: 'store', directories: { ...base.directories, output }, extraMetadata: { version }, publish: [{ provider: 'generic', url: 'http://127.0.0.1:8765' }] } });
