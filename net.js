// 本地代理状态调度，自动防漏拦截，计划任务提权拉起与配置持久化。
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const probe = require('./net_probe');
const { TASK_NAME, APPLY_PS1, ensureGuardFiles, writeInstallScript } = require('./net_guard_ps');

const {
  countryName, runFile, detectProxyKind, friendlyProxyName, parseProxyAddr,
  readWindowsSystemProxy, readV2rayNLocalAddr, resolveClashVergeConfigDir,
  readClashVergeLocalAddr, readProxyLocalAddr, syncProxyTunConfig,
  detectTunAdapter, isProxyProcessRunning, isClashVergeServiceRunning,
  detectInstalledProxies, detectProxyExe, detectTargets, detectProxyAllowList,
  probeActiveProxy, fetchExitGeo,
} = probe;

const POLL_PORT_MS = 8000;
const POLL_GEO_MS = 45000;

function readJsonFile(p) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
}

async function waitForGuardState(stateFile, reqId) {
  for (let i = 0; i < 60; i++) {
    await new Promise((res) => setTimeout(res, 150));
    const st = readJsonFile(stateFile);
    if (st && st.reqId === reqId) return st;
  }
  return null;
}

async function stopProxyForRestart(exePath) {
  const baseName = path.basename(exePath);
  await runFile('taskkill', ['/IM', baseName]);
  await new Promise((res) => setTimeout(res, 1200));
  if (await isProxyProcessRunning(exePath)) {
    await runFile('taskkill', ['/IM', baseName, '/F']);
    await new Promise((res) => setTimeout(res, 500));
  }
  syncProxyTunConfig(exePath, true);
}

function createNetGuard(app, getWin) {
  const userData = () => app.getPath('userData');
  const cfgPath = () => path.join(userData(), 'net.json');
  // 助手脚本放在纯英文目录，让系统计划任务稳定读取。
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
    const raw = readJsonFile(cfgPath()) || {};
    const next = { ...defaultCfg, ...raw };
    if (!next.proxyExe) {
      const autoExe = detectProxyExe();
      if (autoExe) next.proxyExe = autoExe;
    }
    return next;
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
    tunConflict: false,
    activeAddr: '',
    activeProxyName: '',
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
    const dir = guardDir();
    const applyPath = ensureGuardFiles(dir);
    const installPath = writeInstallScript(dir, applyPath, process.env.USERNAME || '');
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
      const dir = guardDir();
      const applyPath = ensureGuardFiles(dir);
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
        const st = await waitForGuardState(stateFile, reqId);
        if (st) {
          state.blocked = !!st.blocked;
          emit();
          return st.ok ? { ok: true, state: snapshot() } : { ok: false, msg: st.error || '防火墙规则没生效', state: snapshot() };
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
      ensureGuardFiles(dir);
      const reqId = `launch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const clashCfgDir = detectProxyKind(exePath) === 'clash-verge' ? resolveClashVergeConfigDir(exePath) : '';
      const payload = {
        reqId,
        action: 'launch',
        exe: exePath,
        cwd: path.dirname(exePath),
        restart: !!restart,
        wantTun: !!wantTun,
        clashCfgPath: clashCfgDir ? path.join(clashCfgDir, 'verge.yaml') : '',
      };
      fs.writeFileSync(path.join(dir, 'cmd.json'), JSON.stringify(payload, null, 2), 'utf8');
      const r = await runFile('schtasks', ['/Run', '/TN', TASK_NAME]);
      if (!r.ok) return { ok: false, msg: '管理员助手没拉起来' };
      const st = await waitForGuardState(path.join(dir, 'launch-state.json'), reqId);
      if (st) return st.ok ? { ok: true } : { ok: false, msg: st.error || '提权拉起失败' };
      return { ok: false, msg: '提权拉起超时' };
    });
  }

  // 按优先级汇总候选代理端口。
  async function collectProxyCandidates() {
    const manual = parseProxyAddr(cfg.proxyUrl);
    if (manual) {
      return [{ ...manual, proxyName: friendlyProxyName(cfg.proxyExe), systemOn: true }];
    }

    const installed = detectInstalledProxies();
    const knownByKey = new Map();
    const registerKnown = (exePath, kind, name) => {
      const addr = readProxyLocalAddr(exePath);
      if (!addr) return null;
      const key = `${addr.host}:${addr.port}`;
      const info = { ...addr, proxyKind: kind, proxyName: name, exe: exePath };
      if (!knownByKey.has(key)) knownByKey.set(key, info);
      return info;
    };

    const cfgKind = detectProxyKind(cfg.proxyExe);
    const cfgInfo = cfg.proxyExe ? registerKnown(cfg.proxyExe, cfgKind, friendlyProxyName(cfg.proxyExe, cfgKind)) : null;
    const otherInfos = [];
    for (const p of installed) {
      const info = registerKnown(p.exe, p.kind, p.name);
      if (info && (!cfgInfo || info.host !== cfgInfo.host || info.port !== cfgInfo.port)) {
        otherInfos.push(info);
      }
    }
    const clashFallback = readClashVergeLocalAddr('');
    if (clashFallback) {
      const key = `${clashFallback.host}:${clashFallback.port}`;
      if (!knownByKey.has(key)) {
        const info = { ...clashFallback, proxyKind: 'clash-verge', proxyName: 'Clash Verge', exe: '' };
        knownByKey.set(key, info);
        otherInfos.push(info);
      }
    }

    const list = [];
    const seen = new Set();
    const push = (item) => {
      if (!item || !item.host || !item.port) return;
      const key = `${item.host}:${item.port}`;
      if (seen.has(key)) return;
      seen.add(key);
      list.push(item);
    };
    const pushAddr = (addr, systemOn) => {
      if (!addr) return;
      const match = knownByKey.get(`${addr.host}:${addr.port}`);
      push({
        ...addr,
        proxyKind: match ? match.proxyKind : 'other',
        proxyName: match ? match.proxyName : friendlyProxyName(cfg.proxyExe),
        exe: match ? match.exe : '',
        systemOn,
      });
    };

    const sys = await readWindowsSystemProxy();
    if (sys.enabled) pushAddr(sys.addr, true);

    const prevActive = parseProxyAddr(state.activeAddr);
    if (prevActive) {
      const match = knownByKey.get(`${prevActive.host}:${prevActive.port}`);
      if (match) push({ ...match, systemOn: false });
    }

    if (cfgInfo) push({ ...cfgInfo, systemOn: false });
    for (const info of otherInfos) push({ ...info, systemOn: false });
    if (!sys.enabled) pushAddr(sys.addr, false);
    pushAddr(parseProxyAddr(cfg.lastAddr), false);

    return list;
  }

  async function findOtherRunningProxy(targetExe) {
    const targetKey = String(targetExe || '').toLowerCase();
    for (const p of detectInstalledProxies()) {
      if (p.exe.toLowerCase() === targetKey) continue;
      if (await isProxyProcessRunning(p.exe)) return p;
    }
    return null;
  }

  function computeHeart() {
    if (state.blocked || !state.proxyUp) return 'alert';
    if (cfg.expectedCountry && state.country && state.country !== cfg.expectedCountry) return 'drift';
    return 'normal';
  }

  function snapshot() {
    const fallbackName = friendlyProxyName(cfg.proxyExe);
    return {
      heart: computeHeart(),
      proxyUp: state.proxyUp,
      tunUp: state.tunUp,
      tunName: state.tunName,
      tunConflict: state.tunConflict,
      proxyName: state.activeProxyName || fallbackName,
      activeProxyName: state.activeProxyName,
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
      state.tunConflict = tun.conflict;

      const candidates = await collectProxyCandidates();
      let active = await probeActiveProxy(candidates);

      if (!active) {
        state.failStreak++;
        // 首次断连复测一次，避开切节点或换代理时的短暂抖动。
        if (state.failStreak === 1 && candidates.length > 0) {
          await new Promise((r) => setTimeout(r, 1200));
          active = await probeActiveProxy(await collectProxyCandidates());
          if (active) state.failStreak = 0;
        }
      } else {
        state.failStreak = 0;
      }

      if (!active) {
        state.proxyUp = false;
        state.activeProxyName = '';
        if (cfg.killSwitch && !state.blocked && state.guardInstalled) {
          const res = await applyFirewall('block', false, true);
          if (res.ok) state.autoBlocked = true;
        }
        emit();
        return snapshot();
      }

      const nextAddrText = `${active.host}:${active.port}`;
      const addrChanged = state.activeAddr !== nextAddrText;
      state.activeAddr = nextAddrText;
      state.activeProxyName = active.proxyName || friendlyProxyName(cfg.proxyExe);
      if (cfg.lastAddr !== nextAddrText) {
        cfg.lastAddr = nextAddrText;
        saveCfg(cfg);
      }

      const wasDown = !state.proxyUp;
      state.proxyUp = true;

      const needGeo = forceGeo || wasDown || addrChanged || !state.ip || (Date.now() - state.lastGeoAt >= POLL_GEO_MS);
      if (needGeo) {
        const geo = await fetchExitGeo(active.host, active.port);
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
          // 代理连通恢复后，自动解除掉线触发的防漏拦截。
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

  // 拉起代理程序，支持 v2rayN 与 Clash Verge 且避开双 TUN 冲突。
  async function launchProxy(opts = {}) {
    const fromAuto = !!(opts && opts.fromAuto);
    if (!cfg.proxyExe) cfg.proxyExe = detectProxyExe();
    if (!cfg.proxyExe || !fs.existsSync(cfg.proxyExe)) {
      return { ok: false, msg: '还没找到代理程序，去程序与授权里选一下', state: snapshot() };
    }

    const wantTun = cfg.autoTun !== false;
    const kind = detectProxyKind(cfg.proxyExe);
    const running = await isProxyProcessRunning(cfg.proxyExe);
    const tun = detectTunAdapter();
    state.tunUp = tun.up;
    state.tunName = tun.name;
    state.tunConflict = tun.conflict;

    if (!running) {
      const other = await findOtherRunningProxy(cfg.proxyExe);
      if (other) {
        if (fromAuto) {
          setTimeout(() => checkNow(true).catch(() => {}), 800);
          return { ok: true, alreadyRunning: true, state: snapshot() };
        }
        return { ok: false, msg: `${other.name} 正在运行，先关掉它再拉起，免得两个 TUN 打架`, state: snapshot() };
      }
    }

    const needRestartForTun = running && wantTun && !tun.up && !fromAuto;
    if (running && !needRestartForTun) {
      setTimeout(() => checkNow(true).catch(() => {}), 800);
      return { ok: true, alreadyRunning: true, state: snapshot() };
    }

    if (!running) syncProxyTunConfig(cfg.proxyExe, wantTun);

    const exeEsc = cfg.proxyExe.replace(/'/g, "''");
    const cwdEsc = path.dirname(cfg.proxyExe).replace(/'/g, "''");
    const clashServiceUp = kind === 'clash-verge' && await isClashVergeServiceRunning();

    // Clash Verge 已装系统服务时平权启动主界面，由服务接管 TUN。
    if (wantTun && process.platform === 'win32' && !clashServiceUp) {
      await checkGuardInstalled();
      if (state.guardInstalled) {
        const res = await launchViaGuardTask(cfg.proxyExe, needRestartForTun, wantTun);
        if (res.ok) {
          setTimeout(() => checkNow(true).catch(() => {}), 4500);
          return { ok: true, elevated: true, state: snapshot() };
        }
      }
      if (!fromAuto) {
        if (needRestartForTun) await stopProxyForRestart(cfg.proxyExe);
        const r = await runFile('powershell', [
          '-NoProfile', '-WindowStyle', 'Hidden', '-Command',
          `Start-Process -FilePath '${exeEsc}' -WorkingDirectory '${cwdEsc}' -Verb RunAs`,
        ], { timeout: 25000 });
        if (!r.ok) return { ok: false, msg: '取消了管理员授权，TUN 没法拉起', state: snapshot() };
        setTimeout(() => checkNow(true).catch(() => {}), 4500);
        return { ok: true, elevated: true, state: snapshot() };
      }
    }

    if (needRestartForTun) await stopProxyForRestart(cfg.proxyExe);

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
      if (!running) syncProxyTunConfig(cfg.proxyExe, cfg.autoTun);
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
    const candidates = await collectProxyCandidates();
    const active = await probeActiveProxy(candidates);
    const running = cfg.proxyExe ? await isProxyProcessRunning(cfg.proxyExe) : false;
    if (!active && !running && cfg.autoLaunch && cfg.proxyExe && fs.existsSync(cfg.proxyExe)) {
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
        const dir = guardDir();
        ensureGuardFiles(dir);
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
  detectProxyKind,
  detectInstalledProxies,
  detectProxyExe,
  detectProxyAllowList,
  detectTargets,
  detectTunAdapter,
  readV2rayNLocalAddr,
  readClashVergeLocalAddr,
  APPLY_PS1,
};
