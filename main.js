// 主程序，负责透明定尺寸窗口，记忆位置，置顶，开机自启，代理看护，机器人管理与更新。
const { app, BrowserWindow, ipcMain, screen, powerMonitor, clipboard, dialog } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');
const { createNetGuard } = require('./net');
const { createBotManager } = require('./bot');

const APP_ID = 'com.fishcrownest.app';
if (process.platform === 'win32') app.setAppUserModelId(APP_ID);

// 窗口宽三百二十七高二百二十四，左侧留给滑槽，右侧放小屋本体，收展不改尺寸。
const BAR_W = 31;
const CABIN_W = 288 + 8;
const W = CABIN_W + BAR_W;
const H = 216 + 8;

let win = null;
let sidebarOpen = false;
let ignoreMouse = false;
let netGuard = null;
let botManager = null;
let cursorTimer = null;
let cursorWasIn = false;
let lastCursorX = null;
let lastCursorY = null;

// 定时核对系统鼠标位置，确保窗口未聚焦或鼠标离开时屋里拿到最新坐标。
function startCursorWatch() {
  if (cursorTimer) return;
  cursorTimer = setInterval(() => {
    if (!win || win.isDestroyed() || !win.isVisible() || win.isMinimized()) return;
    const b = win.getContentBounds();
    const pt = screen.getCursorScreenPoint();
    const cx = pt.x - b.x;
    const cy = pt.y - b.y;
    const inside = cx >= BAR_W && cx <= b.width && cy >= 0 && cy <= b.height;
    if (!inside) {
      if (cursorWasIn) {
        cursorWasIn = false;
        lastCursorX = lastCursorY = null;
        win.webContents.send('win:cursor', { inside: false });
      }
      return;
    }
    if (!cursorWasIn || cx !== lastCursorX || cy !== lastCursorY) {
      cursorWasIn = true;
      lastCursorX = cx;
      lastCursorY = cy;
      win.webContents.send('win:cursor', { inside: true, x: cx, y: cy });
    }
  }, 60);
}

// 记住窗口上次放在哪，是否置顶和工具栏开合。
const prefsFile = () => path.join(app.getPath('userData'), 'window.json');
function loadPrefs() {
  try { return JSON.parse(fs.readFileSync(prefsFile(), 'utf8')); } catch { return {}; }
}
function savePrefs(patch) {
  try { fs.writeFileSync(prefsFile(), JSON.stringify({ ...loadPrefs(), ...patch })); } catch {}
}

// 第一次打开把小屋放主屏幕右下角，跑出屏幕就挪回来。
function corner() {
  const { workArea: a } = screen.getPrimaryDisplay();
  return { x: a.x + a.width - W - 24, y: a.y + a.height - H - 24 };
}
const onScreen = (x, y) => screen.getAllDisplays().some(({ workArea: b }) =>
  x + BAR_W + CABIN_W > b.x + 40 && x + BAR_W < b.x + b.width - 40 && y >= b.y && y < b.y + b.height - 20);

function startPos(prefs) {
  if (prefs.x == null || prefs.y == null) return corner();
  // 读到未带布局标记的窗口坐标时，按滑槽宽度偏移让小屋停在原位。
  const x = prefs.layoutVer === 2 ? prefs.x : (prefs.sidebarOpen ? prefs.x + (42 - BAR_W) : prefs.x - BAR_W);
  if (onScreen(x, prefs.y)) return { x: Math.round(x), y: Math.round(prefs.y) };
  return corner();
}

function keepOnScreen() {
  const [x, y] = win.getPosition();
  if (onScreen(x, y)) return;
  const c = corner();
  win.setBounds({ ...c, width: W, height: H });
  savePrefs({ ...c, layoutVer: 2 });
}

// 收起时让左侧透明空槽点击穿透，展开时整窗接收点击。
function setIgnoreMouse(on) {
  const next = !!on && !sidebarOpen;
  if (next === ignoreMouse) return;
  ignoreMouse = next;
  if (win && !win.isDestroyed()) {
    win.setIgnoreMouseEvents(next, next ? { forward: true } : undefined);
  }
}

function setSidebarOpen(open) {
  sidebarOpen = !!open;
  if (sidebarOpen) setIgnoreMouse(false);
  savePrefs({ sidebarOpen, layoutVer: 2 });
  return sidebarOpen;
}

// 置顶开关。
let pinned = true;
function setPinned(on) {
  pinned = on;
  if (win && !win.isDestroyed()) win.setAlwaysOnTop(on, 'screen-saver');
}

// 把窗口露出来，重新排到最上层。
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
  const pos = startPos(prefs);
  if (prefs.layoutVer !== 2) savePrefs({ ...pos, layoutVer: 2 });
  const iconFile = path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
  win = new BrowserWindow({
    ...pos,
    width: W,
    height: H,
    useContentSize: true,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    backgroundColor: '#00000000',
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

// 休眠醒来，解锁或者换显示器时重新露面。
function watchScreen() {
  const later = () => setTimeout(() => reveal(false), 1000);
  powerMonitor.on('resume', later);
  powerMonitor.on('unlock-screen', later);
  screen.on('display-added', later);
  screen.on('display-removed', later);
  screen.on('display-metrics-changed', later);
}

// 按住四边或侧栏空白拖着窗口走。
let grab = null;
ipcMain.on('win:grab', (_e, sx, sy) => {
  if (!win || win.isDestroyed()) return;
  setIgnoreMouse(false);
  const [x, y] = win.getPosition();
  grab = { sx, sy, x, y };
});
ipcMain.on('win:drag', (_e, sx, sy) => {
  if (!grab || !win || win.isDestroyed()) return;
  win.setBounds({
    x: Math.round(grab.x + sx - grab.sx),
    y: Math.round(grab.y + sy - grab.sy),
    width: W,
    height: H,
  });
});
ipcMain.on('win:release', () => {
  if (!grab) return;
  grab = null;
  if (!win || win.isDestroyed()) return;
  const [x, y] = win.getPosition();
  savePrefs({ x, y, layoutVer: 2 });
});

// 工具栏开合，穿透，版本，置顶和剪贴板接口。
ipcMain.handle('win:getSidebar', () => sidebarOpen);
ipcMain.handle('win:setSidebar', (_e, open) => setSidebarOpen(open));
ipcMain.on('win:ignoreMouse', (_e, on) => setIgnoreMouse(on));
ipcMain.handle('app:version', () => app.getVersion());
ipcMain.handle('win:isPinned', () => pinned);
ipcMain.handle('win:togglePin', () => {
  setPinned(!pinned);
  savePrefs({ pinned });
  return pinned;
});
ipcMain.on('app:quit', () => app.quit());
ipcMain.handle('app:copy', (_e, text) => { clipboard.writeText(String(text)); return true; });

// 网络状态，拉起代理，防漏拦截和本地配置接口。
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

// 本地 Discord 机器人状态，启停和频道权限接口。
ipcMain.handle('bot:state', () => (botManager ? botManager.snapshot() : null));
ipcMain.handle('bot:refresh', () => (botManager ? botManager.checkRunning() : null));
ipcMain.handle('bot:start', () => (botManager ? botManager.startBot() : { ok: false, msg: '还没初始化' }));
ipcMain.handle('bot:stop', () => (botManager ? botManager.stopBot() : { ok: false, msg: '还没初始化' }));
ipcMain.handle('bot:restart', () => (botManager ? botManager.restartBot() : { ok: false, msg: '还没初始化' }));
ipcMain.handle('bot:setChannel', (_e, id, name, mode) =>
  (botManager ? botManager.setChannelMode(id, name, mode) : { ok: false, msg: '还没初始化' }));
ipcMain.handle('bot:setDefault', (_e, mode) =>
  (botManager ? botManager.setDefaultMode(mode) : { ok: false, msg: '还没初始化' }));
ipcMain.handle('bot:setSchedule', (_e, patch) =>
  (botManager ? botManager.setScheduleSwitch(patch || {}) : { ok: false, msg: '还没初始化' }));
ipcMain.handle('bot:pickDir', async () => {
  if (!win || win.isDestroyed() || !botManager) return { ok: false, msg: '' };
  const r = await dialog.showOpenDialog(win, {
    title: '选择机器人目录',
    properties: ['openDirectory'],
  });
  if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true, state: botManager.snapshot() };
  return botManager.setBotDir(r.filePaths[0]);
});

// 开机自启。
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

// 去仓库检查和下载新版本，后台定时检查只提示来信，点现在更新才开始下载安装。
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;

const UPDATE_INIT_MS = 25 * 1000;
const UPDATE_POLL_MS = 4 * 60 * 60 * 1000;
let updating = false;
let silentChecking = false;
let silentCheckPromise = null;
let pendingUpdate = null;
let updateInitTimer = null;
let updatePollTimer = null;

function notifyUpdate(status) {
  if (win && !win.isDestroyed()) win.webContents.send('app:updateStatus', status);
}

function sendUpdateAvailable(info) {
  const version = String((info && info.version) || '').trim();
  if (!version) return;
  pendingUpdate = { version };
  if (win && !win.isDestroyed()) win.webContents.send('app:updateAvailable', pendingUpdate);
}

function silentCheckUpdate() {
  if (!app.isPackaged || updating || silentChecking || pendingUpdate) return;
  silentChecking = true;
  silentCheckPromise = autoUpdater.checkForUpdates().catch(() => {}).finally(() => {
    silentChecking = false;
    silentCheckPromise = null;
  });
}

function startUpdateWatch() {
  if (!app.isPackaged) return;
  updateInitTimer = setTimeout(() => {
    updateInitTimer = null;
    silentCheckUpdate();
  }, UPDATE_INIT_MS);
  updatePollTimer = setInterval(silentCheckUpdate, UPDATE_POLL_MS);
}

function setupUpdater() {
  autoUpdater.on('error', () => {});
  autoUpdater.on('checking-for-update', () => {
    if (!silentChecking) notifyUpdate({ state: 'checking' });
  });
  autoUpdater.on('update-available', (info) => {
    if (!updating) sendUpdateAvailable(info);
  });
  autoUpdater.on('download-progress', (p) => notifyUpdate({ state: 'downloading', pct: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', () => {
    notifyUpdate({ state: 'installing' });
    setTimeout(() => autoUpdater.quitAndInstall(false, true), 600);
  });
}

ipcMain.handle('app:pendingUpdate', () => pendingUpdate);

ipcMain.handle('app:update', () => {
  if (!app.isPackaged) return Promise.resolve({ ok: false, msg: '要装好的版本才能自动更新' });
  if (updating) return Promise.resolve({ ok: false, msg: '正在查，等一下' });
  updating = true;
  silentChecking = false;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      updating = false;
      autoUpdater.removeListener('update-available', onAvail);
      autoUpdater.removeListener('update-not-available', onLatest);
      autoUpdater.removeListener('update-downloaded', onDone);
      autoUpdater.removeListener('error', onErr);
      resolve(res);
    };
    const onAvail = () => {
      autoUpdater.downloadUpdate().catch(onErr);
    };
    const onLatest = () => {
      pendingUpdate = null;
      finish({ ok: true, latest: true });
    };
    const onDone = () => finish({ ok: true, latest: false });
    const onErr = (err) => {
      const raw = String((err && err.message) || err || '').trim();
      const netOrEn = !raw || /net::|ENOTFOUND|ETIMEDOUT|ECONNRESET|\b404\b|\b403\b/i.test(raw) || !/[\u4e00-\u9fff]/.test(raw);
      finish({ ok: false, msg: netOrEn ? '网不太好，等会再试' : raw });
    };
    autoUpdater.once('update-available', onAvail);
    autoUpdater.once('update-not-available', onLatest);
    autoUpdater.once('update-downloaded', onDone);
    autoUpdater.once('error', onErr);
    const waitPrev = silentCheckPromise ? silentCheckPromise.catch(() => {}) : Promise.resolve();
    waitPrev.then(() => autoUpdater.checkForUpdates()).catch(onErr);
  });
});

// 只开一个窗口，更完重开时多等几次让旧窗口退干净。
const UPDATED = '--updated';
function start() {
  app.on('second-instance', () => { if (win) { reveal(true); win.focus(); } });
  app.on('before-quit', () => {
    if (cursorTimer) { clearInterval(cursorTimer); cursorTimer = null; }
    if (updateInitTimer) { clearTimeout(updateInitTimer); updateInitTimer = null; }
    if (updatePollTimer) { clearInterval(updatePollTimer); updatePollTimer = null; }
    if (netGuard) netGuard.dispose();
    if (botManager) botManager.dispose();
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    setupUpdater();
    syncAutoStart();
    netGuard = createNetGuard(app, () => win);
    botManager = createBotManager(app, () => win);
    createWindow();
    startCursorWatch();
    startUpdateWatch();
    watchScreen();
    netGuard.start().catch(() => {});
    botManager.start();
  });
}
function claim(triesLeft) {
  if (app.requestSingleInstanceLock()) return start();
  if (triesLeft <= 0) return app.quit();
  setTimeout(() => claim(triesLeft - 1), 500);
}
claim(process.argv.includes(UPDATED) ? 20 : 0);
