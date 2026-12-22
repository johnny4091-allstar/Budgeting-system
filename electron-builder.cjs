// How the Windows installer is made. The update address comes from app/js/config.js, so it only lives in one place.
const [owner, repo] = require('fs').readFileSync(__dirname + '/app/js/config.js', 'utf8').match(/updateRepo: '([^']+)'/)[1].split('/');
module.exports = {
  appId: 'com.ledgerwren.app', productName: 'Ledgerwren', copyright: 'Ledgerwren', directories: { app: '.', output: 'dist', buildResources: 'build' },
  files: ['app/**/*', 'desktop/**/*', 'package.json', '!**/*.map'], asar: true, electronLanguages: ['en-US', 'en-GB'],
  electronFuses: { runAsNode: false, enableNodeOptionsEnvironmentVariable: false, enableNodeCliInspectArguments: false, onlyLoadAppFromAsar: true, enableEmbeddedAsarIntegrityValidation: true },
  win: { target: [{ target: 'nsis', arch: ['x64'] }], icon: 'build/icon.ico', artifactName: 'Ledgerwren-Setup-${version}.${ext}' },
  nsis: { oneClick: true, perMachine: false, deleteAppDataOnUninstall: false, createDesktopShortcut: true, runAfterFinish: true },
  publish: [{ provider: 'github', owner, repo, releaseType: 'release' }],
};
