const path = require('path');
const { pathToFileURL } = require('url');
const {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  net,
  protocol,
  session,
  shell,
} = require('electron');

const { answerFromCardServer } = require('./cardServer.js');
const CARD_SERVERS = require('./cardServers.json');
const { openDocuments } = require('./documents.js');
const { findWebFile } = require('./webFiles.js');

const ORIGIN = 'app://digi-scanner';
const WEB_ROOT = path.join(__dirname, 'web');
// The websites that the app links to.
const LINKED_SITES = ['https://www.tcgplayer.com/', 'https://digimon.digilab.cards/'];
// The page can't load anything from the internet except the card list and the card images.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${CARD_SERVERS.join(' ')}`,
  `connect-src 'self' data: ${CARD_SERVERS.join(' ')}`,
].join('; ');
/** Room for every art of every card, see `plugins/withBigImageCache.js`. */
const MAX_CACHE_BYTES = 1024 * 1024 * 1024;
const ALLOWED_PERMISSIONS = ['clipboard-read', 'clipboard-sanitized-write'];

let window = null;

app.commandLine.appendSwitch('disk-cache-size', String(MAX_CACHE_BYTES));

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

function serveCards() {
  protocol.handle('https', (request) => answerFromCardServer(request, ORIGIN, net.fetch));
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
  // Links open in the browser, never in the app itself.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (LINKED_SITES.some((site) => url.startsWith(site))) void shell.openExternal(url);
    return { action: 'deny' };
  });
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
    serveCards();
    answerPage();
    openWindow();
  });
} else {
  app.quit();
}
