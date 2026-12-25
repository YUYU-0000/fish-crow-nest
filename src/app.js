// 屋里的鼠标手势，拖窗口，左侧工具栏，网络状态卡片，右键菜单，记录纸条，更新进度，以及主循环。
(() => {
  const cvs = document.getElementById('room');
  const stage = document.getElementById('stage');
  const EDGE_ZONE = 12;

  Nest.onEdge = (ev) => {
    const r = cvs.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    return x < EDGE_ZONE || y < EDGE_ZONE || x > r.width - EDGE_ZONE || y > r.height - EDGE_ZONE;
  };

  // 工具栏像素图标矩阵（11x11 扁平奶油风格，与小书本、小木屋同套）
  const ICONS = {
    bNet: {
      rows: [
        '...........',
        '...........',
        '...oooo....',
        '..oFFFFo...',
        '..oFFFFFoo.',
        '.oFFFFFFFFo',
        'oFFFFFFFFFo',
        'oFFFFFFFFFo',
        '.ooooooooo.',
        '...........',
        '...........',
      ],
      pal: { o: '#2a1a10', F: '#f6e7d2' },
    },
    bLog: {
      rows: [
        '..ooooooo..',
        '.oSFFFFFFo.',
        '.oSFFoooFo.',
        '.oSFFFFFFo.',
        '.oSFFoooFo.',
        '.oSFFFFFFo.',
        '.oSFFFFFFo.',
        '.oSFFFFFFo.',
        '.oSoooooFo.',
        '..ooooooo..',
        '...........',
      ],
      pal: { o: '#2a1a10', F: '#f6e7d2', S: '#ffcf4a' },
    },
    bManage: {
      rows: [
        '.....o.....',
        '....oFo....',
        '...oFFFo...',
        '..oFFFFFo..',
        '.oFFFFFFFo.',
        'ooFFFFFFFoo',
        '..oFFFFFo..',
        '..oFFooFo..',
        '..oFFooFo..',
        '..ooooooo..',
        '...........',
      ],
      pal: { o: '#2a1a10', F: '#f6e7d2' },
    },
    bFold: {
      rows: [
        '....o..',
        '...oo..',
        '..oo...',
        '.oo....',
        '..oo...',
        '...oo..',
        '....o..',
      ],
      pal: { o: '#ceb89c' },
    },
  };

  function paintBarIcons() {
    for (const [id, spec] of Object.entries(ICONS)) {
      const el = document.querySelector(`#${id} canvas`);
      if (!el) continue;
      const g = el.getContext('2d');
      g.clearRect(0, 0, el.width, el.height);
      spec.rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const col = spec.pal[row[x]];
          if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
        }
      });
    }
  }
  paintBarIcons();

  // 屋里的鼠标，点中重叠物体时挑中心最近的
  const hand = { x: 0, y: 0, holding: null, trail: [], press: null, pending: null };
  const HOLD_SEC = 0.25, HOLD_MOVE = 2, MAX_V = 260;
  const HOLD = { x0: 10, x1: 110, y0: 3, y1: 66 };
  const clampHold = () => {
    hand.x = Math.max(HOLD.x0, Math.min(HOLD.x1, hand.x));
    hand.y = Math.max(HOLD.y0, Math.min(HOLD.y1, hand.y));
  };

  hand.down = (x, y) => {
    hand.x = x; hand.y = y;
    const dist = (h) => { const c = h.center(); return Math.hypot(c.x - x, c.y - y); };
    const hits = [Nest.shineActs.handle, ...[...Nest.creatures].reverse(), Nest.props.handle].filter((h) => h.hit(x, y));
    const who = hits.reduce((best, h) => (!best || dist(h) < dist(best) ? h : best), null);
    if (!who) { hand.press = { x, y }; return false; }
    hand.pending = { who, x, y, t: Nest.clock };
    return true;
  };
  function grab(who) {
    hand.pending = null;
    hand.holding = who;
    clampHold();
    hand.trail = [{ x: hand.x, y: hand.y, t: Nest.clock }];
    who.pickUp();
  }
  hand.update = () => {
    const p = hand.pending;
    if (p && Nest.clock - p.t >= HOLD_SEC) grab(p.who);
  };
  hand.move = (x, y) => {
    hand.x = x; hand.y = y;
    const p = hand.pending;
    if (p && Math.hypot(x - p.x, y - p.y) >= HOLD_MOVE) grab(p.who);
    if (!hand.holding) return;
    clampHold();
    hand.trail.push({ x, y, t: Nest.clock });
    while (hand.trail.length > 2 && Nest.clock - hand.trail[0].t > 0.1) hand.trail.shift();
  };
  hand.up = () => {
    const p = hand.press;
    hand.press = null;
    if (p && Math.hypot(hand.x - p.x, hand.y - p.y) < 3) Nest.room.click(p.x, p.y);
    if (hand.pending) {
      const w = hand.pending.who;
      if (w.poke) w.poke(); else Nest.acts.poke(w);
      hand.pending = null;
    }
    const who = hand.holding;
    if (!who) return;
    hand.holding = null;
    const a = hand.trail[0], dt = Math.max(0.016, Nest.clock - a.t);
    const clamp = (v) => Math.max(-MAX_V, Math.min(MAX_V, v));
    who.throwAt(hand.x, hand.y - 1, clamp((hand.x - a.x) / dt), clamp((hand.y - a.y) / dt));
  };

  const toCanvas = (ev) => {
    const r = cvs.getBoundingClientRect();
    return [(ev.clientX - r.left) * 120 / r.width, (ev.clientY - r.top) * 90 / r.height];
  };
  const onHotspot = (x, y) =>
    (x >= 12 && x <= 38 && y >= 53 && y <= 63) || (x >= 92 && x <= 111 && y >= 12 && y <= 27);

  let handPointer = null;
  cvs.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || Nest.onEdge(ev) || handPointer !== null) return;
    handPointer = ev.pointerId;
    hand.down(...toCanvas(ev));
    cvs.setPointerCapture(ev.pointerId);
  });
  cvs.addEventListener('pointermove', (ev) => {
    if (handPointer !== null && ev.pointerId !== handPointer) return;
    const [x, y] = toCanvas(ev);
    hand.move(x, y);
    if (handPointer === null) {
      const edge = Nest.onEdge(ev);
      cvs.classList.toggle('edge', edge);
      cvs.classList.toggle('point', !edge && onHotspot(x, y));
    }
  });
  const endHand = (ev) => {
    if (ev.pointerId !== handPointer) return;
    handPointer = null;
    hand.up();
  };
  cvs.addEventListener('pointerup', endHand);
  cvs.addEventListener('pointercancel', endHand);
  Nest.hand = hand;

  // 工具栏、木头卡片和弹窗控制
  const bar = document.getElementById('bar');
  const bNet = document.getElementById('bNet');
  const bLog = document.getElementById('bLog');
  const bManage = document.getElementById('bManage');
  const bFold = document.getElementById('bFold');

  const menu = document.getElementById('menu');
  const manage = document.getElementById('manage');
  const net = document.getElementById('net');
  const netCfg = document.getElementById('netCfg');
  const log = document.getElementById('log');
  const note = document.getElementById('note');
  note.onclick = () => { note.hidden = true; };

  const panels = [manage, net, netCfg, log];
  function syncBarActive() {
    bNet.classList.toggle('on', !net.hidden || !netCfg.hidden);
    bLog.classList.toggle('on', !log.hidden);
    bManage.classList.toggle('on', !manage.hidden);
  }
  function closePanels(except = null) {
    menu.hidden = true;
    for (const p of panels) {
      if (p !== except) p.hidden = true;
    }
    if (except !== log) document.getElementById('logClear').textContent = '清空';
    syncBarActive();
  }
  function showNote(msg) {
    note.textContent = msg;
    note.hidden = false;
  }

  // 左侧工具栏与鱼缸下推拉小木柜联动
  const desk = window.desk;
  let sidebarOpen = false;
  function applySidebar(open, notifyMain = true) {
    sidebarOpen = !!open;
    bar.hidden = !sidebarOpen;
    if (!sidebarOpen) closePanels();
    if (notifyMain && desk && desk.setSidebar) desk.setSidebar(sidebarOpen);
  }
  Nest.onCabinetToggle = (open) => applySidebar(open, true);
  bFold.onclick = () => {
    Nest.room.setCabinet(false);
    applySidebar(false, true);
  };

  // 记录纸条，一页三条翻页看
  const logList = document.getElementById('logList');
  const [prev, next, copy, clear] = ['logPrev', 'logNext', 'logCopy', 'logClear'].map((id) => document.getElementById(id));
  const PER_PAGE = 3;
  let page = 0;

  function showLog() {
    const all = Nest.log.list(), pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
    page = Math.min(page, pages - 1);
    logList.replaceChildren(...(all.length ? all.slice(page * PER_PAGE, (page + 1) * PER_PAGE).map((r) => {
      const row = document.createElement('div');
      row.className = 'logRow';
      const head = document.createElement('b');
      head.textContent = `${r.time} ${r.kind}${r.times > 1 ? `，又出了 ${r.times - 1} 次` : ''}`;
      const body = document.createElement('span');
      body.textContent = r.text;
      row.append(head, body);
      return row;
    }) : [Object.assign(document.createElement('div'), { className: 'logRow empty', textContent: '没有记录，两只都好好的' })]));
    prev.disabled = page === 0;
    next.disabled = page >= pages - 1;
  }

  function openLog() {
    if (!log.hidden) { closePanels(); return; }
    closePanels(log);
    page = 0;
    showLog();
    log.hidden = false;
    syncBarActive();
  }
  prev.onclick = () => { page--; showLog(); };
  next.onclick = () => { page++; showLog(); };
  clear.onclick = () => {
    if (clear.textContent !== '确定') {
      clear.textContent = '确定';
      return setTimeout(() => { clear.textContent = '清空'; }, 2000);
    }
    Nest.log.clear();
    clear.textContent = '清空';
    showLog();
  };
  document.getElementById('logClose').onclick = () => closePanels();
  bLog.onclick = openLog;

  // 网络卡片和配置界面
  const netHead = document.getElementById('netHead');
  const netSub = document.getElementById('netSub');
  const nRefresh = document.getElementById('nRefresh');
  const nLaunch = document.getElementById('nLaunch');
  const nKill = document.getElementById('nKill');
  const nCfg = document.getElementById('nCfg');

  const cExe = document.getElementById('cExe');
  const cPick = document.getElementById('cPick');
  const cPort = document.getElementById('cPort');
  const cLock = document.getElementById('cLock');
  const cAuto = document.getElementById('cAuto');
  const cGuard = document.getElementById('cGuard');
  const cMode = document.getElementById('cMode');
  const cAuth = document.getElementById('cAuth');
  const cBack = document.getElementById('cBack');
  const cSave = document.getElementById('cSave');

  let lastNet = null;
  let draftCfg = null;

  function shortExe(p) {
    if (!p) return '未设置';
    const parts = String(p).split(/[\\/]/);
    return parts[parts.length - 1] || p;
  }

  function renderNetState(st) {
    if (!st) return;
    lastNet = st;
    const heart = st.heart || 'normal';
    Nest.room.setHeartState(heart);
    bNet.classList.toggle('alert', heart === 'alert');

    netHead.className = 'cardHead' + (heart === 'drift' ? ' drift' : heart === 'alert' ? ' alert' : '');
    netSub.className = 'cardSub' + (heart === 'alert' ? ' dim' : '');

    const modeName = st.mode === 'global' ? '全局' : '精准';
    const guardText = st.killSwitch ? `${modeName}防漏已开` : '防漏未开';
    if (st.blocked) {
      netHead.textContent = st.proxyUp ? '手动断网  已拦截直连' : '代理断开  已拦截直连';
      netSub.textContent = `${modeName}阻断生效中  点恢复放行`;
    } else if (heart === 'alert') {
      netHead.textContent = '代理断开  小心裸连';
      netSub.textContent = st.guardInstalled ? '点拉起启动代理  或点断网拦截' : '点配置授权后可自动断网防漏';
    } else if (heart === 'drift') {
      netHead.textContent = `${st.countryName || st.country || '地区变化'}  偏离${st.expectedName || st.expectedCountry}`;
      netSub.textContent = `${st.ip || '代理运行中'}  ${guardText}`;
    } else {
      const place = st.countryName || st.country || (st.proxyUp ? '代理已连' : '等待检测');
      netHead.textContent = st.ip ? `${place}  ${st.ip}` : place;
      netSub.textContent = `${st.proxyName || '代理'}运行中  ${guardText}`;
    }

    nKill.textContent = st.blocked ? '恢复' : '断网';
    nKill.classList.toggle('warn', !!st.blocked);
    nKill.classList.toggle('on', !st.blocked && !!st.killSwitch);
  }

  function renderCfgDraft() {
    if (!draftCfg) return;
    cExe.textContent = shortExe(draftCfg.proxyExe);
    cExe.title = draftCfg.proxyExe || '';
    cPort.value = draftCfg.proxyUrl || '';
    const lockLabel = draftCfg.expectedCountry ? (draftCfg.expectedName || draftCfg.expectedCountry) : '不限';
    cLock.textContent = lockLabel.length > 2 ? lockLabel.slice(0, 2) : lockLabel;
    cLock.classList.toggle('on', !!draftCfg.expectedCountry);
    cAuto.classList.toggle('on', !!draftCfg.autoLaunch);
    cGuard.classList.toggle('on', !!draftCfg.killSwitch);
    cMode.textContent = draftCfg.killMode === 'global' ? '全局' : '精准';
    cMode.classList.toggle('on', draftCfg.killMode === 'global');
    const authed = !!(lastNet && lastNet.guardInstalled);
    cAuth.textContent = authed ? '已授' : '授权';
    cAuth.classList.toggle('on', authed);
  }

  function openNet() {
    if (!net.hidden && netCfg.hidden) { closePanels(); return; }
    closePanels(net);
    net.hidden = false;
    syncBarActive();
    if (desk && desk.getNetState) desk.getNetState().then(renderNetState).catch(() => {});
  }

  function openNetCfg() {
    const base = (lastNet && lastNet.config) || {};
    draftCfg = {
      proxyExe: base.proxyExe || '',
      proxyUrl: base.proxyUrl || '',
      expectedCountry: base.expectedCountry || '',
      expectedName: (lastNet && lastNet.expectedName) || '',
      autoLaunch: base.autoLaunch !== false,
      killSwitch: base.killSwitch !== false,
      killMode: base.killMode === 'global' ? 'global' : 'targeted',
    };
    renderCfgDraft();
    closePanels(netCfg);
    netCfg.hidden = false;
    syncBarActive();
  }

  bNet.onclick = openNet;
  Nest.onHeartClick = () => {
    closePanels(net);
    net.hidden = false;
    syncBarActive();
    if (desk && desk.getNetState) desk.getNetState().then(renderNetState).catch(() => {});
  };
  nCfg.onclick = openNetCfg;
  cBack.onclick = () => {
    closePanels(net);
    net.hidden = false;
    syncBarActive();
  };

  cLock.onclick = () => {
    if (!draftCfg) return;
    if (draftCfg.expectedCountry) {
      draftCfg.expectedCountry = '';
      draftCfg.expectedName = '';
    } else if (lastNet && lastNet.country) {
      draftCfg.expectedCountry = lastNet.country;
      draftCfg.expectedName = lastNet.countryName || lastNet.country;
    } else {
      showNote('先连上代理刷出当前地区再点锁区，点这里关掉。');
    }
    renderCfgDraft();
  };
  cAuto.onclick = () => { if (draftCfg) { draftCfg.autoLaunch = !draftCfg.autoLaunch; renderCfgDraft(); } };
  cGuard.onclick = () => { if (draftCfg) { draftCfg.killSwitch = !draftCfg.killSwitch; renderCfgDraft(); } };
  cMode.onclick = () => {
    if (!draftCfg) return;
    draftCfg.killMode = draftCfg.killMode === 'global' ? 'targeted' : 'global';
    renderCfgDraft();
  };

  // 点击面板外部收起当前弹窗
  window.addEventListener('pointerdown', (ev) => {
    if (!menu.hidden && !menu.contains(ev.target)) menu.hidden = true;
    const openPanel = panels.find((p) => !p.hidden);
    if (!openPanel || openPanel.contains(ev.target) || bar.contains(ev.target)) return;
    ev.stopPropagation();
    closePanels();
  }, true);

  // 桌面窗口界面，包括贴边拖窗口，右键菜单，小屋管理卡片，网络控制和自动更新
  if (desk) {
    let edgePointer = null;
    const startDrag = (el, ev) => {
      edgePointer = ev.pointerId;
      el.setPointerCapture(ev.pointerId);
      desk.grab(ev.screenX, ev.screenY);
    };
    const moveDrag = (el, ev) => {
      if (edgePointer === ev.pointerId && el.hasPointerCapture(ev.pointerId)) desk.drag(ev.screenX, ev.screenY);
    };
    const endDrag = (ev) => {
      if (ev.pointerId !== edgePointer) return;
      edgePointer = null;
      desk.release();
    };

    cvs.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || !Nest.onEdge(ev) || edgePointer !== null) return;
      startDrag(cvs, ev);
    });
    cvs.addEventListener('pointermove', (ev) => moveDrag(cvs, ev));
    cvs.addEventListener('lostpointercapture', endDrag);

    // 按住左侧栏空白处也能拖着小窝走
    bar.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || ev.target.closest('button') || edgePointer !== null) return;
      startDrag(bar, ev);
    });
    bar.addEventListener('pointermove', (ev) => moveDrag(bar, ev));
    bar.addEventListener('lostpointercapture', endDrag);

    const mPin = document.getElementById('mPin');
    const mAuto = document.getElementById('mAuto');
    const mUpdate = document.getElementById('mUpdate');
    const pPin = document.getElementById('pPin');
    const pAuto = document.getElementById('pAuto');
    const pUpdate = document.getElementById('pUpdate');

    async function syncManageFlags() {
      const [pinned, autoStart] = await Promise.all([desk.isPinned(), desk.isAutoStart()]);
      mPin.classList.toggle('on', pinned);
      pPin.classList.toggle('on', pinned);
      mAuto.classList.toggle('on', autoStart);
      pAuto.classList.toggle('on', autoStart);
    }

    function openManage() {
      if (!manage.hidden) { closePanels(); return; }
      closePanels(manage);
      manage.hidden = false;
      syncBarActive();
      syncManageFlags().catch(() => {});
    }
    bManage.onclick = openManage;

    window.addEventListener('contextmenu', async (ev) => {
      ev.preventDefault();
      closePanels();
      menu.hidden = false;
      const sr = stage.getBoundingClientRect();
      const mr = menu.getBoundingClientRect();
      const lx = Math.max(2, Math.min(ev.clientX - sr.left, sr.width - mr.width - 2));
      const ly = Math.max(2, Math.min(ev.clientY - sr.top, sr.height - mr.height - 2));
      menu.style.left = lx + 'px';
      menu.style.top = ly + 'px';
      await syncManageFlags();
    });

    document.getElementById('mNet').onclick = () => { menu.hidden = true; openNet(); };
    document.getElementById('mLog').onclick = () => { menu.hidden = true; openLog(); };

    copy.onclick = async () => {
      let ok = false;
      try { ok = await desk.copy(Nest.log.text() || '没有记录'); } catch (e) { Nest.log.error(e); }
      copy.textContent = ok ? '好啦' : '没成';
      setTimeout(() => { copy.textContent = '复制'; }, 1200);
    };

    const togglePin = async () => {
      const on = await desk.togglePin();
      mPin.classList.toggle('on', on);
      pPin.classList.toggle('on', on);
    };
    const toggleAuto = async () => {
      const on = await desk.toggleAutoStart();
      mAuto.classList.toggle('on', on);
      pAuto.classList.toggle('on', on);
    };
    mPin.onclick = togglePin;
    pPin.onclick = togglePin;
    mAuto.onclick = toggleAuto;
    pAuto.onclick = toggleAuto;
    document.getElementById('mQuit').onclick = () => desk.quit();
    document.getElementById('pQuit').onclick = () => desk.quit();

    const setUpdateLabel = (txt, disabled) => {
      mUpdate.textContent = txt;
      pUpdate.textContent = txt;
      if (disabled !== undefined) {
        mUpdate.disabled = disabled;
        pUpdate.disabled = disabled;
      }
    };

    if (desk.onUpdateStatus) {
      desk.onUpdateStatus((s) => {
        if (!s) return;
        if (s.state === 'checking') setUpdateLabel('查着');
        else if (s.state === 'downloading') setUpdateLabel(`${s.pct || 0}%`);
        else if (s.state === 'installing') setUpdateLabel('在装');
      });
    }

    const runUpdate = async () => {
      if (mUpdate.disabled) return;
      setUpdateLabel('查着', true);
      const r = await desk.update();
      if (r.ok) {
        setUpdateLabel(r.latest ? '最新' : '重开');
        if (r.latest) setTimeout(() => setUpdateLabel('更新', false), 2200);
        return;
      }
      showNote(`没更上，${r.msg}，点这里关掉。`);
      setUpdateLabel('没成');
      setTimeout(() => setUpdateLabel('更新', false), 3000);
    };
    mUpdate.onclick = runUpdate;
    pUpdate.onclick = runUpdate;

    // 网络按钮动作
    nRefresh.onclick = async () => {
      if (!desk.netRefresh || nRefresh.disabled) return;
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
      if (!desk.netLaunch) return;
      const r = await desk.netLaunch();
      if (!r.ok) showNote(`${r.msg || '拉起失败'}，点这里关掉。`);
      else if (r.state) renderNetState(r.state);
    };

    nKill.onclick = async () => {
      if (!desk.netSetBlock || nKill.disabled) return;
      nKill.disabled = true;
      const wantBlock = !(lastNet && lastNet.blocked);
      try {
        const r = await desk.netSetBlock(wantBlock);
        if (!r.ok) showNote(`${r.msg || '操作没成功'}，点这里关掉。`);
        if (r.state) renderNetState(r.state);
      } finally {
        nKill.disabled = false;
      }
    };

    cPick.onclick = async () => {
      if (!desk.netPickExe || !draftCfg) return;
      const picked = await desk.netPickExe();
      if (picked) {
        draftCfg.proxyExe = picked;
        renderCfgDraft();
      }
    };

    cAuth.onclick = async () => {
      if (!desk.netInstallGuard || cAuth.disabled) return;
      cAuth.disabled = true;
      cAuth.textContent = '等着';
      try {
        const r = await desk.netInstallGuard();
        if (!r.ok) showNote(`${r.msg || '授权没完成'}，点这里关掉。`);
        else showNote('防漏助手装好了，以后开关拦截不再弹框，点这里关掉。');
        if (r.state) renderNetState(r.state);
      } finally {
        cAuth.disabled = false;
        renderCfgDraft();
      }
    };

    cSave.onclick = async () => {
      if (!desk.netSaveConfig || !draftCfg) return;
      draftCfg.proxyUrl = cPort.value.trim();
      const st = await desk.netSaveConfig(draftCfg);
      renderNetState(st);
      closePanels(net);
      net.hidden = false;
      syncBarActive();
    };

    if (desk.onNetState) desk.onNetState(renderNetState);
    if (desk.getSidebar) {
      desk.getSidebar().then((open) => {
        Nest.room.setCabinet(open, true);
        applySidebar(open, false);
      }).catch(() => {});
    }
    if (desk.getNetState) desk.getNetState().then(renderNetState).catch(() => {});
  } else {
    // 浏览器预览模式也支持看展开栏和爱心状态
    bManage.onclick = () => {
      if (!manage.hidden) { closePanels(); return; }
      closePanels(manage);
      manage.hidden = false;
      syncBarActive();
    };
  }

  // 主循环，每帧先算再画，预览模式由外部逐帧推进
  const params = new URLSearchParams(location.search);
  Nest.minutes = () => {
    if (!params.has('hour')) { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
    return (+params.get('hour') * 60 + Nest.clock * (+params.get('warp') || 0)) % 1440;
  };
  Nest.clock = 0;

  if (params.get('sidebar') === '1') {
    Nest.room.setCabinet(true, true);
    applySidebar(true, false);
  }
  if (params.get('heart')) {
    const hm = params.get('heart');
    Nest.room.setHeartState(hm);
    bNet.classList.toggle('alert', hm === 'alert');
  }

  const ctx = cvs.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;
  const bg = document.createElement('canvas');
  bg.width = 120; bg.height = 90;
  const bgctx = bg.getContext('2d', { alpha: false });

  function update(dt) {
    Nest.clock += dt;
    Nest.hand.update();
    Nest.room.update(dt);
    Nest.ambient.update(dt);
    for (const c of Nest.creatures) c.update(dt);
    Nest.alert.update(dt);
    Nest.life.update(dt);
    Nest.shineActs.update(dt);
    Nest.props.update(dt);
    Nest.runTimers();
    Nest.meet.update(dt);
    Nest.fx.update(dt);
    Nest.log.watch(dt);
  }

  function render() {
    Nest.room.draw(bgctx);
    ctx.drawImage(bg, 0, 0);
    Nest.ambient.draw(ctx, bg);
    Nest.props.draw(ctx, 'back');
    Nest.shineActs.draw(ctx, 'back');
    const nest = Nest.creatures.filter((c) => c.inNest());
    const rest = Nest.creatures.filter((c) => !c.inNest()).sort((a, b) =>
      (a.state === 'held') - (b.state === 'held') || a.groundY() - b.groundY());
    for (const c of nest) c.draw(ctx);
    Nest.drawNestProps(ctx);
    if (nest.length || Nest.blanket) Nest.room.drawBasketFront(ctx, bg);
    for (const c of rest) c.draw(ctx);
    Nest.props.draw(ctx, 'front');
    Nest.shineActs.draw(ctx, 'front');
    Nest.fx.draw(ctx);
  }

  Nest.loadAll().then(() => {
    if (params.has('preview')) {
      window.__step = (dt) => { update(dt); render(); };
      window.__ready = true;
      return;
    }
    update(0);
    render();
    if (window.desk) window.desk.ready();
    let last = performance.now();
    requestAnimationFrame(function frame(now) {
      try {
        update(Math.min(0.1, (now - last) / 1000));
        render();
      } catch (e) {
        Nest.log.error(e);
      }
      last = now;
      requestAnimationFrame(frame);
    });
  });
})();
