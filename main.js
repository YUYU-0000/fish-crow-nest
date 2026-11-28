// 小鱼和乌鸦的桌面小窝：Electron 主进程
// 窗口结构参考了 cyber-nest（MIT，tweetyluckless）
const { app, BrowserWindow, ipcMain, screen, net } = require('electron');
const { execFile } = require('child_process');
const os = require('os');
const path = require('path');
const fs = require('fs');

// 窗口 = 4:3 的画面 + 一圈边框（每边 3px 深色 + 1px 亮线），先固定大小
// 画面 288x216（原来 480x360 的五分之三）；缩放以后再做
const EDGE = 4;
const W = 288 + EDGE * 2;
const H = 216 + EDGE * 2;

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

// 按住屋里拖窗口：记下起点，之后按鼠标挪了多少就挪多少
// 每次都连宽高一起设死；只设位置的话，Windows 缩放不是 100% 时窗口会越拖越大
let start = null;
ipcMain.on('win:grab', (_e, sx, sy) => {
  const [x, y] = win.getPosition();
  start = { sx, sy, x, y };
});
ipcMain.on('win:drag', (_e, sx, sy) => {
  if (!start) return;
  win.setBounds({ x: Math.round(start.x + sx - start.sx), y: Math.round(start.y + sy - start.sy), width: W, height: H });
});
ipcMain.on('win:release', () => {
  if (!start || !win) return;
  start = null;
  const [x, y] = win.getPosition();
  savePrefs({ x, y });
});

// 右键"更新"：从 GitHub 下最新的压缩包，解压后覆盖程序文件（node_modules 不动），再重开
const ZIP_URL = 'https://codeload.github.com/YUYU-0000/fish-crow-nest/zip/refs/heads/main';
const ps = (s) => "'" + s.replace(/'/g, "''") + "'";
ipcMain.handle('app:update', async () => {
  try {
    const res = await net.fetch(ZIP_URL);
    if (!res.ok) throw new Error('下载失败 ' + res.status);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nest-'));
    const zip = path.join(tmp, 'new.zip');
    fs.writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
    const out = path.join(tmp, 'x');
    const cmd = `Expand-Archive -Force -LiteralPath ${ps(zip)} -DestinationPath ${ps(out)}; ` +
      `Copy-Item -Recurse -Force -Path (Join-Path ${ps(path.join(out, 'fish-crow-nest-main'))} '*') -Destination ${ps(__dirname)}`;
    await new Promise((ok, bad) => execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', cmd],
      { windowsHide: true }, (err) => (err ? bad(err) : ok())));
    fs.rmSync(tmp, { recursive: true, force: true });
    setTimeout(() => { app.relaunch(); app.quit(); }, 600);
    return { ok: true };
  } catch (e) {
    return { ok: false, msg: String(e.message || e) };
  }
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
