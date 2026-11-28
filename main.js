// 小鱼和乌鸦的桌面小窝：Electron 主进程
// 窗口写法参考 cyber-nest（MIT，tweetyluckless）
const { app, BrowserWindow, ipcMain, screen, powerMonitor, clipboard, net } = require('electron');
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

// ---------- 窗口在不在屏幕上 ----------
// 主屏幕右下角：第一次打开、或者原来的位置看不见了，就放这儿
function corner() {
  const { workArea: a } = screen.getPrimaryDisplay();
  return { x: a.x + a.width - W - 24, y: a.y + a.height - H - 24 };
}
// 至少露出一截能抓住拖回来，才算在屏幕上
const onScreen = (x, y) => screen.getAllDisplays().some(({ workArea: b }) =>
  x + 40 > b.x && x < b.x + b.width - 40 && y >= b.y && y < b.y + b.height - 20);
const startPos = (prefs) => (prefs.x != null && onScreen(prefs.x, prefs.y) ? { x: prefs.x, y: prefs.y } : corner());

// 窗口跑到屏幕外面了（拔了显示器、改了缩放）就挪回右下角；连宽高一起设，理由见下面拖窗口
function keepOnScreen() {
  const [x, y] = win.getPosition();
  if (onScreen(x, y)) return;
  const c = corner();
  win.setBounds({ ...c, width: W, height: H });
  savePrefs(c);
}

// Windows 上默认的 floating 级别不生效，要用 screen-saver 级别（cyber-nest 踩过的坑）
let pinned = true;
function setPinned(on) {
  pinned = on;
  win.setAlwaysOnTop(on, 'screen-saver');
}

// 把窗口亮出来：挪回屏幕里、显示、重新置顶、提到最前
// 更新完重开、休眠醒来以后，Windows 偶尔让窗口在后台开着却不画出来，所以这几步每次都重做一遍
// focus：开程序时抢一下焦点；醒来、屏幕变化时不抢，免得打断鱼鱼正在用的窗口
function reveal(focus) {
  if (!win || win.isDestroyed()) return;
  keepOnScreen();
  if (win.isMinimized()) win.restore();
  if (focus) win.show(); else win.showInactive();
  if (pinned) {
    win.setAlwaysOnTop(false);                       // 先放下再置顶，Windows 才会真的重新排到最上面
    setPinned(true);
  }
  win.moveTop();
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
  // 画面说"好了"就亮出来；4 秒后不管收没收到再亮一次，就算看着已经显示了也重做，防着显示了却没画出来
  setTimeout(() => reveal(false), 4000);
}
ipcMain.on('app:ready', () => reveal(true));

// 电脑休眠醒来、解锁、插拔显示器、改缩放：等一秒屏幕稳下来，再亮一次
function watchScreen() {
  const later = () => setTimeout(() => reveal(false), 1000);
  powerMonitor.on('resume', later);
  powerMonitor.on('unlock-screen', later);
  screen.on('display-added', later);
  screen.on('display-removed', later);
  screen.on('display-metrics-changed', later);
}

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
ipcMain.handle('win:isPinned', () => pinned);
ipcMain.handle('win:togglePin', () => {
  setPinned(!pinned);
  savePrefs({ pinned });
  return pinned;
});
ipcMain.on('app:quit', () => app.quit());
// 记录纸条的"复制"：把文字放进剪贴板
ipcMain.handle('app:copy', (_e, text) => { clipboard.writeText(String(text)); return true; });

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
    // 重开时带上"刚更新完"的记号（下面启动那段用）；旧的记号先去掉，免得越更新越长
    const args = process.argv.slice(1).filter((a) => a !== UPDATED);
    setTimeout(() => { app.relaunch({ args: [...args, UPDATED] }); app.quit(); }, 600);
    return { ok: true };
  } catch (e) {
    return { ok: false, msg: String(e.message || e) };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// ---------- 启动：只开一个，再双击 start.bat 就把原来的窗口叫到前面 ----------
// 刚更新完重开的那个，旧的可能还没退干净、占着"只开一个"的位置：每半秒再试一次，最多等 10 秒
const UPDATED = '--updated';
function start() {
  app.on('second-instance', () => { if (win) { reveal(true); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => { createWindow(); watchScreen(); });
}
function claim(triesLeft) {
  if (app.requestSingleInstanceLock()) return start();
  if (triesLeft <= 0) return app.quit();
  setTimeout(() => claim(triesLeft - 1), 500);
}
claim(process.argv.includes(UPDATED) ? 20 : 0);
