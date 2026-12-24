import { app, BrowserWindow, dialog, ipcMain, Menu, net, session } from 'electron';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Actualizador } from './actualizar';

const demo = process.argv.includes('--demo');
// la interfaz solo puede preguntar a estas webs
const WEBS = new Set(['api.tvmaze.com', 'openlibrary.org', 'en.wikipedia.org']);
let ventana: BrowserWindow | null = null;

app.setAppUserModelId('app.atomiclog');
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { ventana?.restore(); ventana?.focus(); });

app.whenReady().then(() => {
  const archivo = join(app.getPath('userData'), 'datos.json');
  ipcMain.handle('leer', () => existsSync(archivo) ? readFileSync(archivo, 'utf8') : null);
  ipcMain.handle('guardar', (_, json: string) => {   // primero aparte: si se va la luz a medias, el bueno sigue entero
    writeFileSync(archivo + '.tmp', json);
    renameSync(archivo + '.tmp', archivo);
  });
  ipcMain.handle('apartar', () => renameSync(archivo, join(app.getPath('userData'), `datos-rotos-${Date.now()}.json`)));
  ipcMain.handle('pedir', async (_, url: string) => {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !WEBS.has(u.hostname)) throw Error('Web no permitida');
    const r = await net.fetch(url, { signal: AbortSignal.timeout(12000), credentials: 'omit' });
    if (!r.ok) throw Error('HTTP ' + r.status);
    return r.json();
  });
  ipcMain.handle('exportar', async (_, nombre: string, json: string) => {
    const r = await dialog.showSaveDialog(ventana!, { defaultPath: join(app.getPath('documents'), nombre), filters: [{ name: 'Copia de Atomic Log', extensions: ['json'] }] });
    if (r.canceled || !r.filePath) return false;
    writeFileSync(r.filePath, json);
    return true;
  });
  session.defaultSession.setPermissionRequestHandler((_, permiso, listo) => listo(permiso === 'clipboard-sanitized-write'));

  const actualizador = new Actualizador(() => ventana?.webContents.send('novedad', actualizador.novedad));
  ipcMain.handle('version', () => app.getVersion());
  ipcMain.handle('novedad', () => actualizador.novedad);
  ipcMain.handle('buscarVersion', () => actualizador.buscar().catch((e: Error) => e.message));
  ipcMain.handle('instalar', () => actualizador.ya());
  app.on('window-all-closed', () => { if (!actualizador.alCerrar()) app.quit(); });

  Menu.setApplicationMenu(null);
  ventana = new BrowserWindow({ width: 1280, height: 860, minWidth: 380, minHeight: 560, backgroundColor: '#000000', title: 'Atomic Log', icon: join(__dirname, 'ui/icono.png'),
    webPreferences: { preload: join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, additionalArguments: demo ? ['--demo'] : [] } });
  ventana.on('query-session-end', () => { actualizador.apagando = true; });
  ventana.on('session-end', () => { actualizador.apagando = true; });
  ventana.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  ventana.webContents.on('will-navigate', e => e.preventDefault());
  ventana.loadFile(join(__dirname, 'ui/index.html'));
  actualizador.empezar();
});
