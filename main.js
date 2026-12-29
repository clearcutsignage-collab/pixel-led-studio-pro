const { app, BrowserWindow, protocol, net } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const root = path.join(__dirname, '..');
// A custom scheme lets the ES modules load as they do from a web server.
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

function createWindow() {
  const win = new BrowserWindow({
    width: 1400, height: 900, backgroundColor: '#1b1d22', autoHideMenuBar: true,
    webPreferences: { backgroundThrottling: false },
  });
  win.loadURL('app://studio/index.html');
}

app.whenReady().then(() => {
  protocol.handle('app', (request) => {
    const file = path.join(root, decodeURIComponent(new URL(request.url).pathname));
    if (path.relative(root, file).startsWith('..')) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  createWindow();
});
app.on('window-all-closed', () => app.quit());
