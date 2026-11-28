// 小鱼和乌鸦的桌面小窝：Electron 主进程
// 窗口结构参考了 cyber-nest（MIT，tweetyluckless）
const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const fs = require('fs');

// 窗口就是 4:3 的画面，拖边角能缩放；默认 288x216（原来 480x360 的五分之三）
const DEF_W = 288;
const MIN_W = 180, MAX_W = 960;
const hOf = (w) => Math.round(w * 3 / 4);

let win;
const prefsFile = () => path.join(app.getPath('userData'), 'window.json');
function loadPrefs() {
  try { return JSON.parse(fs.readFileSync(prefsFile(), 'utf8')); } catch { return {}; }
}
function savePrefs(patch) {
  try { fs.writeFileSync(prefsFile(), JSON.stringify({ ...loadPrefs(), ...patch })); } catch {}
}

// 默认的 floating 级别在 Windows 上设了不生效，换成 screen-saver 级别（cyber-nest 踩过的坑）
function setPinned(on) { win.setAlwaysOnTop(on, 'screen-saver'); }

function startPos(prefs, W, H) {
  const { workArea: a } = screen.getPrimaryDisplay();
  const fallback = { x: a.x + a.width - W - 24, y: a.y + a.height - H - 24 };
  if (prefs.x == null) return fallback;
  // 记住的位置跑到屏幕外了（换了显示器之类），就放回右下角
  const onScreen = screen.getAllDisplays().some(({ workArea: b }) =>
    prefs.x + 40 > b.x && prefs.x < b.x + b.width - 40 && prefs.y >= b.y && prefs.y < b.y + b.height - 20);
  return onScreen ? { x: prefs.x, y: prefs.y } : fallback;
}

function createWindow() {
  const prefs = loadPrefs();
  const W = Math.min(MAX_W, Math.max(MIN_W, prefs.w || DEF_W)), H = hOf(W);
  win = new BrowserWindow({
    ...startPos(prefs, W, H),
    width: W,
    height: H,
    useContentSize: true,
    minWidth: MIN_W,
    minHeight: hOf(MIN_W),
    maxWidth: MAX_W,
    maxHeight: hOf(MAX_W),
    frame: false,
    resizable: true,
    maximizable: false,
    fullscreenable: false,
    backgroundColor: '#2a1a10',
    title: '小窝',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
    },
  });
  win.setAspectRatio(4 / 3);
  setPinned(prefs.pinned ?? true);
  win.setMenu(null);
  win.loadFile('index.html');
  win.on('moved', () => {
    const [x, y] = win.getPosition();
    savePrefs({ x, y });
  });
  win.on('resized', () => {
    const [w] = win.getContentSize();
    savePrefs({ w });
  });
}

ipcMain.on('win:quit', () => app.quit());
ipcMain.handle('win:isPinned', () => win?.isAlwaysOnTop());
ipcMain.handle('win:togglePin', () => {
  const pinned = !win.isAlwaysOnTop();
  setPinned(pinned);
  savePrefs({ pinned });
  return pinned;
});

// 只开一个：再双击 start.bat 时把原来的窗口叫到前面
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win || win.isDestroyed()) return;
    win.show();
    win.focus();
  });
  app.whenReady().then(createWindow);
}
app.on('window-all-closed', () => app.quit());
