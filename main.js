// 小鱼和乌鸦的桌面小窝：Electron 主进程
// 窗口结构参考了 cyber-nest（MIT，tweetyluckless）
const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const fs = require('fs');

// 窗口 = 4:3 的画面 + 一圈边框（每边 3px 深色 + 1px 亮线）
// 默认画面 288 宽（原来 480 的五分之三）；只能拖四个角缩放，自己算比例
const EDGE = 4;
const DEF_W = 288 + EDGE * 2;
const MIN_W = 180, MAX_W = 960;
const hOf = (w) => Math.round((w - EDGE * 2) * 3 / 4) + EDGE * 2;
const clampW = (w) => Math.min(MAX_W, Math.max(MIN_W, Math.round(w)));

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
  const W = clampW(prefs.w || DEF_W), H = hOf(W);
  win = new BrowserWindow({
    ...startPos(prefs, W, H),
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

// 按住屋里拖窗口：记下起点，之后按鼠标挪了多少就挪多少
let start = null;
ipcMain.on('win:grab', (_e, sx, sy) => {
  const b = win.getBounds();
  start = { sx, sy, ...b };
});
ipcMain.on('win:drag', (_e, sx, sy) => {
  if (!start) return;
  win.setPosition(Math.round(start.x + sx - start.sx), Math.round(start.y + sy - start.sy));
});
// 拖角缩放：对角那个点不动，宽度跟着鼠标，高度按 4:3 算
ipcMain.on('win:resize', (_e, corner, sx, sy) => {
  if (!start) return;
  const dx = sx - start.sx, dy = sy - start.sy;
  const left = corner.includes('l'), top = corner.includes('t');
  const byX = start.width + (left ? -dx : dx);
  const byY = start.width + (top ? -dy : dy) * 4 / 3;
  const w = clampW(Math.max(byX, byY));
  const h = hOf(w);
  const x = left ? start.x + start.width - w : start.x;
  const y = top ? start.y + start.height - h : start.y;
  win.setBounds({ x, y, width: w, height: h });
});
ipcMain.on('win:release', () => {
  if (!start || !win) return;
  start = null;
  const b = win.getBounds();
  savePrefs({ x: b.x, y: b.y, w: b.width });
});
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
