// 小鱼和乌鸦的桌面小窝：Electron 主进程
// 窗口结构参考了 cyber-nest（MIT，tweetyluckless）
const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const fs = require('fs');

const SCALE = 4;              // 120x90 的像素图放大 4 倍
const BAR = 10;               // 上沿拖动条高度
const W = 120 * SCALE;
const H = 90 * SCALE + BAR;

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

function startPos(prefs) {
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
  win = new BrowserWindow({
    ...startPos(prefs),
    width: W,
    height: H,
    useContentSize: true,
    frame: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    backgroundColor: '#2a1a10',
    title: '小窝',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
    },
  });
  setPinned(prefs.pinned ?? true);
  win.setMenu(null);
  win.loadFile('index.html');
  win.on('moved', () => {
    const [x, y] = win.getPosition();
    savePrefs({ x, y });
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
