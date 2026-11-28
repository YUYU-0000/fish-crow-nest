// 小鱼和乌鸦的桌面小窝：Electron 主进程
// 窗口写法参考 cyber-nest（MIT，tweetyluckless）
const { app, BrowserWindow, ipcMain, screen, net } = require('electron');
const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

// 窗口 = 288x216 的画面 + 每边 4px 边框，大小固定
const W = 288 + 8;
const H = 216 + 8;

let win = null;

// ---------- 记住位置和置顶 ----------
const prefsFile = () => path.join(app.getPath('userData'), 'window.json');
function loadPrefs() {
  try { return JSON.parse(fs.readFileSync(prefsFile(), 'utf8')); } catch { return {}; }
}
function savePrefs(patch) {
  try { fs.writeFileSync(prefsFile(), JSON.stringify({ ...loadPrefs(), ...patch })); } catch {}
}

// 记住的位置不在任何屏幕上（换了显示器之类）就放回右下角
function startPos(prefs) {
  const { workArea: a } = screen.getPrimaryDisplay();
  const corner = { x: a.x + a.width - W - 24, y: a.y + a.height - H - 24 };
  if (prefs.x == null) return corner;
  const visible = screen.getAllDisplays().some(({ workArea: b }) =>
    prefs.x + 40 > b.x && prefs.x < b.x + b.width - 40 && prefs.y >= b.y && prefs.y < b.y + b.height - 20);
  return visible ? { x: prefs.x, y: prefs.y } : corner;
}

// Windows 上默认的 floating 级别不生效，要用 screen-saver 级别（cyber-nest 踩过的坑）
function setPinned(on) {
  win.setAlwaysOnTop(on, 'screen-saver');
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
    show: false,              // 图读完、画好第一帧再露面，开的时候不卡那一下
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
    },
  });
  setPinned(prefs.pinned ?? true);
  win.setMenu(null);
  win.loadFile('index.html');
  setTimeout(() => win && !win.isVisible() && win.show(), 4000);   // 万一没收到"好了"也别一直藏着
}
ipcMain.on('app:ready', () => win && !win.isVisible() && win.show());

// ---------- 拖窗口 ----------
// 每次连宽高一起设：只设位置的话，Windows 显示缩放不是 100% 时窗口会越拖越大
let grab = null;
ipcMain.on('win:grab', (_e, sx, sy) => {
  const [x, y] = win.getPosition();
  grab = { sx, sy, x, y };
});
ipcMain.on('win:drag', (_e, sx, sy) => {
  if (!grab) return;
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
  const [x, y] = win.getPosition();
  savePrefs({ x, y });
});

// ---------- 右键菜单 ----------
ipcMain.handle('win:isPinned', () => win.isAlwaysOnTop());
ipcMain.handle('win:togglePin', () => {
  const pinned = !win.isAlwaysOnTop();
  setPinned(pinned);
  savePrefs({ pinned });
  return pinned;
});
ipcMain.on('app:quit', () => app.quit());

// 开机自启：登录 Windows 时用同一个 electron.exe 打开这个文件夹（跟双击 start.bat 一样）
const login = () => ({ path: process.execPath, args: [__dirname] });
ipcMain.handle('app:isAutoStart', () => app.getLoginItemSettings(login()).openAtLogin);
ipcMain.handle('app:toggleAutoStart', () => {
  const on = !app.getLoginItemSettings(login()).openAtLogin;
  app.setLoginItemSettings({ ...login(), openAtLogin: on });
  return on;
});

// 更新：下库里最新的压缩包，解压后盖掉程序文件（node_modules 不在压缩包里，不受影响），再重开
const ZIP_URL = 'https://codeload.github.com/YUYU-0000/fish-crow-nest/zip/refs/heads/main';
const quote = (s) => `'${s.replace(/'/g, "''")}'`;
function powershell(cmd) {
  return new Promise((ok, bad) => execFile('powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command',
      // 让报错用 UTF-8 输出，不然中文系统上是乱码
      `[Console]::OutputEncoding=[Text.Encoding]::UTF8; $ErrorActionPreference='Stop'; ${cmd}`],
    { windowsHide: true }, (err, _out, stderr) => (err ? bad(new Error((stderr || err.message).trim())) : ok())));
}
// 先用 Electron 自己下；下不动再让 PowerShell 下一次
async function download(file) {
  try {
    const res = await net.fetch(ZIP_URL);
    if (!res.ok) throw new Error(`状态 ${res.status}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  } catch (e) {
    try {
      await powershell(`[Net.ServicePointManager]::SecurityProtocol='Tls12'; ` +
        `Invoke-WebRequest -UseBasicParsing -Uri ${quote(ZIP_URL)} -OutFile ${quote(file)}`);
    } catch (e2) {
      throw new Error(`下载不下来：${e.message}；${e2.message}`);
    }
  }
}
ipcMain.handle('app:update', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nest-'));
  const zip = path.join(tmp, 'new.zip');
  const out = path.join(tmp, 'x');
  try {
    await download(zip);
    try {
      await powershell(`Expand-Archive -Force -LiteralPath ${quote(zip)} -DestinationPath ${quote(out)}`);
    } catch (e) { throw new Error(`解压失败：${e.message}`); }
    try {
      await powershell(`Copy-Item -Recurse -Force -Path (Join-Path ${quote(path.join(out, 'fish-crow-nest-main'))} '*') ` +
        `-Destination ${quote(__dirname)}`);
    } catch (e) { throw new Error(`换文件失败：${e.message}`); }
    setTimeout(() => { app.relaunch(); app.quit(); }, 600);
    return { ok: true };
  } catch (e) {
    return { ok: false, msg: String(e.message || e) };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// ---------- 启动：只开一个，再双击 start.bat 就把原来的窗口叫到前面 ----------
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { win.show(); win.focus(); }
  });
  app.whenReady().then(createWindow);
  app.on('window-all-closed', () => app.quit());
}
