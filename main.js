// 主程序，负责开窗口，记住位置与侧边栏状态，置顶，开机自启，本地代理看护和自动更新。
const { app, BrowserWindow, ipcMain, screen, powerMonitor, clipboard, dialog } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');
const { createNetGuard } = require('./net');

const APP_ID = 'com.fishcrownest.app';
if (process.platform === 'win32') app.setAppUserModelId(APP_ID);

// 画面两百八十八乘二百一十六，加上外框八像素；展开左侧工具栏多四十二像素
const BASE_W = 288 + 8;
const BAR_W = 42;
const H = 216 + 8;

let win = null;
let sidebarOpen = false;
let netGuard = null;
const curW = () => (sidebarOpen ? BASE_W + BAR_W : BASE_W);

// 记住窗口上次放在哪、是否置顶和工具栏开合
const prefsFile = () => path.join(app.getPath('userData'), 'window.json');
function loadPrefs() {
  try { return JSON.parse(fs.readFileSync(prefsFile(), 'utf8')); } catch { return {}; }
}
function savePrefs(patch) {
  try { fs.writeFileSync(prefsFile(), JSON.stringify({ ...loadPrefs(), ...patch })); } catch {}
}

// 第一次打开放主屏幕右下角，跑出屏幕就挪回来
function corner(w = curW()) {
  const { workArea: a } = screen.getPrimaryDisplay();
  return { x: a.x + a.width - w - 24, y: a.y + a.height - H - 24 };
}
const onScreen = (x, y, w = curW()) => screen.getAllDisplays().some(({ workArea: b }) =>
  x + w > b.x + 40 && x < b.x + b.width - 40 && y >= b.y && y < b.y + b.height - 20);
const startPos = (prefs, w) => (prefs.x != null && onScreen(prefs.x, prefs.y, w) ? { x: prefs.x, y: prefs.y } : corner(w));

function keepOnScreen() {
  const w = curW();
  const [x, y] = win.getPosition();
  if (onScreen(x, y, w)) return;
  const c = corner(w);
  win.setBounds({ ...c, width: w, height: H });
  savePrefs(c);
}

// 展开左侧栏时往左扩，保证小屋贴在桌面原位不动
function setSidebarOpen(open) {
  const next = !!open;
  if (next === sidebarOpen) return sidebarOpen;
  sidebarOpen = next;
  savePrefs({ sidebarOpen });
  if (!win || win.isDestroyed()) return sidebarOpen;
  const [x, y] = win.getPosition();
  const disp = screen.getDisplayNearestPoint({ x, y });
  const a = disp.workArea;
  const nx = next ? Math.max(a.x, x - BAR_W) : Math.min(a.x + a.width - BASE_W, x + BAR_W);
  win.setBounds({ x: Math.round(nx), y, width: curW(), height: H });
  savePrefs({ x: Math.round(nx), y, sidebarOpen });
  return sidebarOpen;
}

// 置顶开关
let pinned = true;
function setPinned(on) {
  pinned = on;
  if (win && !win.isDestroyed()) win.setAlwaysOnTop(on, 'screen-saver');
}

// 把窗口露出来，重新排到最上层
function reveal(focus) {
  if (!win || win.isDestroyed()) return;
  keepOnScreen();
  if (win.isMinimized()) win.restore();
  if (focus) win.show(); else win.showInactive();
  if (pinned) {
    win.setAlwaysOnTop(false);
    setPinned(true);
  }
  win.moveTop();
}

function createWindow() {
  const prefs = loadPrefs();
  sidebarOpen = !!prefs.sidebarOpen;
  const w = curW();
  const iconFile = path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
  win = new BrowserWindow({
    ...startPos(prefs, w),
    width: w,
    height: H,
    useContentSize: true,
    frame: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    backgroundColor: '#2a1a10',
    title: '小窝',
    icon: iconFile,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
    },
  });
  if (process.platform === 'win32') {
    const relaunchCommand = app.isPackaged ? `"${process.execPath}"` : `"${process.execPath}" "${__dirname}"`;
    win.setAppDetails({
      appId: APP_ID,
      appIconPath: iconFile,
      appIconIndex: 0,
      relaunchCommand,
      relaunchDisplayName: '小窝',
    });
  }
  setPinned(prefs.pinned ?? true);
  win.setMenu(null);
  win.loadFile('index.html');
  setTimeout(() => reveal(false), 4000);
}
ipcMain.on('app:ready', () => reveal(true));

// 休眠醒来，解锁或者换显示器时重新露面
function watchScreen() {
  const later = () => setTimeout(() => reveal(false), 1000);
  powerMonitor.on('resume', later);
  powerMonitor.on('unlock-screen', later);
  screen.on('display-added', later);
  screen.on('display-removed', later);
  screen.on('display-metrics-changed', later);
}

// 按住四边或侧栏空白拖着窗口走
let grab = null;
ipcMain.on('win:grab', (_e, sx, sy) => {
  if (!win || win.isDestroyed()) return;
  const [x, y] = win.getPosition();
  grab = { sx, sy, x, y };
});
ipcMain.on('win:drag', (_e, sx, sy) => {
  if (!grab || !win || win.isDestroyed()) return;
  win.setBounds({
    x: Math.round(grab.x + sx - grab.sx),
    y: Math.round(grab.y + sy - grab.sy),
    width: curW(),
    height: H,
  });
});
ipcMain.on('win:release', () => {
  if (!grab) return;
  grab = null;
  if (!win || win.isDestroyed()) return;
  const [x, y] = win.getPosition();
  savePrefs({ x, y });
});

// 工具栏开合、右键菜单和剪贴板
ipcMain.handle('win:getSidebar', () => sidebarOpen);
ipcMain.handle('win:setSidebar', (_e, open) => setSidebarOpen(open));
ipcMain.handle('win:isPinned', () => pinned);
ipcMain.handle('win:togglePin', () => {
  setPinned(!pinned);
  savePrefs({ pinned });
  return pinned;
});
ipcMain.on('app:quit', () => app.quit());
ipcMain.handle('app:copy', (_e, text) => { clipboard.writeText(String(text)); return true; });

// 网络状态、拉起代理、防漏拦截和本地配置
ipcMain.handle('net:state', () => (netGuard ? netGuard.snapshot() : null));
ipcMain.handle('net:refresh', () => (netGuard ? netGuard.checkNow(true) : null));
ipcMain.handle('net:launch', () => (netGuard ? netGuard.launchProxy() : { ok: false, msg: '还没初始化' }));
ipcMain.handle('net:setBlock', (_e, on) => (netGuard ? netGuard.setManualBlock(!!on) : { ok: false, msg: '还没初始化' }));
ipcMain.handle('net:saveConfig', (_e, patch) => (netGuard ? netGuard.saveConfig(patch || {}) : null));
ipcMain.handle('net:installGuard', () => (netGuard ? netGuard.installGuardTask() : { ok: false, msg: '还没初始化' }));
ipcMain.handle('net:pickExe', async () => {
  if (!win || win.isDestroyed()) return '';
  const r = await dialog.showOpenDialog(win, {
    title: '选择代理程序',
    properties: ['openFile'],
    filters: [{ name: '程序', extensions: ['exe'] }],
  });
  return r.canceled || !r.filePaths.length ? '' : r.filePaths[0];
});

// 开机自启
const login = () => (app.isPackaged ? { path: process.execPath } : { path: process.execPath, args: [__dirname] });
function setAutoStart(on) {
  app.setLoginItemSettings({ ...login(), openAtLogin: on });
  savePrefs({ autoStart: on });
}
function syncAutoStart() {
  if (loadPrefs().autoStart ?? true) setAutoStart(true);
}
ipcMain.handle('app:isAutoStart', () => app.getLoginItemSettings(login()).openAtLogin);
ipcMain.handle('app:toggleAutoStart', () => {
  const on = !app.getLoginItemSettings(login()).openAtLogin;
  setAutoStart(on);
  return on;
});

// 去仓库检查和下载新版本
autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;

let updating = false;
function notifyUpdate(status) {
  if (win && !win.isDestroyed()) win.webContents.send('app:updateStatus', status);
}

function setupUpdater() {
  autoUpdater.on('error', () => {});
  autoUpdater.on('checking-for-update', () => notifyUpdate({ state: 'checking' }));
  autoUpdater.on('download-progress', (p) => notifyUpdate({ state: 'downloading', pct: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', () => {
    notifyUpdate({ state: 'installing' });
    setTimeout(() => autoUpdater.quitAndInstall(false, true), 600);
  });
}

ipcMain.handle('app:update', () => {
  if (!app.isPackaged) return Promise.resolve({ ok: false, msg: '要装好的版本才能自动更新' });
  if (updating) return Promise.resolve({ ok: false, msg: '正在查，等一下' });
  updating = true;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      updating = false;
      autoUpdater.removeListener('update-not-available', onLatest);
      autoUpdater.removeListener('update-downloaded', onDone);
      autoUpdater.removeListener('error', onErr);
      resolve(res);
    };
    const onLatest = () => finish({ ok: true, latest: true });
    const onDone = () => finish({ ok: true, latest: false });
    const onErr = (err) => {
      const raw = String((err && err.message) || err || '').trim();
      const netOrEn = !raw || /net::|ENOTFOUND|ETIMEDOUT|ECONNRESET|\b404\b|\b403\b/i.test(raw) || !/[\u4e00-\u9fff]/.test(raw);
      finish({ ok: false, msg: netOrEn ? '网不太好，等会再试' : raw });
    };
    autoUpdater.once('update-not-available', onLatest);
    autoUpdater.once('update-downloaded', onDone);
    autoUpdater.once('error', onErr);
    autoUpdater.checkForUpdates().catch(onErr);
  });
});

// 只开一个窗口，刚更完重开时多等几次让旧窗口退干净
const UPDATED = '--updated';
function start() {
  app.on('second-instance', () => { if (win) { reveal(true); win.focus(); } });
  app.on('before-quit', () => { if (netGuard) netGuard.dispose(); });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    setupUpdater();
    syncAutoStart();
    netGuard = createNetGuard(app, () => win);
    createWindow();
    watchScreen();
    netGuard.start().catch(() => {});
  });
}
function claim(triesLeft) {
  if (app.requestSingleInstanceLock()) return start();
  if (triesLeft <= 0) return app.quit();
  setTimeout(() => claim(triesLeft - 1), 500);
}
claim(process.argv.includes(UPDATED) ? 20 : 0);
