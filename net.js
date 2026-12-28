// 本地代理状态检测，出口地区查询，静默提权拉起与 TUN 控制，以及断网防漏防火墙助手。
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const http = require('http');
const tls = require('tls');
const { execFile, execFileSync } = require('child_process');

const TASK_NAME = 'FishCrowNest-NetGuard';
const POLL_PORT_MS = 8000;
const POLL_GEO_MS = 45000;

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
  return { host: m[1], port };
}

async function readWindowsSystemProxy() {
  if (process.platform !== 'win32') return { enabled: false, addr: null, raw: '' };
  const r = await runFile('reg', [
    'query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings',
  ]);
  if (!r.ok) return { enabled: false, addr: null, raw: '' };
  const enMatch = r.stdout.match(/ProxyEnable\s+REG_DWORD\s+0x([0-9a-f]+)/i);
  const svMatch = r.stdout.match(/ProxyServer\s+REG_SZ\s+(.+)/i);
  const enabled = enMatch ? parseInt(enMatch[1], 16) === 1 : false;
  const raw = svMatch ? svMatch[1].trim() : '';
  return { enabled, addr: parseProxyAddr(raw), raw };
}

// 从 v2rayN 配置文件读本地代理端口，纯 TUN 关掉系统代理时也能自动接上。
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

// 在代理未运行时同步 v2rayN 配置里的 TUN 开关，避免和运行中的内存配置打架。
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
    const out = (hasBom ? '\uFEFF' : '') + JSON.stringify(data, null, 2);
    const tmp = `${cfgFile}.tmp`;
    fs.writeFileSync(tmp, out, 'utf8');
    try {
      fs.renameSync(tmp, cfgFile);
    } catch {
      fs.writeFileSync(cfgFile, out, 'utf8');
      try { fs.unlinkSync(tmp); } catch {}
    }
    return true;
  } catch {
    return false;
  }
}

// 通过本机网卡列表零延迟判断虚拟 TUN 网卡是否已拉起。
function detectTunAdapter() {
  try {
    const ifaces = os.networkInterfaces() || {};
    const names = Object.keys(ifaces);
    const hit = names.find((name) => /singbox|sing-tun|wintun|mihomo|clash|\bmeta\b|\butun\d*\b|\btun\d*\b/i.test(name));
    return { up: !!hit, name: hit || '' };
  } catch {
    return { up: false, name: '' };
  }
}

async function isProxyProcessRunning(proxyExe) {
  if (process.platform !== 'win32' || !proxyExe) return false;
  const exeName = path.basename(proxyExe);
  if (!exeName) return false;
  const r = await runFile('tasklist', ['/FI', `IMAGENAME eq ${exeName}`, '/NH']);
  return r.ok && r.stdout.toLowerCase().includes(exeName.toLowerCase());
}

function newestMtime(dir) {
  try {
    let best = 0;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      try {
        const st = fs.statSync(p);
        if (st.mtimeMs > best) best = st.mtimeMs;
      } catch {}
    }
    return best;
  } catch {
    return 0;
  }
}

// 启动时自动查找本机常见的 v2rayN 安装位置，不在代码里写死个人路径。
function detectProxyExe() {
  if (process.platform !== 'win32') return '';
  const env = process.env;
  const roots = [
    env.USERPROFILE && path.join(env.USERPROFILE, 'Downloads'),
    env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs'),
    env.ProgramFiles,
    env['ProgramFiles(x86)'],
  ].filter(Boolean);

  const hits = [];
  function scan(dir, depth) {
    if (depth > 2) return;
    let list;
    try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const ent of list) {
      const full = path.join(dir, ent.name);
      if (ent.isFile() && /^v2rayn\.exe$/i.test(ent.name)) {
        const logScore = newestMtime(path.join(dir, 'guiLogs')) || newestMtime(path.join(dir, 'guiConfigs'));
        let mtime = 0;
        try { mtime = fs.statSync(full).mtimeMs; } catch {}
        hits.push({ full, score: logScore || mtime });
      } else if (ent.isDirectory() && depth < 2 && /v2ray/i.test(ent.name)) {
        scan(full, depth + 1);
      }
    }
  }
  for (const r of roots) scan(r, 0);
  hits.sort((a, b) => b.score - a.score);
  return hits[0] ? hits[0].full : '';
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

// 自动查找精准拦截目标，包含 Antigravity，agy，Discord，Chrome 和 Edge。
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

// 找出代理目录里的主程序与内核，全局断网时放行它们。
function detectProxyAllowList(proxyExe) {
  const allow = new Set();
  const addIf = (p) => { if (p && fs.existsSync(p)) allow.add(p); };
  if (proxyExe && fs.existsSync(proxyExe)) {
    addIf(proxyExe);
    const cores = [];
    collectFiles(path.dirname(proxyExe), /^(v2rayn|xray|v2ray|sing-box|mihomo|clash[^\\/]*)\.exe$/i, 3, cores);
    cores.forEach(addIf);
  }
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

// 只经本地代理隧道查出口地区，绝不退回直连。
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

// 写入本机免弹窗管理员助手脚本，负责防漏防火墙规则和带管理员权限静默拉起代理，输出状态文件不带文件头标记。
const APPLY_PS1 = `$ErrorActionPreference = 'Stop'
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$cmdPath = Join-Path $dir 'cmd.json'
$statePath = Join-Path $dir 'state.json'
$launchStatePath = Join-Path $dir 'launch-state.json'
if (-not (Test-Path -LiteralPath $cmdPath)) { exit 0 }
$rawCmd = [System.IO.File]::ReadAllText($cmdPath, [System.Text.Encoding]::UTF8).TrimStart([char]0xFEFF)
$cmd = $rawCmd | ConvertFrom-Json
$action = [string]$cmd.action
$reqId = [string]$cmd.reqId

function Write-LaunchState([bool]$ok, [string]$errMsg) {
  $obj = @{
    reqId = $reqId
    ok = $ok
    error = $errMsg
    at = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
  }
  $json = ($obj | ConvertTo-Json -Compress)
  [System.IO.File]::WriteAllText($launchStatePath, $json, [System.Text.UTF8Encoding]::new($false))
}

if ($action -eq 'launch') {
  try {
    $exe = [string]$cmd.exe
    $cwd = [string]$cmd.cwd
    $wantRestart = [bool]$cmd.restart
    if (-not $exe -or -not $exe.ToLower().EndsWith('.exe') -or -not (Test-Path -LiteralPath $exe)) {
      Write-LaunchState $false 'proxy exe not found'
      exit 1
    }
    if (-not $cwd -or -not (Test-Path -LiteralPath $cwd)) {
      $cwd = Split-Path -Parent $exe
    }
    if ($wantRestart) {
      $base = [System.IO.Path]::GetFileNameWithoutExtension($exe)
      $existing = @(Get-Process -Name $base -ErrorAction SilentlyContinue)
      if ($existing.Count -gt 0) {
        foreach ($p in $existing) { try { $p.CloseMainWindow() | Out-Null } catch {} }
        Start-Sleep -Milliseconds 1200
        foreach ($p in @(Get-Process -Name $base -ErrorAction SilentlyContinue)) {
          try { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } catch {}
        }
        Start-Sleep -Milliseconds 500
      }
      if ($cmd.wantTun -ne $null) {
        $v2Cfg = Join-Path $cwd 'guiConfigs\guiNConfig.json'
        if (Test-Path -LiteralPath $v2Cfg) {
          try {
            $rawV2 = [System.IO.File]::ReadAllText($v2Cfg, [System.Text.Encoding]::UTF8)
            $hasBom = $rawV2.StartsWith([char]0xFEFF)
            $bodyV2 = $rawV2.TrimStart([char]0xFEFF)
            $boolStr = if ([bool]$cmd.wantTun) { 'true' } else { 'false' }
            $nextV2 = [System.Text.RegularExpressions.Regex]::Replace($bodyV2, '("EnableTun"\s*:\s*)(true|false)', ('$1' + $boolStr), 1)
            if ($nextV2 -ne $bodyV2) {
              [System.IO.File]::WriteAllText($v2Cfg, $nextV2, [System.Text.UTF8Encoding]::new($hasBom))
            }
          } catch {}
        }
      }
    }
    Start-Process -FilePath $exe -WorkingDirectory $cwd
    Write-LaunchState $true ''
    exit 0
  } catch {
    Write-LaunchState $false $_.Exception.Message
    exit 1
  }
}

$mode = if ($cmd.mode -eq 'global') { 'global' } else { 'targeted' }
$isAuto = [bool]$cmd.auto

function Write-State([bool]$blocked, [string]$errMsg) {
  $obj = @{
    reqId = $reqId
    blocked = $blocked
    auto = ($blocked -and $isAuto)
    mode = $mode
    ok = [string]::IsNullOrEmpty($errMsg)
    error = $errMsg
    at = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
  }
  $json = ($obj | ConvertTo-Json -Compress)
  [System.IO.File]::WriteAllText($statePath, $json, [System.Text.UTF8Encoding]::new($false))
}

try {
  $fw = New-Object -ComObject HNetCfg.FwPolicy2
  $oldNames = @($fw.Rules | Where-Object { $_.Grouping -eq 'FishCrowNestGuard' } | ForEach-Object { $_.Name })
  foreach ($n in $oldNames) {
    try { $fw.Rules.Remove($n) } catch {}
  }
  foreach ($prof in @(1, 2, 4)) {
    try { $fw.DefaultOutboundAction($prof) = 1 } catch {}
  }

  if ($action -eq 'unblock') {
    Write-State $false ''
    exit 0
  }
  if ($action -ne 'block') {
    Write-State $false 'invalid action'
    exit 1
  }

  $nonLoop = '1.0.0.0-126.255.255.255,128.0.0.0-223.255.255.255,2000::-3fff:ffff:ffff:ffff:ffff:ffff:ffff:ffff'
  if ($mode -eq 'targeted') {
    $idx = 0
    foreach ($p in @($cmd.targets)) {
      $s = [string]$p
      if ($s -and $s.ToLower().EndsWith('.exe') -and (Test-Path -LiteralPath $s)) {
        $idx++
        $rule = New-Object -ComObject HNetCfg.FWRule
        $rule.Name = "FishCrowNest-Block-$idx"
        $rule.Grouping = 'FishCrowNestGuard'
        $rule.Direction = 2
        $rule.Action = 0
        $rule.ApplicationName = $s
        $rule.RemoteAddresses = $nonLoop
        $rule.Profiles = 0x7FFFFFFF
        $rule.Enabled = $true
        $fw.Rules.Add($rule)
      }
    }
    Write-State $true ''
  } else {
    $idx = 0
    foreach ($p in @($cmd.allowExes)) {
      $s = [string]$p
      if ($s -and $s.ToLower().EndsWith('.exe') -and (Test-Path -LiteralPath $s)) {
        $idx++
        $rule = New-Object -ComObject HNetCfg.FWRule
        $rule.Name = "FishCrowNest-Allow-$idx"
        $rule.Grouping = 'FishCrowNestGuard'
        $rule.Direction = 2
        $rule.Action = 1
        $rule.ApplicationName = $s
        $rule.Profiles = 0x7FFFFFFF
        $rule.Enabled = $true
        $fw.Rules.Add($rule)
      }
    }
    $loopRule = New-Object -ComObject HNetCfg.FWRule
    $loopRule.Name = 'FishCrowNest-Allow-Loopback'
    $loopRule.Grouping = 'FishCrowNestGuard'
    $loopRule.Direction = 2
    $loopRule.Action = 1
    $loopRule.RemoteAddresses = '127.0.0.0/8,::1'
    $loopRule.Profiles = 0x7FFFFFFF
    $loopRule.Enabled = $true
    $fw.Rules.Add($loopRule)
    foreach ($prof in @(1, 2, 4)) {
      $fw.DefaultOutboundAction($prof) = 0
    }
    Write-State $true ''
  }
} catch {
  Write-State $false $_.Exception.Message
  exit 1
}
`;

function createNetGuard(app, getWin) {
  const userData = () => app.getPath('userData');
  const cfgPath = () => path.join(userData(), 'net.json');
  // 助手脚本放进纯英文目录，避开系统计划任务读中文路径出乱码。
  const guardDir = () => {
    const local = process.platform === 'win32' && process.env.LOCALAPPDATA;
    return local ? path.join(local, 'fish-crow-nest-guard') : path.join(userData(), 'guard');
  };

  const defaultCfg = {
    proxyExe: '',
    proxyUrl: '',
    lastAddr: '',
    autoLaunch: true,
    autoTun: true,
    killSwitch: true,
    killMode: 'targeted',
    expectedCountry: '',
    autoLockedOnce: false,
    customTargets: [],
  };

  function loadCfg() {
    let raw = {};
    try { raw = JSON.parse(fs.readFileSync(cfgPath(), 'utf8')); } catch {}
    const cfg = { ...defaultCfg, ...raw };
    if (!cfg.proxyExe) {
      const autoExe = detectProxyExe();
      if (autoExe) cfg.proxyExe = autoExe;
    }
    return cfg;
  }

  function saveCfg(next) {
    try { fs.writeFileSync(cfgPath(), JSON.stringify(next, null, 2), 'utf8'); } catch {}
  }

  let cfg = loadCfg();
  saveCfg(cfg);

  const state = {
    proxyUp: false,
    tunUp: false,
    tunName: '',
    ip: '',
    country: '',
    countryName: '',
    blocked: false,
    autoBlocked: false,
    manualBlock: false,
    guardInstalled: false,
    failStreak: 0,
    lastGeoAt: 0,
    checking: false,
  };

  let portTimer = null;
  let geoTimer = null;
  let guardQueue = Promise.resolve();

  function enqueueGuard(fn) {
    const run = guardQueue.then(fn, fn);
    guardQueue = run.catch(() => {});
    return run;
  }

  function ensureGuardFiles() {
    const dir = guardDir();
    fs.mkdirSync(dir, { recursive: true });
    const applyPath = path.join(dir, 'apply.ps1');
    fs.writeFileSync(applyPath, '\uFEFF' + APPLY_PS1, 'utf8');
    const recoverCmd = path.join(dir, 'recover-net.cmd');
    const cmdText = `@echo off\r\npowershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process powershell -Verb RunAs -ArgumentList '-NoProfile -ExecutionPolicy Bypass -Command \\"Get-NetFirewallRule -Group FishCrowNestGuard -ErrorAction SilentlyContinue | Remove-NetFirewallRule; Set-NetFirewallProfile -Profile Domain,Public,Private -DefaultOutboundAction Allow\\"'"\r\n`;
    try { fs.writeFileSync(recoverCmd, cmdText, 'utf8'); } catch {}
    return applyPath;
  }

  async function checkGuardInstalled() {
    if (process.platform !== 'win32') return false;
    const applyPath = path.join(guardDir(), 'apply.ps1').toLowerCase();
    const r = await runFile('powershell', [
      '-NoProfile', '-WindowStyle', 'Hidden', '-Command',
      `$t = Get-ScheduledTask -TaskName '${TASK_NAME}' -ErrorAction SilentlyContinue; if ($t) { ($t.Actions | ForEach-Object { $_.Arguments }) -join ' ' }`,
    ]);
    state.guardInstalled = r.ok && r.stdout.toLowerCase().includes(applyPath);
    return state.guardInstalled;
  }

  function readJsonFile(p) {
    try {
      return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
    } catch {
      return null;
    }
  }

  async function syncGuardFirewallState() {
    if (process.platform !== 'win32') return;
    const saved = readJsonFile(path.join(guardDir(), 'state.json'));
    if (saved && typeof saved.blocked === 'boolean') state.blocked = saved.blocked;
    const r = await runFile('powershell', [
      '-NoProfile', '-WindowStyle', 'Hidden', '-Command',
      "$fw = New-Object -ComObject HNetCfg.FwPolicy2; @($fw.Rules | Where-Object { $_.Grouping -eq 'FishCrowNestGuard' }).Count",
    ]);
    const cnt = parseInt((r.stdout || '').trim(), 10);
    if (Number.isFinite(cnt)) state.blocked = cnt > 0;
    if (state.blocked && saved && typeof saved.auto === 'boolean') {
      state.autoBlocked = saved.auto;
      state.manualBlock = !saved.auto;
    } else if (!state.blocked) {
      state.autoBlocked = false;
      state.manualBlock = false;
    }
  }

  async function installGuardTask() {
    if (process.platform !== 'win32') return { ok: false, msg: '只有 Windows 支持免弹窗授权' };
    const applyPath = ensureGuardFiles();
    const installPath = path.join(guardDir(), 'install.ps1');
    const user = process.env.USERNAME || '';
    const installPs1 = `$ErrorActionPreference = 'Stop'
$act = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument '-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "${applyPath}"'
$pri = New-ScheduledTaskPrincipal -UserId '${user.replace(/'/g, "''")}' -LogonType Interactive -RunLevel Highest
$set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances Queue -ExecutionTimeLimit (New-TimeSpan -Minutes 5)
Register-ScheduledTask -TaskName '${TASK_NAME}' -Action $act -Principal $pri -Settings $set -Force | Out-Null
`;
    fs.writeFileSync(installPath, '\uFEFF' + installPs1, 'utf8');
    const r = await runFile('powershell', [
      '-NoProfile', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-Command',
      `Start-Process powershell -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "${installPath}"'`,
    ], { timeout: 30000 });
    await checkGuardInstalled();
    emit();
    if (!r.ok || !state.guardInstalled) return { ok: false, msg: '没拿到管理员授权', state: snapshot() };
    return { ok: true, state: snapshot() };
  }

  function applyFirewall(action, allowUacFallback, isAuto = false) {
    return enqueueGuard(async () => {
      if (process.platform !== 'win32') return { ok: false, msg: '只有 Windows 支持防漏拦截' };
      const applyPath = ensureGuardFiles();
      const dir = guardDir();
      const reqId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const payload = {
        reqId,
        action,
        auto: !!isAuto,
        mode: cfg.killMode === 'global' ? 'global' : 'targeted',
        targets: detectTargets(cfg.customTargets),
        allowExes: detectProxyAllowList(cfg.proxyExe),
      };
      fs.writeFileSync(path.join(dir, 'cmd.json'), JSON.stringify(payload, null, 2), 'utf8');
      const stateFile = path.join(dir, 'state.json');

      await checkGuardInstalled();
      if (state.guardInstalled) {
        const r = await runFile('schtasks', ['/Run', '/TN', TASK_NAME]);
        if (!r.ok) return { ok: false, msg: '助手没拉起来，去程序与授权里再点一次授权', state: snapshot() };
        for (let i = 0; i < 60; i++) {
          await new Promise((res) => setTimeout(res, 150));
          const st = readJsonFile(stateFile);
          if (st && st.reqId === reqId) {
            state.blocked = !!st.blocked;
            emit();
            return st.ok ? { ok: true, state: snapshot() } : { ok: false, msg: st.error || '防火墙规则没生效', state: snapshot() };
          }
        }
        return { ok: false, msg: '助手超时没回应，去程序与授权里重新授权试试', state: snapshot() };
      }

      if (!allowUacFallback) return { ok: false, msg: '请先在程序与授权里点一次授权' };
      const r = await runFile('powershell', [
        '-NoProfile', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-Command',
        `Start-Process powershell -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "${applyPath}"'`,
      ], { timeout: 30000 });
      const st = readJsonFile(stateFile);
      if (st && st.reqId === reqId && st.ok) {
        state.blocked = !!st.blocked;
        emit();
        return { ok: true, state: snapshot() };
      }
      return { ok: false, msg: r.ok ? '防火墙没改动' : '取消了管理员授权', state: snapshot() };
    });
  }

  function launchViaGuardTask(exePath, restart = false, wantTun = true) {
    return enqueueGuard(async () => {
      const dir = guardDir();
      ensureGuardFiles();
      const reqId = `launch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const payload = {
        reqId,
        action: 'launch',
        exe: exePath,
        cwd: path.dirname(exePath),
        restart: !!restart,
        wantTun: !!wantTun,
      };
      fs.writeFileSync(path.join(dir, 'cmd.json'), JSON.stringify(payload, null, 2), 'utf8');
      const launchStateFile = path.join(dir, 'launch-state.json');
      const r = await runFile('schtasks', ['/Run', '/TN', TASK_NAME]);
      if (!r.ok) return { ok: false, msg: '管理员助手没拉起来' };
      for (let i = 0; i < 60; i++) {
        await new Promise((res) => setTimeout(res, 150));
        const st = readJsonFile(launchStateFile);
        if (st && st.reqId === reqId) {
          return st.ok ? { ok: true } : { ok: false, msg: st.error || '提权拉起失败' };
        }
      }
      return { ok: false, msg: '提权拉起超时' };
    });
  }

  async function resolveProxyAddr() {
    const manual = parseProxyAddr(cfg.proxyUrl);
    if (manual) return { addr: manual, systemOn: true };
    const sys = await readWindowsSystemProxy();
    if (sys.addr) {
      const text = `${sys.addr.host}:${sys.addr.port}`;
      if (cfg.lastAddr !== text) { cfg.lastAddr = text; saveCfg(cfg); }
      return { addr: sys.addr, systemOn: sys.enabled };
    }
    const v2 = readV2rayNLocalAddr(cfg.proxyExe);
    if (v2) {
      const text = `${v2.host}:${v2.port}`;
      if (cfg.lastAddr !== text) { cfg.lastAddr = text; saveCfg(cfg); }
      return { addr: v2, systemOn: false };
    }
    const last = parseProxyAddr(cfg.lastAddr);
    return { addr: last, systemOn: false };
  }

  function computeHeart() {
    if (state.blocked || !state.proxyUp) return 'alert';
    if (cfg.expectedCountry && state.country && state.country !== cfg.expectedCountry) return 'drift';
    return 'normal';
  }

  function snapshot() {
    const exeName = cfg.proxyExe ? path.basename(cfg.proxyExe, '.exe') : '代理';
    return {
      heart: computeHeart(),
      proxyUp: state.proxyUp,
      tunUp: state.tunUp,
      tunName: state.tunName,
      proxyName: exeName,
      ip: state.ip,
      country: state.country,
      countryName: state.countryName,
      expectedCountry: cfg.expectedCountry,
      expectedName: countryName(cfg.expectedCountry),
      blocked: state.blocked,
      killSwitch: cfg.killSwitch,
      mode: cfg.killMode,
      guardInstalled: state.guardInstalled,
      config: { ...cfg },
    };
  }

  function emit() {
    const win = getWin();
    if (win && !win.isDestroyed()) win.webContents.send('net:state', snapshot());
  }

  async function checkNow(forceGeo = false) {
    if (state.checking) return snapshot();
    state.checking = true;
    try {
      const tun = detectTunAdapter();
      state.tunUp = tun.up;
      state.tunName = tun.name;

      const { addr } = await resolveProxyAddr();
      const portOk = addr ? await checkTcpPort(addr.host, addr.port) : false;

      if (!portOk) {
        state.failStreak++;
        // 首次断连立刻复测一次，避开节点切线一两秒的抖动。
        if (state.failStreak === 1 && addr) {
          await new Promise((r) => setTimeout(r, 1200));
          const retryOk = await checkTcpPort(addr.host, addr.port);
          if (retryOk) {
            state.failStreak = 0;
            state.proxyUp = true;
          }
        }
      } else {
        state.failStreak = 0;
      }

      if (state.failStreak > 0) {
        state.proxyUp = false;
        if (cfg.killSwitch && !state.blocked && state.guardInstalled) {
          const res = await applyFirewall('block', false, true);
          if (res.ok) state.autoBlocked = true;
        }
        emit();
        return snapshot();
      }

      const wasDown = !state.proxyUp;
      state.proxyUp = true;

      const needGeo = forceGeo || wasDown || !state.ip || (Date.now() - state.lastGeoAt >= POLL_GEO_MS);
      if (needGeo && addr) {
        const geo = await fetchExitGeo(addr.host, addr.port);
        if (geo.ok) {
          state.ip = geo.ip;
          state.country = geo.country;
          state.countryName = geo.countryName;
          state.lastGeoAt = Date.now();
          if (!cfg.expectedCountry && !cfg.autoLockedOnce) {
            cfg.expectedCountry = geo.country;
            cfg.autoLockedOnce = true;
            saveCfg(cfg);
          }
          // 代理确认恢复连通后，自动解除掉线触发的防漏拦截。
          if (state.blocked && state.autoBlocked && !state.manualBlock && state.guardInstalled) {
            const res = await applyFirewall('unblock', false);
            if (res.ok) state.autoBlocked = false;
          }
        }
      }
      emit();
      return snapshot();
    } finally {
      state.checking = false;
    }
  }

  // 拉起代理程序。开启 TUN 时先对齐 v2rayN 配置并走免弹窗管理员助手提权启动，未授权时手动拉起可弹一次确认框，自动拉起退回普通启动避免卡住。
  async function launchProxy(opts = {}) {
    const fromAuto = !!(opts && opts.fromAuto);
    if (!cfg.proxyExe) cfg.proxyExe = detectProxyExe();
    if (!cfg.proxyExe || !fs.existsSync(cfg.proxyExe)) {
      return { ok: false, msg: '还没找到代理程序，去程序与授权里选一下', state: snapshot() };
    }
    const wantTun = cfg.autoTun !== false;
    const running = await isProxyProcessRunning(cfg.proxyExe);
    const tun = detectTunAdapter();
    state.tunUp = tun.up;
    state.tunName = tun.name;

    const needRestartForTun = running && wantTun && !tun.up && !fromAuto;
    if (running && !needRestartForTun) {
      setTimeout(() => checkNow(true).catch(() => {}), 800);
      return { ok: true, alreadyRunning: true, state: snapshot() };
    }

    if (!running) {
      syncV2rayNTunConfig(cfg.proxyExe, wantTun);
    }

    const exeEsc = cfg.proxyExe.replace(/'/g, "''");
    const cwdEsc = path.dirname(cfg.proxyExe).replace(/'/g, "''");

    if (wantTun && process.platform === 'win32') {
      await checkGuardInstalled();
      if (state.guardInstalled) {
        const res = await launchViaGuardTask(cfg.proxyExe, needRestartForTun, wantTun);
        if (res.ok) {
          setTimeout(() => checkNow(true).catch(() => {}), 4500);
          return { ok: true, elevated: true, state: snapshot() };
        }
      }
      if (!fromAuto) {
        if (needRestartForTun) {
          const baseName = path.basename(cfg.proxyExe);
          await runFile('taskkill', ['/IM', baseName]);
          await new Promise((res) => setTimeout(res, 1200));
          const stillUp = await isProxyProcessRunning(cfg.proxyExe);
          if (stillUp) {
            await runFile('taskkill', ['/IM', baseName, '/F']);
            await new Promise((res) => setTimeout(res, 500));
          }
          syncV2rayNTunConfig(cfg.proxyExe, true);
        }
        const r = await runFile('powershell', [
          '-NoProfile', '-WindowStyle', 'Hidden', '-Command',
          `Start-Process -FilePath '${exeEsc}' -WorkingDirectory '${cwdEsc}' -Verb RunAs`,
        ], { timeout: 25000 });
        if (!r.ok) return { ok: false, msg: '取消了管理员授权，TUN 没法拉起', state: snapshot() };
        setTimeout(() => checkNow(true).catch(() => {}), 4500);
        return { ok: true, elevated: true, state: snapshot() };
      }
      // 开机自启尚未授权时先普通拉起保底连网，等用户在设置里点一次授权。
    }

    const r = await runFile('powershell', [
      '-NoProfile', '-WindowStyle', 'Hidden', '-Command',
      `Start-Process -FilePath '${exeEsc}' -WorkingDirectory '${cwdEsc}'`,
    ], { timeout: 15000 });
    if (!r.ok) return { ok: false, msg: '拉起代理没成功', state: snapshot() };
    setTimeout(() => checkNow(true).catch(() => {}), 3500);
    return { ok: true, elevated: false, state: snapshot() };
  }

  async function setManualBlock(wantBlock) {
    const res = await applyFirewall(wantBlock ? 'block' : 'unblock', true);
    if (res.ok) {
      state.manualBlock = !!wantBlock;
      if (!wantBlock) state.autoBlocked = false;
      emit();
    }
    return { ...res, state: snapshot() };
  }

  async function saveConfig(patch) {
    cfg = {
      ...cfg,
      proxyExe: typeof patch.proxyExe === 'string' ? patch.proxyExe.trim() : cfg.proxyExe,
      proxyUrl: typeof patch.proxyUrl === 'string' ? patch.proxyUrl.trim() : cfg.proxyUrl,
      expectedCountry: typeof patch.expectedCountry === 'string' ? patch.expectedCountry.trim().toUpperCase() : cfg.expectedCountry,
      autoLaunch: patch.autoLaunch !== undefined ? !!patch.autoLaunch : cfg.autoLaunch,
      autoTun: patch.autoTun !== undefined ? !!patch.autoTun : cfg.autoTun,
      killSwitch: patch.killSwitch !== undefined ? !!patch.killSwitch : cfg.killSwitch,
      killMode: patch.killMode !== undefined ? (patch.killMode === 'global' ? 'global' : 'targeted') : cfg.killMode,
      autoLockedOnce: true,
    };
    saveCfg(cfg);
    if (patch.autoTun !== undefined && cfg.proxyExe) {
      const running = await isProxyProcessRunning(cfg.proxyExe);
      if (!running) syncV2rayNTunConfig(cfg.proxyExe, cfg.autoTun);
    }
    emit();
    if (patch.proxyExe !== undefined || patch.proxyUrl !== undefined) {
      checkNow(true).catch(() => {});
    }
    return snapshot();
  }

  async function start() {
    await checkGuardInstalled();
    await syncGuardFirewallState();
    const { addr } = await resolveProxyAddr();
    const portUp = addr ? await checkTcpPort(addr.host, addr.port) : false;
    const running = cfg.proxyExe ? await isProxyProcessRunning(cfg.proxyExe) : false;
    if (!portUp && !running && cfg.autoLaunch && cfg.proxyExe && fs.existsSync(cfg.proxyExe)) {
      launchProxy({ fromAuto: true }).catch(() => {});
    }
    checkNow(true).catch(() => {});
    portTimer = setInterval(() => checkNow(false).catch(() => {}), POLL_PORT_MS);
    geoTimer = setInterval(() => checkNow(true).catch(() => {}), POLL_GEO_MS);
  }

  function dispose() {
    if (portTimer) clearInterval(portTimer);
    if (geoTimer) clearInterval(geoTimer);
    portTimer = null;
    geoTimer = null;
    if (state.blocked && state.autoBlocked && !state.manualBlock && state.guardInstalled && process.platform === 'win32') {
      try {
        ensureGuardFiles();
        const dir = guardDir();
        const payload = { reqId: `quit-${Date.now()}`, action: 'unblock', mode: cfg.killMode, targets: [], allowExes: [] };
        fs.writeFileSync(path.join(dir, 'cmd.json'), JSON.stringify(payload), 'utf8');
        execFileSync('schtasks', ['/Run', '/TN', TASK_NAME], { windowsHide: true, timeout: 4000 });
      } catch {}
    }
  }

  return {
    start,
    dispose,
    snapshot,
    checkNow,
    launchProxy,
    setManualBlock,
    saveConfig,
    installGuardTask,
  };
}

module.exports = {
  createNetGuard,
  parseProxyAddr,
  countryName,
  detectProxyExe,
  detectTargets,
  detectTunAdapter,
  readV2rayNLocalAddr,
};
