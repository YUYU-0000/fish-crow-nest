// 本地 Discord 机器人状态检测，启停控制与频道权限读写，所有目录路径只存本机配置不进仓库。
const fs = require('fs');
const path = require('path');
const { execFile, spawn } = require('child_process');

const VALID_MODES = new Set(['reply', 'mention', 'ignore', 'story', 'meme']);
const VALID_DEFAULTS = new Set(['ignore', 'mention', 'reply']);
const POLL_MS = 15000;

function runPs(script, envExtra = {}, timeout = 10000) {
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', script],
      {
        windowsHide: true,
        timeout,
        env: { ...process.env, ...envExtra },
      },
      (err, stdout, stderr) => {
        resolve({
          ok: !err,
          stdout: String(stdout || '').trim(),
          stderr: String(stderr || '').trim(),
        });
      },
    );
  });
}

const sleepBuf = typeof SharedArrayBuffer === 'function' ? new Int32Array(new SharedArrayBuffer(4)) : null;

function readJsonSafe(filePath, fallback = null) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch {
      if (attempt < 2 && sleepBuf && fs.existsSync(filePath)) {
        try { Atomics.wait(sleepBuf, 0, 0, 15); } catch {}
      } else {
        break;
      }
    }
  }
  return fallback;
}

function writeJsonAtomic(filePath, data) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const text = `${JSON.stringify(data, null, 2)}\n`;
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, text, 'utf8');
  try {
    fs.renameSync(tmp, filePath);
  } catch {
    fs.writeFileSync(filePath, text, 'utf8');
    try { fs.unlinkSync(tmp); } catch {}
  }
}

function normalizeBotDir(dir) {
  const clean = String(dir || '').trim();
  if (!clean) return '';
  try {
    return path.resolve(clean).replace(/[\\/]+$/, '');
  } catch {
    return clean.replace(/[\\/]+$/, '');
  }
}

function isValidBotDir(dir) {
  if (!dir) return false;
  try {
    return (
      fs.existsSync(path.join(dir, 'src', 'service.mjs')) ||
      fs.existsSync(path.join(dir, 'src', 'index.mjs'))
    );
  } catch {
    return false;
  }
}

// 首次打开时在桌面一层目录内自动寻找本机机器人目录，不写死任何个人路径。
function detectBotDir() {
  if (process.platform !== 'win32') return '';
  const desktop = process.env.USERPROFILE && path.join(process.env.USERPROFILE, 'Desktop');
  if (!desktop || !fs.existsSync(desktop)) return '';
  const direct = path.join(desktop, 'discord-bot');
  if (isValidBotDir(direct) && fs.existsSync(path.join(direct, 'config.local.json'))) return direct;
  try {
    for (const ent of fs.readdirSync(desktop, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue;
      const cand = path.join(desktop, ent.name, 'discord-bot');
      if (isValidBotDir(cand) && fs.existsSync(path.join(cand, 'config.local.json'))) {
        return cand;
      }
    }
  } catch {}
  return '';
}

function normalizeRules(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const defaultMode = VALID_DEFAULTS.has(src.defaultMode) ? src.defaultMode : 'ignore';
  const byId = {};
  if (src.byId && typeof src.byId === 'object') {
    for (const [k, v] of Object.entries(src.byId)) {
      if (k && VALID_MODES.has(v)) byId[k] = v;
    }
  }
  const byName = {};
  if (src.byName && typeof src.byName === 'object') {
    for (const [k, v] of Object.entries(src.byName)) {
      if (k && VALID_MODES.has(v)) byName[k] = v;
    }
  }
  return { defaultMode, byId, byName };
}

function createBotManager(app, getWin) {
  const cfgPath = () => path.join(app.getPath('userData'), 'bot.json');
  let botDir = '';
  let running = false;
  let online = false;
  let pollTimer = null;
  let refreshTimers = [];
  let dirWatcher = null;
  let watchDebounce = null;
  let busy = false;

  function stopWatchDir() {
    if (watchDebounce) { clearTimeout(watchDebounce); watchDebounce = null; }
    if (dirWatcher) {
      try { dirWatcher.close(); } catch {}
      dirWatcher = null;
    }
  }

  // 监听机器人目录里的频道缓存，权限，下次发消息和缓存消耗文件，变化时一秒内刷新画面。
  function startWatchDir() {
    stopWatchDir();
    if (!isValidBotDir(botDir)) return;
    try {
      dirWatcher = fs.watch(botDir, (_event, filename) => {
        const name = String(filename || '').toLowerCase();
        if (
          name &&
          name !== 'channels-cache.json' &&
          name !== 'channel-rules.json' &&
          name !== 'schedule-config.json' &&
          name !== 'schedule-status.json' &&
          name !== 'usage-stats.json'
        ) return;
        if (watchDebounce) clearTimeout(watchDebounce);
        watchDebounce = setTimeout(() => {
          watchDebounce = null;
          emit();
        }, 200);
      });
      dirWatcher.on('error', () => {});
    } catch {}
  }

  function loadConfig() {
    const saved = readJsonSafe(cfgPath(), {});
    const savedDir = normalizeBotDir(saved && saved.botDir);
    if (savedDir && isValidBotDir(savedDir)) {
      botDir = savedDir;
      return;
    }
    const found = normalizeBotDir(detectBotDir());
    if (found) {
      botDir = found;
      saveConfig();
    }
  }

  function saveConfig() {
    try {
      writeJsonAtomic(cfgPath(), { botDir });
    } catch {}
  }

  function resolveChannels(dir) {
    if (!dir) return { botTag: '', guildName: '', defaultMode: 'ignore', channels: [] };
    const rules = normalizeRules(readJsonSafe(path.join(dir, 'channel-rules.json'), {}));
    const cache = readJsonSafe(path.join(dir, 'channels-cache.json'), null);
    const list = [];

    if (cache && Array.isArray(cache.channels) && cache.channels.length) {
      for (const ch of cache.channels) {
        const id = String(ch.id || '').trim();
        const name = String(ch.name || '').trim();
        if (!id && !name) continue;
        const special = ch.special === 'story' || ch.special === 'meme' ? ch.special : '';
        const mode =
          (id && rules.byId[id]) ||
          (name && rules.byName[name]) ||
          special ||
          rules.defaultMode;
        list.push({ id, name, special, mode });
      }
    } else {
      for (const [name, mode] of Object.entries(rules.byName)) {
        const special = mode === 'story' || mode === 'meme' ? mode : '';
        list.push({ id: '', name, special, mode });
      }
    }

    return {
      botTag: String((cache && cache.botTag) || ''),
      guildName: String((cache && cache.guildName) || ''),
      defaultMode: rules.defaultMode,
      channels: list,
    };
  }

  function readScheduleSwitches(dir, statusRaw = null, stateRaw = null) {
    const cfg = readJsonSafe(path.join(dir, 'schedule-config.json'), null);
    const stPro = stateRaw && stateRaw.proactive && typeof stateRaw.proactive === 'object' ? stateRaw.proactive : null;
    const proactiveEnabled =
      cfg && typeof cfg.proactiveEnabled === 'boolean'
        ? cfg.proactiveEnabled
        : (statusRaw && typeof statusRaw.proactiveEnabled === 'boolean'
            ? statusRaw.proactiveEnabled
            : (stPro && typeof stPro.enabled === 'boolean' ? stPro.enabled : true));
    const followupEnabled =
      cfg && typeof cfg.followupEnabled === 'boolean'
        ? cfg.followupEnabled
        : (statusRaw && typeof statusRaw.followupEnabled === 'boolean'
            ? statusRaw.followupEnabled
            : true);
    return { proactiveEnabled, followupEnabled };
  }

  function resolveSchedule(dir) {
    if (!dir) return null;
    const raw = readJsonSafe(path.join(dir, 'schedule-status.json'), null);
    if (raw && typeof raw === 'object') {
      const sw = readScheduleSwitches(dir, raw, null);
      const fu = raw.followup && typeof raw.followup === 'object' ? raw.followup : null;
      const ev = raw.lastEvent && typeof raw.lastEvent === 'object' ? raw.lastEvent : null;
      const rawHistory = Array.isArray(raw.history)
        ? raw.history
          .filter((item) => item && typeof item === 'object' && item.kind)
          .slice(-12)
          .map((item) => ({
            at: String(item.at || ''),
            kind: String(item.kind || ''),
            channelName: String(item.channelName || ''),
            detail: String(item.detail || ''),
          }))
        : [];
      const history = rawHistory.length
        ? rawHistory
        : (ev && ev.kind ? [{
            at: String(ev.at || ''),
            kind: String(ev.kind || ''),
            channelName: String(ev.channelName || ''),
            detail: String(ev.detail || ''),
          }] : []);
      return {
        proactiveEnabled: sw.proactiveEnabled,
        followupEnabled: sw.followupEnabled,
        pauseMode: String(raw.pauseMode || ''),
        pausedUntil: String(raw.pausedUntil || ''),
        proactiveNextAt: sw.proactiveEnabled ? String(raw.proactiveNextAt || '') : '',
        proactiveSent: Number(raw.proactiveSent) || 0,
        activeCheck: String(raw.activeCheck || ''),
        followupFireAt: sw.followupEnabled ? String((fu && fu.fireAt) || '') : '',
        followupSource: String((fu && fu.source) || ''),
        followupChannel: String((fu && fu.channelName) || ''),
        followupSent: Number((fu && fu.sent) || raw.followupSent) || 0,
        lastEventKind: String((ev && ev.kind) || ''),
        lastEventAt: String((ev && ev.at) || ''),
        lastEventDetail: String((ev && ev.detail) || ''),
        history,
      };
    }
    const st = readJsonSafe(path.join(dir, 'state.json'), null);
    const p = st && st.proactive && typeof st.proactive === 'object' ? st.proactive : null;
    const sw = readScheduleSwitches(dir, null, st);
    return {
      proactiveEnabled: sw.proactiveEnabled,
      followupEnabled: sw.followupEnabled,
      pauseMode: String((p && p.pauseMode) || ''),
      pausedUntil: String((p && p.pausedUntil) || ''),
      proactiveNextAt: sw.proactiveEnabled ? String((p && p.nextCheckAt) || '') : '',
      proactiveSent: Number(p && p.consecutiveSent) || 0,
      activeCheck: '',
      followupFireAt: '',
      followupSource: '',
      followupChannel: '',
      followupSent: 0,
      lastEventKind: '',
      lastEventAt: '',
      lastEventDetail: '',
      history: [],
    };
  }

  function resolveUsage(dir) {
    if (!dir) return null;
    const raw = readJsonSafe(path.join(dir, 'usage-stats.json'), null);
    if (!raw || typeof raw !== 'object') return null;
    const win = raw.window && typeof raw.window === 'object' ? raw.window : {};
    const normEntry = (item) => {
      if (!item || typeof item !== 'object') return null;
      return {
        at: String(item.at || ''),
        kind: String(item.kind || '日常'),
        channelName: String(item.channelName || ''),
        model: String(item.model || ''),
        inputTokens: Math.max(0, Number(item.inputTokens) || 0),
        cacheReadTokens: Math.max(0, Number(item.cacheReadTokens) || 0),
        outputTokens: Math.max(0, Number(item.outputTokens) || 0),
        thinkingTokens: Math.max(0, Number(item.thinkingTokens) || 0),
        totalTokens: Math.max(0, Number(item.totalTokens) || 0),
        hitPct: Math.max(0, Math.min(100, Math.round(Number(item.hitPct) || 0))),
        isNewWindow: Boolean(item.isNewWindow),
      };
    };
    const history = Array.isArray(raw.history)
      ? raw.history.map(normEntry).filter(Boolean).slice(-30)
      : [];
    const lastTurn = normEntry(raw.lastTurn) || history[history.length - 1] || null;

    const ov = raw.overall && typeof raw.overall === 'object' ? raw.overall : null;
    let overallTurns = 0;
    let overallInput = 0;
    let overallCacheRead = 0;
    let overallOutput = 0;
    let overallThinking = 0;
    let overallTotal = 0;
    let overallAvgHitPct = 0;
    if (ov) {
      overallTurns = Math.max(0, Number(ov.turns) || 0);
      overallInput = Math.max(0, Number(ov.inputTokens) || 0);
      overallCacheRead = Math.max(0, Number(ov.cacheReadTokens) || 0);
      overallOutput = Math.max(0, Number(ov.outputTokens) || 0);
      overallThinking = Math.max(0, Number(ov.thinkingTokens) || 0);
      overallTotal = Math.max(0, Number(ov.totalTokens) || 0);
      const denom = overallInput + overallCacheRead;
      overallAvgHitPct = Number.isFinite(Number(ov.avgHitPct))
        ? Math.max(0, Math.min(100, Math.round(Number(ov.avgHitPct))))
        : (denom > 0 ? Math.min(100, Math.round((overallCacheRead / denom) * 100)) : 0);
    } else {
      for (const h of history) {
        overallTurns++;
        overallInput += h.inputTokens;
        overallCacheRead += h.cacheReadTokens;
        overallOutput += h.outputTokens;
        overallThinking += h.thinkingTokens;
        overallTotal += h.totalTokens;
      }
      const denom = overallInput + overallCacheRead;
      overallAvgHitPct = denom > 0 ? Math.min(100, Math.round((overallCacheRead / denom) * 100)) : 0;
    }

    return {
      windowTurns: Math.max(0, Number(win.turns) || 0),
      avgHitPct: Math.max(0, Math.min(100, Math.round(Number(win.avgHitPct) || 0))),
      windowInput: Math.max(0, Number(win.inputTokens) || 0),
      windowCacheRead: Math.max(0, Number(win.cacheReadTokens) || 0),
      windowOutput: Math.max(0, Number(win.outputTokens) || 0),
      windowThinking: Math.max(0, Number(win.thinkingTokens) || 0),
      windowTotal: Math.max(0, Number(win.totalTokens) || 0),
      overallTurns,
      overallAvgHitPct,
      overallInput,
      overallCacheRead,
      overallOutput,
      overallThinking,
      overallTotal,
      lastTurn,
      history,
    };
  }

  function snapshot() {
    const configured = isValidBotDir(botDir);
    const info = configured ? resolveChannels(botDir) : { botTag: '', guildName: '', defaultMode: 'ignore', channels: [] };
    const schedule = configured ? resolveSchedule(botDir) : null;
    const usage = configured ? resolveUsage(botDir) : null;
    const counts = { reply: 0, mention: 0, ignore: 0, special: 0 };
    for (const ch of info.channels) {
      if (ch.mode === 'reply') counts.reply++;
      else if (ch.mode === 'mention') counts.mention++;
      else if (ch.mode === 'ignore') counts.ignore++;
      else counts.special++;
    }
    return {
      configured,
      botDir,
      dirLabel: botDir ? path.basename(path.dirname(botDir)) + '/' + path.basename(botDir) : '',
      running: configured && running,
      online: configured && online,
      botTag: info.botTag,
      guildName: info.guildName,
      defaultMode: info.defaultMode,
      channels: info.channels,
      counts,
      schedule,
      usage,
    };
  }

  function emit() {
    const win = getWin && getWin();
    if (win && !win.isDestroyed()) {
      win.webContents.send('bot:state', snapshot());
    }
  }

  async function checkRunning() {
    if (!isValidBotDir(botDir) || process.platform !== 'win32') {
      running = false;
      online = false;
      return snapshot();
    }
    const script = [
      '$d = $env:BOT_DIR_MATCH.ToLower()',
      '$procs = Get-CimInstance Win32_Process -Filter "Name=\'node.exe\'" -ErrorAction SilentlyContinue',
      '$svc = 0; $idx = 0',
      'foreach ($p in $procs) {',
      '  $cmd = [string]$p.CommandLine',
      '  if (-not $cmd) { continue }',
      '  $low = $cmd.ToLower()',
      '  if ($low.Contains($d)) {',
      '    if ($low.Contains("service.mjs")) { $svc = 1 }',
      '    if ($low.Contains("index.mjs")) { $idx = 1 }',
      '  }',
      '}',
      'Write-Output "$svc,$idx"',
    ].join('; ');
    const r = await runPs(script, { BOT_DIR_MATCH: botDir });
    if (r.ok && r.stdout) {
      const [s, i] = r.stdout.split(',');
      running = s === '1' || i === '1';
      online = i === '1';
    }
    emit();
    return snapshot();
  }

  function clearFollowupRefreshes() {
    for (const t of refreshTimers) clearTimeout(t);
    refreshTimers = [];
  }

  function scheduleStartupChecks() {
    clearFollowupRefreshes();
    for (const ms of [1800, 5500, 11000]) {
      refreshTimers.push(setTimeout(() => { checkRunning().catch(() => {}); }, ms));
    }
  }

  async function stopBot() {
    if (!isValidBotDir(botDir)) return { ok: false, msg: '先选好机器人目录', state: snapshot() };
    if (busy) return { ok: false, msg: '正在切状态，稍等一下', state: snapshot() };
    busy = true;
    clearFollowupRefreshes();
    try {
      if (process.platform === 'win32') {
        const script = [
          '$d = $env:BOT_DIR_MATCH.ToLower()',
          'Get-ScheduledTask -ErrorAction SilentlyContinue | Where-Object { $_.State -eq "Running" } | ForEach-Object {',
          '  $hit = $false',
          '  foreach ($a in $_.Actions) {',
          '    $txt = (([string]$a.Execute) + " " + ([string]$a.Arguments) + " " + ([string]$a.WorkingDirectory)).ToLower()',
          '    if ($txt.Contains($d)) { $hit = $true }',
          '  }',
          '  if ($hit) { Stop-ScheduledTask -TaskName $_.TaskName -ErrorAction SilentlyContinue }',
          '}',
          '$procs = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue',
          'foreach ($p in $procs) {',
          '  $cmd = [string]$p.CommandLine',
          '  if (-not $cmd) { continue }',
          '  $low = $cmd.ToLower()',
          '  if ($low.Contains($d) -and ($low.Contains("service.mjs") -or $low.Contains("start-hidden.vbs"))) {',
          '    Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue',
          '  }',
          '}',
          '$procs = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue',
          'foreach ($p in $procs) {',
          '  $cmd = [string]$p.CommandLine',
          '  if (-not $cmd) { continue }',
          '  $low = $cmd.ToLower()',
          '  if ($low.Contains($d) -and ($low.Contains("index.mjs") -or $low.Contains("keepalive.ps1"))) {',
          '    Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue',
          '  }',
          '}',
        ].join('; ');
        await runPs(script, { BOT_DIR_MATCH: botDir });
      }
      await new Promise((r) => setTimeout(r, 450));
      const st = await checkRunning();
      return { ok: !st.running, msg: st.running ? '还没停干净，再试一次' : '', state: st };
    } finally {
      busy = false;
    }
  }

  async function startBot() {
    if (!isValidBotDir(botDir)) return { ok: false, msg: '先选好机器人目录', state: snapshot() };
    if (busy) return { ok: false, msg: '正在切状态，稍等一下', state: snapshot() };
    busy = true;
    try {
      const cur = await checkRunning();
      if (cur.running) return { ok: true, msg: '', state: cur };
      const vbsPath = path.join(botDir, 'start-hidden.vbs');
      if (process.platform === 'win32' && fs.existsSync(vbsPath)) {
        const child = spawn('wscript.exe', ['//B', vbsPath], {
          cwd: botDir,
          detached: true,
          windowsHide: true,
          stdio: 'ignore',
        });
        child.unref();
      } else {
        const entry = fs.existsSync(path.join(botDir, 'src', 'service.mjs'))
          ? path.join(botDir, 'src', 'service.mjs')
          : path.join(botDir, 'src', 'index.mjs');
        const child = spawn('node', [entry], {
          cwd: botDir,
          detached: true,
          windowsHide: true,
          stdio: 'ignore',
        });
        child.unref();
      }
      await new Promise((r) => setTimeout(r, 1200));
      const st = await checkRunning();
      scheduleStartupChecks();
      return { ok: true, msg: '', state: st };
    } catch {
      return { ok: false, msg: '启动没成功，检查目录是否正确', state: snapshot() };
    } finally {
      busy = false;
    }
  }

  async function restartBot() {
    if (!isValidBotDir(botDir)) return { ok: false, msg: '先选好机器人目录', state: snapshot() };
    const stopped = await stopBot();
    if (!stopped.ok && stopped.state && stopped.state.running) return stopped;
    return startBot();
  }

  function setChannelMode(channelId, channelName, mode) {
    if (!isValidBotDir(botDir)) return { ok: false, msg: '先选好机器人目录', state: snapshot() };
    if (!VALID_MODES.has(mode)) return { ok: false, msg: '无效模式', state: snapshot() };
    const rulesPath = path.join(botDir, 'channel-rules.json');
    const rules = normalizeRules(readJsonSafe(rulesPath, {}));
    const id = String(channelId || '').trim();
    const name = String(channelName || '').trim();
    if (id) {
      rules.byId[id] = mode;
      if (name && rules.byName[name]) delete rules.byName[name];
    } else if (name) {
      rules.byName[name] = mode;
    } else {
      return { ok: false, msg: '缺少频道标识', state: snapshot() };
    }
    try {
      writeJsonAtomic(rulesPath, rules);
      emit();
      return { ok: true, msg: '', state: snapshot() };
    } catch {
      return { ok: false, msg: '写入规则失败', state: snapshot() };
    }
  }

  function setDefaultMode(mode) {
    if (!isValidBotDir(botDir)) return { ok: false, msg: '先选好机器人目录', state: snapshot() };
    if (!VALID_DEFAULTS.has(mode)) return { ok: false, msg: '无效默认模式', state: snapshot() };
    const rulesPath = path.join(botDir, 'channel-rules.json');
    const rules = normalizeRules(readJsonSafe(rulesPath, {}));
    rules.defaultMode = mode;
    try {
      writeJsonAtomic(rulesPath, rules);
      emit();
      return { ok: true, msg: '', state: snapshot() };
    } catch {
      return { ok: false, msg: '写入规则失败', state: snapshot() };
    }
  }

  function setScheduleSwitch(patch) {
    if (!isValidBotDir(botDir)) return { ok: false, msg: '先选好机器人目录', state: snapshot() };
    const statusRaw = readJsonSafe(path.join(botDir, 'schedule-status.json'), null);
    const stateRaw = statusRaw ? null : readJsonSafe(path.join(botDir, 'state.json'), null);
    const cur = readScheduleSwitches(botDir, statusRaw, stateRaw);
    const next = {
      proactiveEnabled:
        patch && typeof patch.proactiveEnabled === 'boolean' ? patch.proactiveEnabled : cur.proactiveEnabled,
      followupEnabled:
        patch && typeof patch.followupEnabled === 'boolean' ? patch.followupEnabled : cur.followupEnabled,
      updatedAt: new Date().toISOString(),
    };
    try {
      writeJsonAtomic(path.join(botDir, 'schedule-config.json'), next);
      emit();
      return { ok: true, msg: '', state: snapshot() };
    } catch {
      return { ok: false, msg: '写入开关失败', state: snapshot() };
    }
  }

  async function setBotDir(dir) {
    const clean = normalizeBotDir(dir);
    if (!isValidBotDir(clean)) {
      return { ok: false, msg: '这个文件夹里没找到机器人程序', state: snapshot() };
    }
    botDir = clean;
    saveConfig();
    startWatchDir();
    const st = await checkRunning();
    return { ok: true, msg: '', state: st };
  }

  function start() {
    loadConfig();
    startWatchDir();
    checkRunning().catch(() => {});
    pollTimer = setInterval(() => { checkRunning().catch(() => {}); }, POLL_MS);
  }

  function dispose() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = null;
    stopWatchDir();
    clearFollowupRefreshes();
  }

  return {
    start,
    dispose,
    snapshot,
    checkRunning,
    startBot,
    stopBot,
    restartBot,
    setChannelMode,
    setDefaultMode,
    setScheduleSwitch,
    setBotDir,
  };
}

module.exports = { createBotManager };
