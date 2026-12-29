const path = require('path');
const { pathToFileURL } = require('url');
const { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, session } = require('electron');

const { openDocuments } = require('./documents.js');
const { findWebFile } = require('./webFiles.js');

const ORIGIN = 'app://digi-scanner';
const WEB_ROOT = path.join(__dirname, 'web');
/** The card list and the card images. The page can't load anything else from the internet. */
const CARD_SERVERS = ['https://digimoncard.io', 'https://world.digimoncard.com'];
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${CARD_SERVERS.join(' ')}`,
  `connect-src 'self' data: ${CARD_SERVERS.join(' ')}`,
].join('; ');
const ALLOWED_PERMISSIONS = ['clipboard-read', 'clipboard-sanitized-write'];

let window = null;

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

function serveWebFiles() {
  protocol.handle('app', async ({ url }) => {
    const file = await net.fetch(pathToFileURL(findWebFile(WEB_ROOT, url)).href);
    const headers = new Headers(file.headers);
    headers.set('Content-Security-Policy', CONTENT_SECURITY_POLICY);
    return new Response(file.body, { status: file.status, headers });
  });
}

/** Phones may read any server, but pages only those that allow it, which some of these do not. */
function allowCardServers() {
  const urls = CARD_SERVERS.map((server) => `${server}/*`);
  session.defaultSession.webRequest.onHeadersReceived({ urls }, ({ responseHeaders }, respond) => {
    const others = Object.entries(responseHeaders).filter(
      ([name]) => name.toLowerCase() !== 'access-control-allow-origin',
    );
    respond({
      responseHeaders: { ...Object.fromEntries(others), 'Access-Control-Allow-Origin': [ORIGIN] },
    });
  });
}

function answerPage() {
  const documents = openDocuments(path.join(app.getPath('userData'), 'documents'));
  ipcMain.on('documents', (event, action, ...args) => {
    // Without an answer, the page would wait forever.
    try {
      event.returnValue = { value: documents[action](...args) };
    } catch (error) {
      event.returnValue = { error: String(error) };
    }
  });
  ipcMain.handle('ask', async (_event, { title, message, buttons, cancelId }) => {
    const { response } = await dialog.showMessageBox(window, {
      type: 'question',
      title: app.name,
      message: title,
      detail: message,
      buttons,
      cancelId,
      defaultId: cancelId,
      noLink: true,
    });
    return response;
  });
  // Otherwise, the title is the address of the image.
  session.defaultSession.on('will-download', (_event, image) =>
    image.setSaveDialogOptions({ title: 'Save image', defaultPath: image.getFilename() }),
  );
  session.defaultSession.setPermissionRequestHandler((_contents, permission, respond) =>
    respond(ALLOWED_PERMISSIONS.includes(permission)),
  );
}

function openWindow() {
  window = new BrowserWindow({
    width: 520,
    height: 900,
    minWidth: 360,
    minHeight: 480,
    backgroundColor: '#10141c',
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => {
    if (!event.url.startsWith(`${ORIGIN}/`)) event.preventDefault();
  });
  void window.loadURL(`${ORIGIN}/`);
}

// Two running copies would overwrite each other's collections.
if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(() => {
    if (app.isPackaged) Menu.setApplicationMenu(null);
    serveWebFiles();
    allowCardServers();
    answerPage();
    openWindow();
  });
} else {
  app.quit();
}
