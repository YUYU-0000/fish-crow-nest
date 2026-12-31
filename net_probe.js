// 代理程序查找，配置与 TUN 状态读取，端口并行探测与经代理查出口地区。
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const http = require('http');
const tls = require('tls');
const { execFile } = require('child_process');

const CLASH_VERGE_DATA_DIR = 'io.github.clash-verge-rev.clash-verge-rev';
const PROXY_CORE_RE = /^(v2rayn|xray|v2ray|sing-box|mihomo|verge-mihomo[^\\/]*|clash[^\\/]*|hysteria[^\\/]*|tuic[^\\/]*|naive[^\\/]*)\.exe$/i;

const COUNTRY_ZH = {
  US: '美国', JP: '日本', SG: '新加坡', HK: '香港', TW: '台湾', KR: '韩国',
  GB: '英国', UK: '英国', DE: '德国', FR: '法国', NL: '荷兰', CA: '加拿大',
  AU: '澳大利亚', MY: '马来西亚', TH: '泰国', PH: '菲律宾', VN: '越南',
  IN: '印度', RU: '俄罗斯', CH: '瑞士', SE: '瑞典', FI: '芬兰', IT: '意大利',
  ES: '西班牙', TR: '土耳其', BR: '巴西', CN: '中国',
};

const countryName = (code) => {
  const c = String(code || '').trim().toUpperCase();
  return COUNTRY_ZH[c] || c;
};

function runFile(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    execFile(cmd, args, { windowsHide: true, timeout: 10000, ...opts }, (err, stdout, stderr) => {
      resolve({ ok: !err, code: err && err.code, stdout: String(stdout || ''), stderr: String(stderr || '') });
    });
  });
}

function writeFileSafe(filePath, content) {
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, content, 'utf8');
  try {
    fs.renameSync(tmp, filePath);
  } catch {
    fs.writeFileSync(filePath, content, 'utf8');
    try { fs.unlinkSync(tmp); } catch {}
  }
}

function detectProxyKind(exePath) {
  const base = path.basename(String(exePath || '')).toLowerCase();
  if (/^clash[-_ ]?verge\.exe$/.test(base)) return 'clash-verge';
  if (base === 'v2rayn.exe') return 'v2rayn';
  return 'other';
}

function friendlyProxyName(exePath, kind) {
  const k = kind || detectProxyKind(exePath);
  if (k === 'clash-verge') return 'Clash Verge';
  if (k === 'v2rayn') return 'v2rayN';
  return exePath ? path.basename(exePath, '.exe') : '代理';
}

function normalizeLocalHost(raw) {
  const host = String(raw || '').trim().replace(/^['"]|['"]$/g, '');
  if (!host || host === '0.0.0.0' || host === '::' || host === '*') return '127.0.0.1';
  return host;
}

function parseProxyAddr(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^\d{2,5}$/.test(s)) return { host: '127.0.0.1', port: Number(s) };
  // 系统代理写成多协议拼接格式时，拆出真正的代理地址。
  let pick = s;
  if (s.includes('=')) {
    const parts = s.split(';').map((x) => x.trim()).filter(Boolean);
    const hit = parts.find((x) => /^https?=/i.test(x)) || parts[0];
    pick = hit ? hit.slice(hit.indexOf('=') + 1) : '';
  }
  pick = pick.replace(/^https?:\/\//i, '').replace(/^socks5h?:\/\//i, '').replace(/\/.*$/, '').trim();
  const m = pick.match(/^([^:]+):(\d{2,5})$/);
  if (!m) return null;
  const port = Number(m[2]);
  if (port < 1 || port > 65535) return null;
  return { host: normalizeLocalHost(m[1]), port };
}

function readYamlScalar(text, key) {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = String(text || '').match(new RegExp(`^${escaped}\\s*:\\s*([^#\\r\\n]+)`, 'm'));
  if (!m) return '';
  return m[1].trim().replace(/^['"]|['"]$/g, '');
}

async function readWindowsSystemProxy() {
  if (process.platform !== 'win32') return { enabled: false, addr: null, raw: '' };
  const r = await runFile('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings']);
  if (!r.ok) return { enabled: false, addr: null, raw: '' };
  const enMatch = r.stdout.match(/ProxyEnable\s+REG_DWORD\s+0x([0-9a-f]+)/i);
  const svMatch = r.stdout.match(/ProxyServer\s+REG_SZ\s+(.+)/i);
  const enabled = enMatch ? parseInt(enMatch[1], 16) === 1 : false;
  const raw = svMatch ? svMatch[1].trim() : '';
  return { enabled, addr: parseProxyAddr(raw), raw };
}

// 读取 v2rayN 本地代理端口。
function readV2rayNLocalAddr(proxyExe) {
  if (!proxyExe) return null;
  try {
    const cfgFile = path.join(path.dirname(proxyExe), 'guiConfigs', 'guiNConfig.json');
    if (!fs.existsSync(cfgFile)) return null;
    const raw = fs.readFileSync(cfgFile, 'utf8').replace(/^\uFEFF/, '');
    const data = JSON.parse(raw);
    const inbound = Array.isArray(data.Inbound) ? data.Inbound[0] : data.Inbound;
    const port = Number(inbound && inbound.LocalPort);
    if (Number.isInteger(port) && port >= 1 && port <= 65535) {
      return { host: '127.0.0.1', port };
    }
  } catch {}
  return null;
}

// 定位 Clash Verge 配置目录，优先便携版再查系统用户目录。
function resolveClashVergeConfigDir(proxyExe) {
  if (proxyExe) {
    const exeDir = path.dirname(proxyExe);
    const portableFlag = path.join(exeDir, '.config', 'PORTABLE');
    if (fs.existsSync(portableFlag)) {
      const subDir = path.join(exeDir, '.config', 'clash-verge');
      if (fs.existsSync(path.join(subDir, 'verge.yaml'))) return subDir;
      const rootDir = path.join(exeDir, '.config');
      if (fs.existsSync(path.join(rootDir, 'verge.yaml'))) return rootDir;
    }
  }
  const appData = process.env.APPDATA || '';
  if (appData) {
    const stdDir = path.join(appData, CLASH_VERGE_DATA_DIR);
    if (fs.existsSync(stdDir)) return stdDir;
  }
  return '';
}

// 读取 Clash Verge 本地混合端口或 HTTP 端口。
function readClashVergeLocalAddr(proxyExe) {
  const cfgDir = resolveClashVergeConfigDir(proxyExe);
  const parsePort = (val) => {
    const port = Number(val);
    return Number.isInteger(port) && port >= 1 && port <= 65535 ? port : 0;
  };
  if (cfgDir) {
    try {
      const vergeFile = path.join(cfgDir, 'verge.yaml');
      if (fs.existsSync(vergeFile)) {
        const raw = fs.readFileSync(vergeFile, 'utf8').replace(/^\uFEFF/, '');
        const host = normalizeLocalHost(readYamlScalar(raw, 'proxy_host'));
        const mixed = parsePort(readYamlScalar(raw, 'verge_mixed_port'));
        if (mixed) return { host, port: mixed };
        const httpEnabled = /^true$/i.test(readYamlScalar(raw, 'verge_http_enabled'));
        const httpPort = parsePort(readYamlScalar(raw, 'verge_port'));
        if (httpEnabled && httpPort) return { host, port: httpPort };
      }
    } catch {}
    try {
      const coreFile = path.join(cfgDir, 'clash-verge.yaml');
      if (fs.existsSync(coreFile)) {
        const raw = fs.readFileSync(coreFile, 'utf8').replace(/^\uFEFF/, '');
        const host = normalizeLocalHost(readYamlScalar(raw, 'bind-address'));
        const mixed = parsePort(readYamlScalar(raw, 'mixed-port')) || parsePort(readYamlScalar(raw, 'port'));
        if (mixed) return { host, port: mixed };
      }
    } catch {}
    return { host: '127.0.0.1', port: 7897 };
  }
  if (proxyExe && detectProxyKind(proxyExe) === 'clash-verge' && fs.existsSync(proxyExe)) {
    return { host: '127.0.0.1', port: 7897 };
  }
  return null;
}

function readProxyLocalAddr(proxyExe) {
  const kind = detectProxyKind(proxyExe);
  if (kind === 'clash-verge') return readClashVergeLocalAddr(proxyExe);
  if (kind === 'v2rayn') return readV2rayNLocalAddr(proxyExe);
  return null;
}

// 同步 v2rayN 未运行时的 TUN 开关配置。
function syncV2rayNTunConfig(proxyExe, wantTun) {
  if (!proxyExe) return false;
  try {
    const cfgFile = path.join(path.dirname(proxyExe), 'guiConfigs', 'guiNConfig.json');
    if (!fs.existsSync(cfgFile)) return false;
    const raw = fs.readFileSync(cfgFile, 'utf8');
    const hasBom = raw.startsWith('\uFEFF');
    const data = JSON.parse(hasBom ? raw.slice(1) : raw);
    if (!data || typeof data !== 'object' || !data.TunModeItem || typeof data.TunModeItem !== 'object') {
      return false;
    }
    if (Boolean(data.TunModeItem.EnableTun) === Boolean(wantTun)) return true;
    data.TunModeItem.EnableTun = Boolean(wantTun);
    writeFileSafe(cfgFile, (hasBom ? '\uFEFF' : '') + JSON.stringify(data, null, 2));
    return true;
  } catch {
    return false;
  }
}

// 同步 Clash Verge 未运行时的 TUN 开关配置。
function syncClashVergeTunConfig(proxyExe, wantTun) {
  const cfgDir = resolveClashVergeConfigDir(proxyExe);
  if (!cfgDir) return false;
  const vergeFile = path.join(cfgDir, 'verge.yaml');
  if (!fs.existsSync(vergeFile)) return false;
  try {
    const raw = fs.readFileSync(vergeFile, 'utf8');
    const hasBom = raw.startsWith('\uFEFF');
    const body = hasBom ? raw.slice(1) : raw;
    const boolStr = wantTun ? 'true' : 'false';
    const re = /^(enable_tun_mode\s*:\s*)(true|false)\b/m;
    let next;
    if (re.test(body)) {
      next = body.replace(re, `$1${boolStr}`);
    } else {
      const eol = body.includes('\r\n') ? '\r\n' : '\n';
      next = `${body.replace(/\s*$/, '')}${eol}enable_tun_mode: ${boolStr}${eol}`;
    }
    if (next === body) return true;
    writeFileSafe(vergeFile, (hasBom ? '\uFEFF' : '') + next);
    return true;
  } catch {
    return false;
  }
}

function syncProxyTunConfig(proxyExe, wantTun) {
  const kind = detectProxyKind(proxyExe);
  if (kind === 'clash-verge') return syncClashVergeTunConfig(proxyExe, wantTun);
  if (kind === 'v2rayn') return syncV2rayNTunConfig(proxyExe, wantTun);
  return false;
}

// 读取本机网卡列表判断虚拟 TUN 网卡是否在线及是否双开冲突。
function detectTunAdapter() {
  try {
    const ifaces = os.networkInterfaces() || {};
    const names = Object.keys(ifaces);
    const matches = names.filter((name) => /singbox|sing-tun|wintun|mihomo|clash|verge|\bmeta\b|\butun\d*\b|\btun\d*\b/i.test(name));
    return {
      up: matches.length > 0,
      name: matches[0] || '',
      names: matches,
      conflict: matches.length > 1,
    };
  } catch {
    return { up: false, name: '', names: [], conflict: false };
  }
}

async function isProxyProcessRunning(proxyExe) {
  if (process.platform !== 'win32' || !proxyExe) return false;
  const exeName = path.basename(proxyExe);
  if (!exeName) return false;
  const r = await runFile('tasklist', ['/FI', `IMAGENAME eq ${exeName}`, '/NH']);
  return r.ok && r.stdout.toLowerCase().includes(exeName.toLowerCase());
}

async function isClashVergeServiceRunning() {
  if (process.platform !== 'win32') return false;
  const r = await runFile('sc', ['query', 'clash_verge_service']);
  return r.ok && /RUNNING/i.test(r.stdout);
}

function newestMtime(dir) {
  try {
    let best = 0;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      try {
        const st = fs.statSync(path.join(dir, ent.name));
        if (st.mtimeMs > best) best = st.mtimeMs;
      } catch {}
    }
    return best;
  } catch {
    return 0;
  }
}

// 查找本机已安装的 v2rayN 与 Clash Verge。
function detectInstalledProxies() {
  if (process.platform !== 'win32') return [];
  const env = process.env;
  const roots = [
    env.USERPROFILE && path.join(env.USERPROFILE, 'Downloads'),
    env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs'),
    env.ProgramFiles,
    env['ProgramFiles(x86)'],
  ].filter(Boolean);

  const hits = [];
  const seenPath = new Set();

  function recordExe(full) {
    const key = full.toLowerCase();
    if (seenPath.has(key)) return;
    seenPath.add(key);
    const kind = detectProxyKind(full);
    if (kind === 'other') return;
    let score = 0;
    if (kind === 'v2rayn') {
      const dir = path.dirname(full);
      score = newestMtime(path.join(dir, 'guiLogs')) || newestMtime(path.join(dir, 'guiConfigs'));
    } else if (kind === 'clash-verge') {
      const cfgDir = resolveClashVergeConfigDir(full);
      score = cfgDir ? (newestMtime(path.join(cfgDir, 'logs')) || newestMtime(cfgDir)) : 0;
    }
    if (!score) {
      try { score = fs.statSync(full).mtimeMs; } catch {}
    }
    hits.push({ kind, exe: full, name: friendlyProxyName(full, kind), score });
  }

  function scan(dir, depth) {
    if (depth > 2) return;
    let list;
    try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const ent of list) {
      const full = path.join(dir, ent.name);
      if (ent.isFile() && /^(v2rayn|clash[-_ ]?verge)\.exe$/i.test(ent.name)) {
        recordExe(full);
      } else if (ent.isDirectory() && depth < 2 && /v2ray|clash/i.test(ent.name)) {
        scan(full, depth + 1);
      }
    }
  }

  for (const r of roots) scan(r, 0);
  hits.sort((a, b) => b.score - a.score);

  const byKind = new Map();
  for (const h of hits) {
    if (!byKind.has(h.kind)) byKind.set(h.kind, h);
  }
  return [...byKind.values()];
}

function detectProxyExe() {
  const list = detectInstalledProxies();
  return list[0] ? list[0].exe : '';
}

function collectFiles(dir, matchRe, maxDepth, out, depth = 0) {
  if (depth > maxDepth) return;
  let list;
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const ent of list) {
    const full = path.join(dir, ent.name);
    if (ent.isFile() && matchRe.test(ent.name)) out.push(full);
    else if (ent.isDirectory() && depth < maxDepth) collectFiles(full, matchRe, maxDepth, out, depth + 1);
  }
}

// 查找精准拦截目标程序。
function detectTargets(customTargets = []) {
  const found = new Set();
  const addIf = (p) => { if (p && fs.existsSync(p)) found.add(p); };
  if (process.platform === 'win32') {
    const env = process.env;
    const local = env.LOCALAPPDATA || '';
    const pf = env.ProgramFiles || '';
    const pf86 = env['ProgramFiles(x86)'] || '';

    if (local) {
      const agyDir = path.join(local, 'Programs', 'antigravity');
      const agyBins = [];
      collectFiles(agyDir, /^(Antigravity|language_server[^\\/]*)\.exe$/i, 5, agyBins);
      agyBins.forEach(addIf);
      addIf(path.join(local, 'agy', 'bin', 'agy.exe'));

      const discDir = path.join(local, 'Discord');
      addIf(path.join(discDir, 'Discord.exe'));
      const discBins = [];
      collectFiles(discDir, /^Discord\.exe$/i, 2, discBins);
      discBins.forEach(addIf);

      addIf(path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'));
    }
    if (pf) {
      addIf(path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'));
      addIf(path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
    }
    if (pf86) {
      addIf(path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'));
      addIf(path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
    }
  }
  for (const c of customTargets || []) addIf(c);
  return [...found];
}

// 汇总已安装代理主程序与内核，全局断网时放行。
function detectProxyAllowList(proxyExe) {
  const allow = new Set();
  const scannedDirs = new Set();
  const addIf = (p) => { if (p && fs.existsSync(p)) allow.add(p); };
  const addProxyDir = (exePath) => {
    if (!exePath || !fs.existsSync(exePath)) return;
    addIf(exePath);
    const dir = path.dirname(exePath);
    const key = dir.toLowerCase();
    if (scannedDirs.has(key)) return;
    scannedDirs.add(key);
    const cores = [];
    collectFiles(dir, PROXY_CORE_RE, 3, cores);
    cores.forEach(addIf);
  };

  addProxyDir(proxyExe);
  for (const p of detectInstalledProxies()) addProxyDir(p.exe);
  return [...allow];
}

function checkTcpPort(host, port, timeoutMs = 1500) {
  return new Promise((resolve) => {
    if (!host || !port) return resolve(false);
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      try { sock.destroy(); } catch {}
      resolve(ok);
    };
    const sock = net.connect({ host, port });
    sock.setTimeout(timeoutMs);
    sock.once('connect', () => finish(true));
    sock.once('timeout', () => finish(false));
    sock.once('error', () => finish(false));
  });
}

// 并行探测候选代理端口，按优先级返回首个连通项。
async function probeActiveProxy(candidates, timeoutMs = 1200) {
  if (!candidates || candidates.length === 0) return null;
  const checks = candidates.map((c) => checkTcpPort(c.host, c.port, timeoutMs));
  for (let i = 0; i < candidates.length; i++) {
    if (await checks[i]) return candidates[i];
  }
  return null;
}

// 仅经本地代理隧道查出口地区，不走直连。
function httpsGetViaProxy(proxyHost, proxyPort, targetHost, targetPath, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let rawSock = null;
    let tlsSock = null;
    const fail = (err) => {
      if (settled) return;
      settled = true;
      try { req.destroy(); } catch {}
      try { if (tlsSock) tlsSock.destroy(); } catch {}
      try { if (rawSock) rawSock.destroy(); } catch {}
      reject(err);
    };
    const timer = setTimeout(() => fail(new Error('timeout')), timeoutMs);
    const req = http.request({
      host: proxyHost,
      port: proxyPort,
      method: 'CONNECT',
      path: `${targetHost}:443`,
      headers: { Host: `${targetHost}:443` },
    });
    req.once('error', (err) => { clearTimeout(timer); fail(err); });
    req.once('connect', (res, socket) => {
      rawSock = socket;
      if (res.statusCode !== 200) {
        clearTimeout(timer);
        socket.destroy();
        return fail(new Error(`proxy ${res.statusCode}`));
      }
      tlsSock = tls.connect({ socket, servername: targetHost });
      let raw = '';
      tlsSock.once('error', (err) => { clearTimeout(timer); fail(err); });
      tlsSock.once('secureConnect', () => {
        tlsSock.write(
          `GET ${targetPath} HTTP/1.1\r\n` +
          `Host: ${targetHost}\r\n` +
          `User-Agent: FishCrowNest/1.0\r\n` +
          `Accept: application/json\r\n` +
          `Connection: close\r\n\r\n`
        );
      });
      tlsSock.on('data', (chunk) => { raw += chunk.toString('utf8'); });
      tlsSock.once('end', () => {
        clearTimeout(timer);
        if (settled) return;
        settled = true;
        const sep = raw.indexOf('\r\n\r\n');
        if (sep < 0) return reject(new Error('bad response'));
        const head = raw.slice(0, sep);
        let body = raw.slice(sep + 4);
        if (/transfer-encoding:\s*chunked/i.test(head)) {
          body = decodeChunked(body);
        }
        try { resolve(JSON.parse(body.trim())); } catch (e) { reject(e); }
      });
    });
    req.end();
  });
}

function decodeChunked(raw) {
  let out = '';
  let idx = 0;
  while (idx < raw.length) {
    const crlf = raw.indexOf('\r\n', idx);
    if (crlf < 0) break;
    const len = parseInt(raw.slice(idx, crlf).trim(), 16);
    if (!Number.isFinite(len) || len <= 0) break;
    out += raw.slice(crlf + 2, crlf + 2 + len);
    idx = crlf + 2 + len + 2;
  }
  return out;
}

async function fetchExitGeo(proxyHost, proxyPort) {
  const endpoints = [
    ['api.ip.sb', '/geoip'],
    ['ipwho.is', '/'],
    ['ipinfo.io', '/json'],
  ];
  for (const [host, p] of endpoints) {
    try {
      const data = await httpsGetViaProxy(proxyHost, proxyPort, host, p);
      const ip = String(data.ip || '').trim();
      const code = String(data.country_code || data.country || '').trim().toUpperCase();
      if (ip && /^[A-Z]{2}$/.test(code)) {
        return { ok: true, ip, country: code, countryName: countryName(code) };
      }
    } catch {}
  }
  return { ok: false };
}

module.exports = {
  countryName,
  runFile,
  detectProxyKind,
  friendlyProxyName,
  parseProxyAddr,
  readWindowsSystemProxy,
  readV2rayNLocalAddr,
  resolveClashVergeConfigDir,
  readClashVergeLocalAddr,
  readProxyLocalAddr,
  syncProxyTunConfig,
  detectTunAdapter,
  isProxyProcessRunning,
  isClashVergeServiceRunning,
  detectInstalledProxies,
  detectProxyExe,
  detectTargets,
  detectProxyAllowList,
  probeActiveProxy,
  fetchExitGeo,
};
