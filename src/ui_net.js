// 代理监控主页和开机启动，断网防漏，程序与授权三个二级设置页。
(() => {
  const desk = window.desk;
  const ui = Nest.ui;
  const $ = (id) => document.getElementById(id);

  const bNet = $('bNet');
  const net = $('net');
  const netBoot = $('netBoot');
  const netGuard = $('netGuard');
  const netSetup = $('netSetup');
  const netHead = $('netHead');
  const netTunTag = $('netTunTag');

  const nBoot = $('nBoot'), nBootT = $('nBootT'), nBootS = $('nBootS');
  const nGuard = $('nGuard'), nGuardT = $('nGuardT'), nGuardS = $('nGuardS');
  const nLock = $('nLock'), nLockT = $('nLockT'), nLockS = $('nLockS');
  const nSetup = $('nSetup'), nSetupT = $('nSetupT'), nSetupS = $('nSetupS');
  const nRefresh = $('nRefresh'), nLaunch = $('nLaunch'), nKill = $('nKill');

  const nbTag = $('nbTag'), nbAuto = $('nbAuto'), nbAutoT = $('nbAutoT'), nbAutoS = $('nbAutoS');
  const nbTun = $('nbTun'), nbTunT = $('nbTunT'), nbTunS = $('nbTunS'), nbBack = $('nbBack');

  const ngTag = $('ngTag'), ngSwitch = $('ngSwitch'), ngSwitchT = $('ngSwitchT'), ngSwitchS = $('ngSwitchS');
  const ngMode = $('ngMode'), ngModeT = $('ngModeT'), ngModeS = $('ngModeS'), ngBack = $('ngBack');

  const nsExe = $('nsExe'), nsPick = $('nsPick'), nsAuth = $('nsAuth');
  const nsAuthT = $('nsAuthT'), nsAuthS = $('nsAuthS'), nsBack = $('nsBack');

  let lastNet = null;
  let netAuthBusy = false;

  ui.registerGroup(bNet, [net, netBoot, netGuard, netSetup]);

  function shortExe(p) {
    if (!p) return '未找到';
    const parts = String(p).split(/[\\/]/);
    return parts[parts.length - 1] || p;
  }

  function netBoxTip(st) {
    if (!st) return '正在查梯子和出口在哪边。';
    if (st.blocked) {
      return st.mode === 'global'
        ? '全电脑的网先按住了，防裸连，点底下恢复就松开。'
        : '先帮你把 Antigravity，Discord，Chrome 和 Edge 按住了，防裸连，点底下恢复就松开。';
    }
    if (!st.proxyUp) {
      return st.guardInstalled
        ? '梯子断着，点底下拉起，或者点断网先按住。'
        : '梯子断着，去程序与授权放行一次，以后断梯子我这边直接帮你按住。';
    }
    const place = st.countryName || st.country || '未知地区';
    const proxyLabel = st.activeProxyName || st.proxyName || '梯子';
    const tunPart = st.tunConflict
      ? '两个 TUN 同时开着会打架，先关掉一个代理'
      : (st.tunUp ? 'TUN 开着' : 'TUN 还没开');
    if (st.heart === 'drift') {
      return `现在用${proxyLabel}连在${place}，跑偏出锁着的${st.expectedName || st.expectedCountry}了，${tunPart}。`;
    }
    return `${proxyLabel}连在${place}，${tunPart}。`;
  }

  ui.registerTips({
    netBox: () => netBoxTip(lastNet),
    nBoot: '开机自动拉梯子和开 TUN 都在里头设。',
    nGuard: '梯子突然断了要不要自动按住网，还有拦哪些软件。',
    nLock: () => (lastNet && lastNet.expectedCountry
      ? `现在盯着${lastNet.expectedName || lastNet.expectedCountry}，跑去别的地区墙上爱心就变蓝，点一下取消。`
      : '现在不限地区，点一下就能把当前连着的国家锁住。'),
    nSetup: () => (lastNet && lastNet.guardInstalled
      ? '梯子软件路径和免弹窗授权都在里头。'
      : '还没放行管理员授权，进去点一次，以后防漏和开 TUN 都不弹窗。'),
    nRefresh: '马上重新查一遍梯子和地区。',
    nLaunch: () => (lastNet && lastNet.proxyUp && !lastNet.tunUp && lastNet.config && lastNet.config.autoTun !== false
      ? '梯子开着但 TUN 没起来，点一下直接带 TUN 重开。'
      : '梯子没开就点这拉起，开着 TUN 开关会免弹窗一起带上。'),
    nKill: () => (lastNet && lastNet.blocked
      ? '正按着防裸连呢，点一下松开就能上网。'
      : lastNet && lastNet.mode === 'global'
        ? '应急把全电脑网先按住，连 QQ 也会停，平时别乱点。'
        : '应急先按住 Antigravity，Discord，Chrome 和 Edge，QQ 不断，平时不用碰。'),
    nbHeadRow: '开机打开小窝时怎么帮你拉梯子，在这定。',
    nbAuto: '亮着时开小窝顺手帮你把没开的梯子拉起来。',
    nbTun: '亮着时开机顺手免弹窗把 TUN 打开，关了就只开普通代理。',
    nbBack: '回代理主页。',
    ngHeadRow: '梯子突然崩掉时要不要自动按住网防裸连。',
    ngSwitch: '亮着时梯子一断就自动按住网，连回来自己松开。',
    ngMode: () => (lastNet && lastNet.mode === 'global'
      ? '全局会在梯子断时全电脑停网，连 QQ 也停，点一下切回精准。'
      : '精准只在梯子断时停 Antigravity，Discord，Chrome 和 Edge，QQ 不断，点一下切全局。'),
    ngBack: '回代理主页。',
    nsExeRow: '开机默认拉起的梯子，平时 v2rayN 和 Clash Verge 我都会盯着，想换默认再选档。',
    nsPick: '开机默认拉起的梯子，平时 v2rayN 和 Clash Verge 我都会盯着，想换默认再选档。',
    nsAuth: () => (lastNet && lastNet.guardInstalled
      ? '早就放行好了，以后防漏和开 TUN 都不会弹确认框。'
      : '点一下同意一次授权，省得以后老弹确认框。'),
    nsBack: '回代理主页。',
  });

  function renderNetState(st) {
    if (!st) return;
    lastNet = st;
    const cfg = st.config || {};
    const autoLaunch = cfg.autoLaunch !== false;
    const autoTun = cfg.autoTun !== false;
    const killSwitch = st.killSwitch !== false;
    const isGlobal = st.mode === 'global';
    const authed = !!st.guardInstalled;
    const heart = st.heart || 'normal';

    Nest.room.setHeartState(heart);
    ui.setNetAlert(heart === 'alert');

    netHead.className = 'botStatus' + (heart === 'drift' ? ' drift' : heart === 'alert' ? ' alert' : '');
    if (st.blocked) {
      netHead.textContent = st.proxyUp ? '手动暂停中  防裸连' : '梯子断了  防裸连';
    } else if (heart === 'alert') {
      netHead.textContent = '梯子断了  小心裸连';
    } else if (heart === 'drift') {
      netHead.textContent = `${st.countryName || st.country || '地区变了'}  偏离${st.expectedName || st.expectedCountry}`;
    } else {
      const place = st.countryName || st.country || (st.proxyUp ? '梯子连着' : '正在查梯子');
      netHead.textContent = st.ip ? `${place}  ${st.ip}` : place;
    }

    if (st.blocked) ui.setTag(netTunTag, '防漏中', 'alert');
    else if (st.tunConflict) ui.setTag(netTunTag, 'TUN冲突', 'alert');
    else if (st.tunUp) ui.setTag(netTunTag, 'TUN已开');
    else ui.setTag(netTunTag, 'TUN未开', 'dim');

    // 主页四块分区格。
    ui.setTile(nBootT, nBootS, {
      titleCls: autoLaunch ? 'gold' : '',
      sub: !autoLaunch
        ? '未开自启'
        : autoTun
          ? (authed ? '梯子开  TUN开' : '梯子开  TUN待授权')
          : '只开梯子  不开TUN',
      subCls: autoLaunch && autoTun ? (authed ? 'gold' : 'alert') : '',
    });

    const modeName = isGlobal ? '全局' : '精准';
    ui.setTile(nGuardT, nGuardS, {
      titleCls: st.blocked ? 'alert' : killSwitch ? 'gold' : '',
      sub: st.blocked ? `${modeName}拦截中` : killSwitch ? `${modeName}防漏已开` : '防漏未开',
      subCls: st.blocked ? 'alert' : '',
    });

    ui.setTile(nLockT, nLockS, {
      titleCls: st.expectedCountry ? 'gold' : '',
      sub: st.expectedCountry ? `盯着 ${st.expectedName || st.expectedCountry}` : '不限地区',
      subCls: st.expectedCountry ? 'sky' : '',
    });

    const appName = st.proxyName || shortExe(cfg.proxyExe).replace(/\.exe$/i, '') || '代理';
    ui.setTile(nSetupT, nSetupS, {
      titleCls: !authed ? 'alert' : '',
      sub: `${appName}  ${authed ? '已放行' : '点去授权'}`,
      subCls: !authed ? 'alert' : '',
    });

    nKill.textContent = st.blocked ? '恢复' : '断网';
    nKill.classList.toggle('warn', !!st.blocked);
    nKill.classList.remove('on');

    // 开机启动二级页。
    ui.setTag(nbTag, authed ? '免弹窗就绪' : '需先授权', authed ? '' : 'alert');
    ui.setTile(nbAutoT, nbAutoS, {
      titleCls: autoLaunch ? 'gold' : '',
      sub: autoLaunch ? '已开 随小窝自启' : '已关 仅手动拉起',
      subCls: autoLaunch ? 'gold' : '',
    });
    ui.setTile(nbTunT, nbTunS, {
      titleCls: autoTun ? 'gold' : '',
      sub: !autoTun ? '已关 普通代理' : authed ? '已开 免弹窗启动' : '已开 需先授权',
      subCls: !autoTun ? '' : authed ? 'gold' : 'alert',
    });

    // 断网防漏二级页。
    ui.setTag(ngTag, st.blocked ? '拦截中' : killSwitch ? '已开启' : '已关闭', st.blocked ? 'alert' : killSwitch ? '' : 'dim');
    ui.setTile(ngSwitchT, ngSwitchS, {
      titleCls: killSwitch ? 'gold' : '',
      sub: killSwitch ? '已开 断梯子护着' : '已关 不拦联网',
      subCls: killSwitch ? 'gold' : '',
    });
    ui.setTile(ngModeT, ngModeS, {
      title: isGlobal ? '全局拦截' : '精准拦截',
      titleCls: isGlobal ? 'gold' : '',
      sub: isGlobal ? '全电脑暂停联网' : 'Discord 与 Chrome 等',
      subCls: isGlobal ? 'sky' : '',
    });

    // 程序与授权二级页。
    nsExe.textContent = shortExe(cfg.proxyExe);
    ui.setTile(nsAuthT, nsAuthS, {
      titleCls: authed ? 'gold' : 'alert',
      sub: netAuthBusy
        ? '正在申请管理员授权'
        : authed
          ? '已放行 断网与开 TUN 免确认'
          : '未授权 点一下放行防漏与开 TUN',
      subCls: netAuthBusy ? 'sky' : authed ? 'gold' : 'alert',
    });

    ui.refreshTip();
  }

  async function saveNetPatch(patch) {
    if (desk && desk.netSaveConfig) {
      const st = await desk.netSaveConfig(patch);
      if (st) renderNetState(st);
      return;
    }
    if (!lastNet) return;
    lastNet.config = { ...(lastNet.config || {}), ...patch };
    if (patch.killSwitch !== undefined) lastNet.killSwitch = !!patch.killSwitch;
    if (patch.killMode !== undefined) lastNet.mode = patch.killMode;
    if (patch.expectedCountry !== undefined) {
      lastNet.expectedCountry = patch.expectedCountry;
      lastNet.expectedName = patch.expectedCountry ? (lastNet.countryName || patch.expectedCountry) : '';
    }
    renderNetState(lastNet);
  }

  function fetchNetState() {
    if (desk && desk.getNetState) desk.getNetState().then(renderNetState).catch(() => {});
  }

  bNet.onclick = () => {
    if (ui.toggleHome(net, [netBoot, netGuard, netSetup])) fetchNetState();
  };
  Nest.onHeartClick = () => {
    ui.showPanel(net);
    fetchNetState();
  };

  nBoot.onclick = () => ui.showPanel(netBoot);
  nGuard.onclick = () => ui.showPanel(netGuard);
  nSetup.onclick = () => ui.showPanel(netSetup);
  nbBack.onclick = () => ui.showPanel(net);
  ngBack.onclick = () => ui.showPanel(net);
  nsBack.onclick = () => ui.showPanel(net);

  nLock.onclick = () => {
    if (!lastNet) return;
    if (lastNet.expectedCountry) {
      saveNetPatch({ expectedCountry: '' });
    } else if (lastNet.country) {
      saveNetPatch({ expectedCountry: lastNet.country });
    } else {
      ui.showNote('先连上梯子刷出当前地区再点锁区，点这里关掉。');
    }
  };
  nbAuto.onclick = () => {
    const cur = !lastNet || !lastNet.config || lastNet.config.autoLaunch !== false;
    saveNetPatch({ autoLaunch: !cur });
  };
  nbTun.onclick = () => {
    const cur = !lastNet || !lastNet.config || lastNet.config.autoTun !== false;
    saveNetPatch({ autoTun: !cur });
  };
  ngSwitch.onclick = () => {
    const cur = !lastNet || lastNet.killSwitch !== false;
    saveNetPatch({ killSwitch: !cur });
  };
  ngMode.onclick = () => {
    const curGlobal = !!(lastNet && lastNet.mode === 'global');
    saveNetPatch({ killMode: curGlobal ? 'targeted' : 'global' });
  };

  nRefresh.onclick = async () => {
    if (!desk || !desk.netRefresh || nRefresh.disabled) return;
    nRefresh.disabled = true;
    nRefresh.textContent = '查着';
    try {
      renderNetState(await desk.netRefresh());
    } catch (e) {
      Nest.log.error(e);
    } finally {
      nRefresh.textContent = '刷新';
      nRefresh.disabled = false;
    }
  };

  nLaunch.onclick = async () => {
    if (!desk || !desk.netLaunch || nLaunch.disabled) return;
    nLaunch.disabled = true;
    nLaunch.textContent = '拉着';
    try {
      const r = await desk.netLaunch();
      if (!r || !r.ok) ui.showNote(`${(r && r.msg) || '拉起失败'}，点这里关掉。`);
      else if (r.alreadyRunning) ui.showNote('梯子已经连着了，点这里关掉。');
      if (r && r.state) renderNetState(r.state);
    } finally {
      nLaunch.textContent = '拉起';
      nLaunch.disabled = false;
    }
  };

  nKill.onclick = async () => {
    if (!desk || !desk.netSetBlock || nKill.disabled) return;
    nKill.disabled = true;
    const wantBlock = !(lastNet && lastNet.blocked);
    try {
      const r = await desk.netSetBlock(wantBlock);
      if (!r || !r.ok) ui.showNote(`${(r && r.msg) || '操作没成功'}，点这里关掉。`);
      if (r && r.state) renderNetState(r.state);
    } finally {
      nKill.disabled = false;
    }
  };

  nsPick.onclick = async () => {
    if (!desk || !desk.netPickExe) return;
    const picked = await desk.netPickExe();
    if (picked) await saveNetPatch({ proxyExe: picked });
  };

  nsAuth.onclick = async () => {
    if (!desk || !desk.netInstallGuard || netAuthBusy) return;
    netAuthBusy = true;
    nsAuth.disabled = true;
    if (lastNet) renderNetState(lastNet);
    try {
      const r = await desk.netInstallGuard();
      if (!r || !r.ok) ui.showNote(`${(r && r.msg) || '授权没完成'}，点这里关掉。`);
      else ui.showNote('授权放行好了，以后防漏和开机开 TUN 都不再弹框，点这里关掉。');
      if (r && r.state) renderNetState(r.state);
    } finally {
      netAuthBusy = false;
      nsAuth.disabled = false;
      if (lastNet) renderNetState(lastNet);
    }
  };

  if (desk) {
    if (desk.onNetState) desk.onNetState(renderNetState);
    fetchNetState();
  } else {
    renderNetState({
      heart: 'normal',
      proxyUp: true,
      tunUp: true,
      tunName: 'singbox_tun',
      proxyName: 'v2rayN',
      ip: '198.51.100.1',
      country: 'US',
      countryName: '美国',
      expectedCountry: 'US',
      expectedName: '美国',
      blocked: false,
      killSwitch: true,
      mode: 'targeted',
      guardInstalled: true,
      config: {
        proxyExe: 'v2rayN.exe',
        autoLaunch: true,
        autoTun: true,
        killSwitch: true,
        killMode: 'targeted',
        expectedCountry: 'US',
      },
    });
  }
})();
