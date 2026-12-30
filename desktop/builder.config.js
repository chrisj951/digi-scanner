const { expo } = require('../app.json');

/** How electron-builder makes the installer. Paths are relative to the root of the project. */
module.exports = {
  appId: expo.android.package,
  extraMetadata: { version: expo.version },
  directories: { app: 'desktop', output: 'dist/windows' },
  files: [
    'main.js',
    'preload.js',
    'cardServer.js',
    'documents.js',
    'webFiles.js',
    'cardServers.json',
    'web/**',
  ],
  // The export has everything in it. Otherwise, all packages of the phone app are added.
  beforeBuild: async () => false,
  electronLanguages: ['en-US'],
  win: { target: 'nsis', icon: 'assets/icon.png' },
  // Collections must survive removing or reinstalling the app.
  nsis: { deleteAppDataOnUninstall: false },
  publish: null,
};
