// 屋里的鼠标手势，拖窗口，左侧工具栏，网络卡片，记录纸条，小屋管理，更新进度，以及主循环。
(() => {
  const cvs = document.getElementById('room');
  const EDGE_ZONE = 12;

  Nest.onEdge = (ev) => {
    const r = cvs.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    return x < EDGE_ZONE || y < EDGE_ZONE || x > r.width - EDGE_ZONE || y > r.height - EDGE_ZONE;
  };

  // 工具栏九乘九奶油风像素图标，贴合细木条宽度。
  const ICONS = {
    bNet: {
      rows: [
        '.........',
        '.........',
        '..oooo...',
        '.oFFFFo..',
        '.oFFFFoo.',
        'oFFFFFFFo',
        'oFFFFFFFo',
        '.ooooooo.',
        '.........',
      ],
      pal: { o: '#2a1a10', F: '#f6e7d2' },
    },
    bLog: {
      rows: [
        '.ooooooo.',
        '.oSFFFFo.',
        '.oSFooFo.',
        '.oSFFFFo.',
        '.oSFooFo.',
        '.oSFFFFo.',
        '.oSFFFFo.',
        '.oSoooFo.',
        '.ooooooo.',
      ],
      pal: { o: '#2a1a10', F: '#f6e7d2', S: '#ffcf4a' },
    },
    bBot: {
      rows: [
        '.........',
        '.......o.',
        '..oooooSo',
        '..oFFFoSo',
        '..oFFFSoo',
        'oooSSSooo',
        'oFFFFFFFo',
        '.ooooooo.',
        '.........',
      ],
      pal: { o: '#2a1a10', F: '#f6e7d2', S: '#ffcf4a' },
    },
    bManage: {
      rows: [
        '....o....',
        '...oFo...',
        '..oFFFo..',
        '.oFFFFFo.',
        'ooFFFFFoo',
        '.oFFFFFo.',
        '.oFFoFFo.',
        '.oFFoFFo.',
        '.ooooooo.',
      ],
      pal: { o: '#2a1a10', F: '#f6e7d2' },
    },
    bFold: {
      rows: [
        '...o.',
        '..oo.',
        '.oo..',
        '..oo.',
        '...o.',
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

  // 屋里的鼠标，点中重叠物体时挑中心最近的。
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

  // 屏蔽默认右键菜单，全部入口收进左侧工具栏和墙上爱心。
  window.addEventListener('contextmenu', (ev) => ev.preventDefault());

  // 工具栏和统一木头卡片控制。
  const bar = document.getElementById('bar');
  const bNet = document.getElementById('bNet');
  const bLog = document.getElementById('bLog');
  const bBot = document.getElementById('bBot');
  const bManage = document.getElementById('bManage');
  const bFold = document.getElementById('bFold');

  const manage = document.getElementById('manage');
  const bot = document.getElementById('bot');
  const botCh = document.getElementById('botCh');
  const botPro = document.getElementById('botPro');
  const botUse = document.getElementById('botUse');
  const net = document.getElementById('net');
  const netBoot = document.getElementById('netBoot');
  const netGuard = document.getElementById('netGuard');
  const netSetup = document.getElementById('netSetup');
  const log = document.getElementById('log');
  const tip = document.getElementById('tip');
  const note = document.getElementById('note');
  note.onclick = () => { note.hidden = true; };

  let hoverEl = null;
  let customTip = '';
  function netBoxTip(st) {
    if (!st) return '正在查梯子连没连上，在哪个国家和 TUN 状态。';
    if (st.blocked) {
      return st.mode === 'global'
        ? '现在全电脑已暂停联网防裸连，点底下恢复就会松开。'
        : '现在已按住 Antigravity，Discord，Chrome 和 Edge 防裸连，点底下恢复就会松开。';
    }
    if (!st.proxyUp) {
      return st.guardInstalled
        ? '梯子现在断着，点底下拉起重开，或点断网手动按住。'
        : '梯子现在断着，去程序与授权放行一次后，断梯子会自动护着。';
    }
    const place = st.countryName || st.country || '未知地区';
    const tunPart = st.tunUp ? 'TUN 已经开好' : 'TUN 还没开';
    if (st.heart === 'drift') {
      return `现在出口在${place}，偏离了锁定的${st.expectedName || st.expectedCountry}，${tunPart}。`;
    }
    return `梯子连着${place}，${tunPart}。`;
  }
  function tipTextFor(id) {
    switch (id) {
      case 'bNet': return '看梯子连没连上，在哪个国家，也能管开机 TUN 和防断网。';
      case 'bLog': return '看小窝记下的小毛病，空的就是两只好好的。';
      case 'bBot': return '管本地 Discord 机器人开关，看下次追问和主动时间，也能切频道权限。';
      case 'botBox': return botBoxTip(lastBot);
      case 'bManage': return '管小窝的置顶，开机自启，查更新和退出。';
      case 'bFold': return '把左边木条收起来，鱼缸下的小柜子也会合上。';
      case 'bToggle':
        return lastBot && lastBot.running
          ? '把正在跑的机器人停掉，不占后台也不再回复。'
          : '在后台拉起机器人，稍等几秒就会上线。';
      case 'bPrev': return '看上一页机器人功能模块。';
      case 'bNext': return '看下一页机器人功能模块。';
      case 'bRefresh': return '立刻重查一次机器人运行状态和记录。';
      case 'bpNext': return botProNextTip(lastBot);
      case 'bpTogPro':
        return lastBot && lastBot.schedule && lastBot.schedule.proactiveEnabled === false
          ? '隔很久没聊主动找你的功能现在关着，点一下打开，不影响聊天短追问。'
          : '亮金色时，隔很久没聊会自动找你发消息，点一下关掉，和 Discord 里的 /主动 同步。';
      case 'bpTogFu':
        return lastBot && lastBot.schedule && lastBot.schedule.followupEnabled === false
          ? '聊着聊着突然没声时的短追问现在关着，点一下打开，不影响主动发消息。'
          : '亮金色时，聊一半没声了会隔一会儿追问一句，点一下关掉。';
      case 'bpPrev': return '看上一页触发记录。';
      case 'bpNextPg': return '看下一页触发记录。';
      case 'bpRefresh': return '立刻刷新一次追问和主动记录。';
      case 'bpBack': return '退回机器人主页。';
      case 'buHeadRow': return botUsageHeadTip(lastBot);
      case 'buPrev': return '看上一页缓存与消耗记录。';
      case 'buNext': return '看下一页缓存与消耗记录。';
      case 'buRefresh': return '立刻刷新一次缓存和 token 记录。';
      case 'buBack': return '退回机器人主页。';
      case 'bcPrev': return '看上一页频道。';
      case 'bcNext': return '看下一页频道。';
      case 'bcDef':
        return lastBot && lastBot.defaultMode === 'mention'
          ? '新开的未设置频道默认仅@才回，点这里切换默认规则。'
          : lastBot && lastBot.defaultMode === 'reply'
            ? '新开的未设置频道默认直接回复，点这里切换默认规则。'
            : '新开的未设置频道默认不响应，点这里切换默认规则。';
      case 'bcBack': return '退回机器人主页。';
      case 'netBox': return netBoxTip(lastNet);
      case 'nBoot': return '点进去管开机拉梯子和开机开 TUN 两个开关。';
      case 'nGuard': return '点进去管梯子崩掉时自动防漏和拦截范围。';
      case 'nLock':
        return lastNet && lastNet.expectedCountry
          ? `现在盯着${lastNet.expectedName || lastNet.expectedCountry}，梯子跳去别的国家时墙上爱心会变蓝，点一下取消。`
          : '现在不限地区，点一下就能锁住当前连着的国家。';
      case 'nSetup':
        return lastNet && lastNet.guardInstalled
          ? '点进去看梯子软件位置和免弹窗管理员授权状态。'
          : '还没做免弹窗授权，点进去同意一次，以后防漏和开机开 TUN 就不弹窗。';
      case 'nRefresh': return '立刻重查一次梯子连没连上，在哪个国家和 TUN 状态。';
      case 'nLaunch':
        return lastNet && lastNet.proxyUp && !lastNet.tunUp && lastNet.config && lastNet.config.autoTun !== false
          ? '梯子开着但没开 TUN，点一下用管理员重开并把 TUN 拉起来。'
          : '梯子没开时点一下拉起，开着 TUN 开关会免弹窗直接带上 TUN。';
      case 'nKill':
        return lastNet && lastNet.blocked
          ? '现在正按暂停防裸连，点一下松开就能正常上网。'
          : lastNet && lastNet.mode === 'global'
            ? '应急手动暂停全电脑联网，连 QQ 也会一起停，平时不用碰。'
            : '应急手动暂停 Antigravity，Discord，Chrome 和 Edge 联网，QQ 不断，平时不用碰。';
      case 'nbHeadRow': return '这里管开电脑打开小窝时怎么自动拉起梯子。';
      case 'nbAuto': return '亮金色时，开小窝若梯子没开，顺手帮你自动打开。';
      case 'nbTun': return '亮金色时，开机拉梯子顺手用管理员打开 TUN 且不弹确认框，关掉则只开普通代理。';
      case 'nbBack': return '退回代理主页。';
      case 'ngHeadRow': return '这里管梯子突然崩掉时要不要自动暂停联网。';
      case 'ngSwitch': return '亮金色时，梯子断了自动暂停联网防裸连，梯子连回来自己松开。';
      case 'ngMode':
        return lastNet && lastNet.mode === 'global'
          ? '全局模式会在梯子断时全电脑断网，连 QQ 也停，点一下切回精准。'
          : '精准模式只在梯子断时停 Antigravity，Discord，Chrome 和 Edge，QQ 不断，点一下切全局。';
      case 'ngBack': return '退回代理主页。';
      case 'nsExeRow':
      case 'nsPick': return '电脑上的梯子软件，已经自动找好，换别的梯子软件时再点选档。';
      case 'nsAuth':
        return lastNet && lastNet.guardInstalled
          ? '已经放行好了，以后断网防漏和开机开 TUN 都不会再弹确认框。'
          : '点一下同意一次管理员授权，以后防漏和开机自动开 TUN 都免弹窗。';
      case 'nsBack': return '退回代理主页。';
      case 'mHeadRow': return '这里看小窝当前版本，也能管置顶，开机自启，查更新和退出。';
      case 'pPin': return '亮金色时小窝一直浮在最上层，不会被挡住。';
      case 'pAuto': return '亮金色时开机自动打开小窝，不用每次手点。';
      case 'pUpdate': return '去仓库查有没有新版小窝，有的话自动下完重开。';
      case 'pQuit': return '先把小窝关掉，放心，不会把你电脑网络锁住。';
      case 'logHeadRow': return '小窝平时记下的报错或卡住记录，空的就是两只好好的。';
      case 'logPrev': return '看上一页记录。';
      case 'logNext': return '看下一页记录。';
      case 'logCopy': return '把这些记录复制到剪贴板，方便发给我排查。';
      case 'logClear': return '点两下确认清空当前记下的小毛病。';
      default: return '';
    }
  }
  function refreshTip() {
    if (customTip) {
      tip.textContent = customTip;
      tip.hidden = false;
      return;
    }
    if (hoverEl && (hoverEl.disabled || !hoverEl.isConnected || hoverEl.closest('[hidden]'))) {
      hoverEl = null;
    }
    if (!hoverEl) { tip.hidden = true; return; }
    const txt = tipTextFor(hoverEl.id);
    if (!txt) { tip.hidden = true; return; }
    tip.textContent = txt;
    tip.hidden = false;
  }
  function bindTips() {
    const ids = [
      'bNet', 'bLog', 'bBot', 'bManage', 'bFold',
      'botBox', 'bToggle', 'bPrev', 'bNext', 'bRefresh',
      'bcPrev', 'bcNext', 'bcDef', 'bcBack',
      'bpNext', 'bpTogPro', 'bpTogFu', 'bpPrev', 'bpNextPg', 'bpRefresh', 'bpBack',
      'buHeadRow', 'buPrev', 'buNext', 'buRefresh', 'buBack',
      'netBox', 'nBoot', 'nGuard', 'nLock', 'nSetup', 'nRefresh', 'nLaunch', 'nKill',
      'nbHeadRow', 'nbAuto', 'nbTun', 'nbBack',
      'ngHeadRow', 'ngSwitch', 'ngMode', 'ngBack',
      'nsExeRow', 'nsPick', 'nsAuth', 'nsBack',
      'mHeadRow', 'pPin', 'pAuto', 'pUpdate', 'pQuit',
      'logHeadRow', 'logPrev', 'logNext', 'logCopy', 'logClear',
    ];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el) continue;
      el.addEventListener('mouseenter', () => { hoverEl = el; refreshTip(); });
      el.addEventListener('mouseleave', () => { if (hoverEl === el) { hoverEl = null; refreshTip(); } });
      el.addEventListener('focus', () => { hoverEl = el; refreshTip(); });
      el.addEventListener('blur', () => { if (hoverEl === el) { hoverEl = null; refreshTip(); } });
    }
  }
  bindTips();

  const panels = [manage, bot, botCh, botPro, botUse, net, netBoot, netGuard, netSetup, log];
  for (const p of panels) {
    p.addEventListener('mouseleave', () => {
      if (hoverEl && p.contains(hoverEl)) hoverEl = null;
      if (customTip) customTip = '';
      refreshTip();
    });
  }
  function syncBarActive() {
    bNet.classList.toggle('on', !net.hidden || !netBoot.hidden || !netGuard.hidden || !netSetup.hidden);
    bLog.classList.toggle('on', !log.hidden);
    bBot.classList.toggle('on', !bot.hidden || !botCh.hidden || !botPro.hidden || !botUse.hidden);
    bManage.classList.toggle('on', !manage.hidden);
  }
  function closePanels(except = null) {
    for (const p of panels) {
      if (p !== except) p.hidden = true;
    }
    if (except !== log) document.getElementById('logClear').textContent = '清空';
    hoverEl = null;
    customTip = '';
    tip.hidden = true;
    syncBarActive();
  }
  let noteTimer = null;
  function showNote(msg, autoHideMs = 4500) {
    if (noteTimer) { clearTimeout(noteTimer); noteTimer = null; }
    note.textContent = msg;
    note.hidden = false;
    if (autoHideMs > 0) {
      noteTimer = setTimeout(() => { note.hidden = true; noteTimer = null; }, autoHideMs);
    }
  }

  // 左侧工具栏与鱼缸下推拉小木柜联动滑出，小屋停在原位不动。
  const desk = window.desk;
  const BAR_W = 31;
  let sidebarOpen = false;
  let lastIgnore = false;
  let lastPtrX = BAR_W + 10;

  function updateIgnoreMouse(clientX = lastPtrX) {
    if (!desk || !desk.setIgnoreMouse) return;
    const inVoid = !sidebarOpen && clientX < BAR_W;
    if (inVoid !== lastIgnore) {
      lastIgnore = inVoid;
      desk.setIgnoreMouse(inVoid);
    }
  }

  function applySidebar(open, notifyMain = true, instant = false) {
    sidebarOpen = !!open;
    if (instant) bar.classList.add('instant');
    bar.classList.toggle('open', sidebarOpen);
    if (instant) {
      void bar.offsetWidth;
      bar.classList.remove('instant');
    }
    if (!sidebarOpen) closePanels();
    if (notifyMain && desk && desk.setSidebar) desk.setSidebar(sidebarOpen);
    updateIgnoreMouse();
  }
  Nest.onCabinetToggle = (open) => applySidebar(open, true, false);
  bFold.onclick = () => {
    Nest.room.setCabinet(false);
    applySidebar(false, true, false);
  };

  // 记录纸条，一页三条翻页看。
  const logCount = document.getElementById('logCount');
  const logList = document.getElementById('logList');
  const [prev, next, copy, clear] = ['logPrev', 'logNext', 'logCopy', 'logClear'].map((id) => document.getElementById(id));
  const PER_PAGE = 3;
  let page = 0;

  function showLog() {
    const all = Nest.log.list(), pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
    page = Math.min(page, pages - 1);
    logCount.textContent = all.length ? `共 ${all.length} 条` : '暂无毛病';
    logCount.className = 'bpTag' + (all.length ? ' alert' : ' dim');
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
    refreshTip();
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
  bLog.onclick = openLog;

  // 本地 Discord 机器人管理主页，频道权限页与主动追问记录页。
  const botHead = document.getElementById('botHead');
  const bToggle = document.getElementById('bToggle');
  const botGrid = document.getElementById('botGrid');
  const bPrev = document.getElementById('bPrev');
  const bNext = document.getElementById('bNext');
  const bRefresh = document.getElementById('bRefresh');
  const botChList = document.getElementById('botChList');
  const bcPrev = document.getElementById('bcPrev');
  const bcNext = document.getElementById('bcNext');
  const bcDef = document.getElementById('bcDef');
  const bcBack = document.getElementById('bcBack');
  const bpNext = document.getElementById('bpNext');
  const bpTogPro = document.getElementById('bpTogPro');
  const bpTogFu = document.getElementById('bpTogFu');
  const bpList = document.getElementById('bpList');
  const bpPrev = document.getElementById('bpPrev');
  const bpNextPg = document.getElementById('bpNextPg');
  const bpRefresh = document.getElementById('bpRefresh');
  const bpBack = document.getElementById('bpBack');
  const buSummary = document.getElementById('buSummary');
  const buAvg = document.getElementById('buAvg');
  const buList = document.getElementById('buList');
  const buPrev = document.getElementById('buPrev');
  const buNext = document.getElementById('buNext');
  const buRefresh = document.getElementById('buRefresh');
  const buBack = document.getElementById('buBack');

  const MOD_PER_PAGE = 4;
  const CH_PER_PAGE = 4;
  const BP_PER_PAGE = 3;
  const BU_PER_PAGE = 3;
  let lastBot = null;
  let modPage = 0;
  let chPage = 0;
  let bpPage = 0;
  let buPage = 0;
  let botBusyRestart = false;
  let botBusyToggle = false;
  let botToggleAction = '';

  botGrid.addEventListener('mouseleave', () => {
    if (customTip) { customTip = ''; refreshTip(); }
  });
  bpList.addEventListener('mouseleave', () => {
    if (customTip) { customTip = ''; refreshTip(); }
  });
  buList.addEventListener('mouseleave', () => {
    if (customTip) { customTip = ''; refreshTip(); }
  });

  function modeBadgeInfo(ch) {
    if (ch.mode === 'reply') return { label: '对话', cls: 'on' };
    if (ch.mode === 'mention') return { label: '仅@', cls: 'sky' };
    if (ch.mode === 'story') return { label: '故事', cls: 'on' };
    if (ch.mode === 'meme') return { label: '收图', cls: 'on' };
    return { label: '不响', cls: 'dim' };
  }

  function nextModeFor(ch) {
    if (ch.special === 'story' || ch.special === 'meme') {
      return ch.mode === 'ignore' ? ch.special : 'ignore';
    }
    if (ch.mode === 'reply') return 'mention';
    if (ch.mode === 'mention') return 'ignore';
    return 'reply';
  }

  function renderBotChannels() {
    const all = (lastBot && lastBot.channels) || [];
    const pages = Math.max(1, Math.ceil(all.length / CH_PER_PAGE));
    chPage = Math.min(chPage, pages - 1);
    if (!all.length) {
      botChList.replaceChildren(
        Object.assign(document.createElement('div'), {
          className: 'logRow empty',
          textContent: lastBot && lastBot.configured ? '还没读到频道，先启动机器人一次' : '先点路径选好本地机器人目录',
        }),
      );
    } else {
      const slice = all.slice(chPage * CH_PER_PAGE, (chPage + 1) * CH_PER_PAGE);
      botChList.replaceChildren(...slice.map((ch) => {
        const row = document.createElement('div');
        row.className = 'chRow';
        const name = document.createElement('span');
        name.className = 'chName';
        name.textContent = `#${ch.name}`;
        const btn = document.createElement('button');
        const info = modeBadgeInfo(ch);
        btn.className = `chMode ${info.cls}`;
        btn.textContent = info.label;
        btn.onclick = async () => {
          const nextMode = nextModeFor(ch);
          if (desk && desk.botSetChannel) {
            const r = await desk.botSetChannel(ch.id, ch.name, nextMode);
            if (!r.ok) showNote(`${r.msg || '切换没成功'}，点这里关掉。`);
            if (r.state) renderBotState(r.state);
          } else {
            ch.mode = nextMode;
            renderBotState(lastBot);
          }
        };
        row.append(name, btn);
        return row;
      }));
    }
    bcPrev.disabled = chPage === 0;
    bcNext.disabled = chPage >= pages - 1;
    const defMode = (lastBot && lastBot.defaultMode) || 'ignore';
    bcDef.textContent = defMode === 'mention' ? '新频@' : defMode === 'reply' ? '新频回' : '新频静';
    bcDef.classList.toggle('on', defMode !== 'ignore');
    refreshTip();
  }

  function fmtClock(iso) {
    const ms = iso ? Date.parse(iso) : NaN;
    if (!Number.isFinite(ms)) return '';
    const d = new Date(ms);
    const now = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const dayStart = (dt) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
    const diffDays = Math.round((dayStart(d) - dayStart(now)) / 86400000);
    if (diffDays === 0) return `${hh}:${mm}`;
    if (diffDays === 1) return `明天 ${hh}:${mm}`;
    if (diffDays === -1) return `昨天 ${hh}:${mm}`;
    return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`;
  }

  function formatScheduleLine(st) {
    const c = (st && st.counts) || { reply: 0, mention: 0, ignore: 0 };
    const fallback = `对话 ${c.reply}  仅@ ${c.mention}  不响 ${c.ignore}`;
    const sc = st && st.schedule;
    if (!st || !st.running || !sc) return { text: fallback, dim: !st || !st.running };

    const now = Date.now();
    const fuOn = sc.followupEnabled !== false;
    const proOn = sc.proactiveEnabled !== false;
    if (fuOn && sc.activeCheck === 'followup') {
      return { text: '正在检查追问', dim: false, alert: false };
    }
    if (proOn && sc.activeCheck === 'proactive') {
      return { text: '正在主动检查', dim: false, alert: false };
    }
    const lastErr =
      (fuOn && sc.lastEventKind === 'followup-error') ||
      (proOn && sc.lastEventKind === 'proactive-error');
    const evMs = sc.lastEventAt ? Date.parse(sc.lastEventAt) : NaN;
    if (lastErr && Number.isFinite(evMs) && now - evMs < 30 * 60000) {
      const prefix = sc.lastEventKind === 'followup-error' ? '追问出错' : '主动出错';
      return { text: sc.lastEventDetail ? `${prefix} ${sc.lastEventDetail}` : prefix, dim: false, alert: true };
    }
    const fuMs = sc.followupFireAt ? Date.parse(sc.followupFireAt) : NaN;
    if (fuOn && Number.isFinite(fuMs) && fuMs > now - 15000) {
      const tag = sc.followupSource === 'manual' ? '自主追问' : '下次追问';
      return { text: `${tag} ${fmtClock(sc.followupFireAt)}`, dim: false, alert: false };
    }
    if (!proOn && !fuOn) {
      return { text: '主动和追问已关', dim: true, alert: false };
    }
    if (!proOn) {
      return { text: '主动已关 仅开追问', dim: true, alert: false };
    }
    if (sc.pauseMode === 'until-reply') {
      return { text: '主动暂停 等回复', dim: true, alert: false };
    }
    if ((sc.pauseMode === 'until-time' || sc.pauseMode === 'until-reset') && sc.pausedUntil) {
      const pMs = Date.parse(sc.pausedUntil);
      if (Number.isFinite(pMs) && pMs > now) {
        return { text: `暂停至 ${fmtClock(sc.pausedUntil)}`, dim: true, alert: false };
      }
    }
    const prMs = sc.proactiveNextAt ? Date.parse(sc.proactiveNextAt) : NaN;
    if (Number.isFinite(prMs) && prMs > now - 15000) {
      const recentSkip =
        (sc.lastEventKind === 'proactive-skip' || sc.lastEventKind === 'followup-skip') &&
        Number.isFinite(evMs) &&
        now - evMs < 10 * 60000;
      return {
        text: recentSkip
          ? `刚跳过 下次 ${fmtClock(sc.proactiveNextAt)}`
          : `下次主动 ${fmtClock(sc.proactiveNextAt)}`,
        dim: false,
        alert: false,
      };
    }
    if (sc.proactiveSent >= 2) {
      return { text: `已主动 ${sc.proactiveSent} 次 等回复`, dim: true, alert: false };
    }
    return { text: fuOn ? '等待对话后预约' : '追问已关 仅开主动', dim: true, alert: false };
  }

  function botProNextTip(st) {
    const sc = st && st.schedule;
    if (!st || !st.configured) return '还没绑定本地机器人目录，选好目录就能开关主动和追问。';
    const proOn = !sc || sc.proactiveEnabled !== false;
    const fuOn = !sc || sc.followupEnabled !== false;
    return `长静默主动目前${proOn ? '开着' : '关着'}，聊天短追问目前${fuOn ? '开着' : '关着'}，点右边两个按钮可分别开关。`;
  }

  function formatProactiveEvent(ev) {
    const isFu = ev.kind.startsWith('followup-');
    const tag = isFu ? '追问' : '主动';
    if (ev.kind.endsWith('-sent')) {
      return { text: `${tag} 已发消息`, cls: 'gold' };
    }
    if (ev.kind.endsWith('-skip')) {
      return { text: `${tag} 正常跳过，没打扰`, cls: 'sky' };
    }
    const reason = ev.detail ? `，${ev.detail}` : '';
    return { text: `${tag} 出错${reason}`, cls: 'alert' };
  }

  function renderBotProactive() {
    const st = lastBot;
    const sc = st && st.schedule;
    const now = Date.now();
    const configured = !!(st && st.configured);
    const proOn = !sc || sc.proactiveEnabled !== false;
    const fuOn = !sc || sc.followupEnabled !== false;

    bpTogPro.disabled = !configured;
    bpTogFu.disabled = !configured;
    bpTogPro.classList.toggle('on', configured && proOn);
    bpTogFu.classList.toggle('on', configured && fuOn);

    if (!st || !st.running || !sc) {
      bpNext.textContent = configured ? '机器人停着' : '未绑定目录';
      bpNext.className = 'cfgVal dim';
    } else {
      const fuMs = sc.followupFireAt ? Date.parse(sc.followupFireAt) : NaN;
      const prMs = sc.proactiveNextAt ? Date.parse(sc.proactiveNextAt) : NaN;
      const lastErr =
        (fuOn && sc.lastEventKind === 'followup-error') ||
        (proOn && sc.lastEventKind === 'proactive-error');
      const evMs = sc.lastEventAt ? Date.parse(sc.lastEventAt) : NaN;
      const recentErr = lastErr && Number.isFinite(evMs) && now - evMs < 30 * 60000;
      if ((fuOn && sc.activeCheck === 'followup') || (proOn && sc.activeCheck === 'proactive')) {
        bpNext.textContent = sc.activeCheck === 'followup' ? '正在检查追问' : '正在主动检查';
        bpNext.className = 'cfgVal sky';
      } else if (fuOn && Number.isFinite(fuMs) && fuMs > now - 15000) {
        const tag = sc.followupSource === 'manual' ? '自主追问' : '短追问';
        bpNext.textContent = `${fmtClock(sc.followupFireAt)} ${tag}`;
        bpNext.className = 'cfgVal' + (recentErr ? ' alert' : ' gold');
      } else if (!proOn && !fuOn) {
        bpNext.textContent = '主动和追问都关着';
        bpNext.className = 'cfgVal dim';
      } else if (!proOn) {
        bpNext.textContent = '主动已关  追问开着';
        bpNext.className = 'cfgVal dim';
      } else if (sc.pauseMode === 'until-reply') {
        bpNext.textContent = '暂停  等回复后再排';
        bpNext.className = 'cfgVal sky';
      } else if (
        (sc.pauseMode === 'until-time' || sc.pauseMode === 'until-reset') &&
        sc.pausedUntil &&
        Date.parse(sc.pausedUntil) > now
      ) {
        bpNext.textContent = `暂停至 ${fmtClock(sc.pausedUntil)}`;
        bpNext.className = 'cfgVal sky';
      } else if (Number.isFinite(prMs) && prMs > now - 15000) {
        bpNext.textContent = `${fmtClock(sc.proactiveNextAt)} 主动检查`;
        bpNext.className = 'cfgVal' + (recentErr ? ' alert' : ' gold');
      } else if (sc.proactiveSent >= 2) {
        bpNext.textContent = `已主动 ${sc.proactiveSent} 次等回复`;
        bpNext.className = 'cfgVal dim';
      } else {
        bpNext.textContent = fuOn ? '等待对话后预约' : '追问已关  主动开着';
        bpNext.className = 'cfgVal dim';
      }
    }

    const hist = sc && Array.isArray(sc.history) ? [...sc.history].reverse() : [];
    const pages = Math.max(1, Math.ceil(hist.length / BP_PER_PAGE));
    bpPage = Math.min(bpPage, pages - 1);
    if (!hist.length) {
      bpList.replaceChildren(
        Object.assign(document.createElement('div'), {
          className: 'logRow empty',
          textContent: '还没到点触发过，触发后会记这里',
        }),
      );
    } else {
      const slice = hist.slice(bpPage * BP_PER_PAGE, (bpPage + 1) * BP_PER_PAGE);
      if (customTip && !bpList.matches(':hover')) customTip = '';
      bpList.replaceChildren(...slice.map((ev) => {
        const row = document.createElement('div');
        row.className = 'bpRow';
        const tm = document.createElement('span');
        tm.className = 'bpTime';
        const clock = fmtClock(ev.at) || '--:--';
        tm.textContent = clock;
        const info = formatProactiveEvent(ev);
        const desc = document.createElement('span');
        desc.className = `bpDesc ${info.cls}`;
        desc.textContent = info.text;
        const where = ev.channelName ? ` #${ev.channelName}` : '';
        const detailTip = `${clock}${where}，${info.text}。`;
        row.addEventListener('mouseenter', () => { customTip = detailTip; refreshTip(); });
        row.addEventListener('mouseleave', () => { if (customTip === detailTip) { customTip = ''; refreshTip(); } });
        row.append(tm, desc);
        return row;
      }));
    }
    bpPrev.disabled = bpPage === 0;
    bpNextPg.disabled = bpPage >= pages - 1;
    refreshTip();
  }

  async function doBotRestart() {
    if (!desk || !desk.botRestart || botBusyRestart || botBusyToggle) return;
    botBusyRestart = true;
    if (lastBot) renderBotState(lastBot); else renderBotGrid();
    try {
      const r = await desk.botRestart();
      if (!r.ok && r.msg) showNote(`${r.msg}，点这里关掉。`);
      if (r.state) renderBotState(r.state);
    } finally {
      botBusyRestart = false;
      if (lastBot) renderBotState(lastBot); else renderBotGrid();
    }
  }

  async function doBotPickDir() {
    if (!desk || !desk.botPickDir) return;
    const r = await desk.botPickDir();
    if (!r || r.canceled) return;
    if (!r.ok && r.msg) showNote(`${r.msg}，点这里关掉。`);
    if (r.state) renderBotState(r.state);
  }

  function fmtTokens(n) {
    const v = Math.max(0, Number(n) || 0);
    if (v >= 1000000) return `${(v / 1000000).toFixed(1)}m`;
    if (v >= 10000) return `${(v / 1000).toFixed(0)}k`;
    if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
    return String(Math.round(v));
  }

  function usageHitClass(hitPct, isNewWindow) {
    if (isNewWindow && hitPct < 20) return '';
    if (hitPct >= 60) return 'gold';
    if (hitPct >= 20) return 'sky';
    return 'alert';
  }

  function botUsageHeadTip(st) {
    const u = st && st.usage;
    if (!u || (!u.windowTurns && !u.overallTurns)) {
      return '还没记到用量，在 Discord 发一条消息后就会记下缓存命中和消耗。';
    }
    const winPart = u.windowTurns
      ? `本窗 ${u.windowTurns} 轮均命中 ${u.avgHitPct}%，累计 ${fmtTokens(u.windowTotal)}，`
      : '';
    return `${winPart}全部历史 ${u.overallTurns} 轮总均命中 ${u.overallAvgHitPct}%，总输入 ${fmtTokens(u.overallInput)}，总命中 ${fmtTokens(u.overallCacheRead)}，总耗 ${fmtTokens(u.overallTotal)}。`;
  }

  function renderBotUsage() {
    const u = lastBot && lastBot.usage;
    if (!u || (!u.windowTurns && !u.overallTurns)) {
      buSummary.textContent = '等待新对话记录';
      buAvg.className = 'bpTag dim';
      buAvg.textContent = '--';
    } else {
      buSummary.textContent = u.windowTurns
        ? `本窗${u.avgHitPct}%  总均${u.overallAvgHitPct}%`
        : `总均${u.overallAvgHitPct}%  共${u.overallTurns}轮`;
      const cls = usageHitClass(u.overallAvgHitPct, u.overallTurns <= 1);
      buAvg.className = 'bpTag' + (cls ? ` ${cls}` : ' dim');
      buAvg.textContent = `耗${fmtTokens(u.windowTurns ? u.windowTotal : u.overallTotal)}`;
    }

    const hist = u && Array.isArray(u.history) ? [...u.history].reverse() : [];
    const pages = Math.max(1, Math.ceil(hist.length / BU_PER_PAGE));
    buPage = Math.min(buPage, pages - 1);
    if (!hist.length) {
      buList.replaceChildren(
        Object.assign(document.createElement('div'), {
          className: 'logRow empty',
          textContent: '在 Discord 聊一句后，这里会记下每轮缓存命中和 token 消耗',
        }),
      );
    } else {
      const slice = hist.slice(buPage * BU_PER_PAGE, (buPage + 1) * BU_PER_PAGE);
      if (customTip && !buList.matches(':hover')) customTip = '';
      buList.replaceChildren(...slice.map((ev) => {
        const row = document.createElement('div');
        row.className = 'bpRow';
        const tm = document.createElement('span');
        tm.className = 'bpTime';
        tm.textContent = fmtClock(ev.at) || '--:--';
        const desc = document.createElement('span');
        const cls = usageHitClass(ev.hitPct, ev.isNewWindow);
        desc.className = 'bpDesc' + (cls ? ` ${cls}` : '');
        const hitText = ev.isNewWindow && ev.hitPct < 20 ? '首轮建缓存' : `命中${ev.hitPct}%`;
        desc.textContent = `${ev.kind} ${hitText}  耗${fmtTokens(ev.totalTokens)}`;
        const thinkPart = ev.thinkingTokens > 0 ? `，思考 ${fmtTokens(ev.thinkingTokens)}` : '';
        const detailTip = `${ev.kind}${ev.channelName ? ` #${ev.channelName}` : ''}，输入 ${fmtTokens(ev.inputTokens)}，命中 ${fmtTokens(ev.cacheReadTokens)}，输出 ${fmtTokens(ev.outputTokens)}${thinkPart}，总耗 ${fmtTokens(ev.totalTokens)}。`;
        row.addEventListener('mouseenter', () => { customTip = detailTip; refreshTip(); });
        row.addEventListener('mouseleave', () => { if (customTip === detailTip) { customTip = ''; refreshTip(); } });
        row.append(tm, desc);
        return row;
      }));
    }
    buPrev.disabled = buPage === 0;
    buNext.disabled = buPage >= pages - 1;
    refreshTip();
  }

  // 功能卡片列表按四格一页排开，后续新增功能往这里续加即可，单页奇数项自动拉满两列。
  function buildBotModules(st) {
    const cfg = !!(st && st.configured);
    const c = (st && st.counts) || { reply: 0, mention: 0, ignore: 0 };
    const sched = formatScheduleLine(st);
    const schedSubCls = sched.alert ? 'alert' : sched.dim ? '' : 'sky';
    const u = st && st.usage;
    const lt = u && u.lastTurn;
    const hitCls = lt ? usageHitClass(lt.hitPct, lt.isNewWindow) : '';
    const useSub = !cfg
      ? '先选目录'
      : lt
        ? (lt.isNewWindow && lt.hitPct < 20
            ? `首轮  总均${u.overallAvgHitPct}%`
            : `上轮${lt.hitPct}% 总均${u.overallAvgHitPct}%`)
        : (u && u.overallTurns ? `总均${u.overallAvgHitPct}%` : '等待新对话');

    const list = [
      {
        title: '频道权限',
        sub: cfg ? `对话${c.reply} 仅@${c.mention}` : '先选目录',
        titleCls: '',
        subCls: '',
        disabled: !cfg,
        tip: '管理服务器各文字频道的回复权限，点一下切换，改完立刻生效。',
        click: openBotChannels,
      },
      {
        title: '主动追问',
        sub: cfg ? sched.text : '先选目录',
        titleCls: sched.alert ? 'alert' : cfg ? 'gold' : '',
        subCls: schedSubCls,
        disabled: !cfg,
        tip: '分别开关主动发消息和聊天追问，也能看下次时间和最近触发记录。',
        click: openBotProactive,
      },
      {
        title: '缓存消耗',
        sub: useSub,
        titleCls: hitCls === 'alert' ? 'alert' : lt ? 'gold' : '',
        subCls: hitCls,
        disabled: !cfg,
        tip: '看每轮消息的真实缓存命中率和 token 消耗，掉缓存会变红提醒。',
        click: openBotUsage,
      },
      {
        title: botBusyRestart ? '正在重启' : '重启服务',
        sub: botBusyRestart ? '稍等几秒上线' : '不丢聊天缓存',
        titleCls: '',
        subCls: '',
        disabled: !cfg || botBusyRestart || botBusyToggle,
        tip: '把机器人关了再重新拉起来，不会重开聊天窗口也不丢缓存。',
        click: doBotRestart,
      },
    ];
    if (!cfg) {
      list.unshift({
        title: '选择目录',
        sub: '自动未找到，点此选档',
        titleCls: 'gold',
        subCls: '',
        disabled: false,
        tip: '没自动找到本机机器人文件夹，点这里手动选一下。',
        click: doBotPickDir,
      });
    }
    return list;
  }

  function renderBotGrid() {
    const all = buildBotModules(lastBot);
    const pages = Math.max(1, Math.ceil(all.length / MOD_PER_PAGE));
    modPage = Math.min(modPage, pages - 1);
    const slice = all.slice(modPage * MOD_PER_PAGE, (modPage + 1) * MOD_PER_PAGE);
    const oddLast = slice.length % 2 === 1;
    if (customTip && !botGrid.matches(':hover')) customTip = '';
    botGrid.replaceChildren(...slice.map((m, idx) => {
      const btn = document.createElement('button');
      btn.className = 'botTile' + (oddLast && idx === slice.length - 1 ? ' wide' : '');
      btn.disabled = !!m.disabled;
      const t = document.createElement('span');
      t.className = 'btTitle' + (m.titleCls ? ` ${m.titleCls}` : '');
      t.textContent = m.title;
      const s = document.createElement('span');
      s.className = 'btSub' + (m.subCls ? ` ${m.subCls}` : '');
      s.textContent = m.sub;
      btn.append(t, s);
      btn.onclick = () => { customTip = ''; refreshTip(); m.click(); };
      btn.addEventListener('mouseenter', () => { customTip = m.tip; refreshTip(); });
      btn.addEventListener('mouseleave', () => { if (customTip === m.tip) { customTip = ''; refreshTip(); } });
      return btn;
    }));
    bPrev.disabled = modPage === 0;
    bNext.disabled = modPage >= pages - 1;
    refreshTip();
  }

  function botBoxTip(st) {
    if (!st || !st.configured) return '还没绑定本机机器人目录，点下面选择目录选好就能用。';
    const c = st.counts || { reply: 0, mention: 0, ignore: 0 };
    const chSummary = `频道对话 ${c.reply} 个，仅@ ${c.mention} 个，不响 ${c.ignore} 个。`;
    const sc = st.schedule;
    if (!st.running || !sc) return `机器人目前停着，${chSummary}`;

    const now = Date.now();
    const proOn = sc.proactiveEnabled !== false;
    const fuOn = sc.followupEnabled !== false;
    const fuMs = sc.followupFireAt ? Date.parse(sc.followupFireAt) : NaN;
    if (fuOn && Number.isFinite(fuMs) && fuMs > now - 15000) {
      const kind = sc.followupSource === 'manual' ? '自主追发' : '短静默检查';
      const where = sc.followupChannel ? `#${sc.followupChannel} ` : '';
      return `排着 ${where}${kind}，到点判断是否开口，已追 ${sc.followupSent} 次。${chSummary}`;
    }
    const prMs = sc.proactiveNextAt ? Date.parse(sc.proactiveNextAt) : NaN;
    if (proOn && Number.isFinite(prMs) && prMs > now - 15000) {
      return `排着长静默主动检查，到点看要不要开口，已主动未回 ${sc.proactiveSent} 次。${chSummary}`;
    }
    if (!proOn && !fuOn) return `主动发消息和短追问现在都关着，${chSummary}`;
    if (!proOn) return `长静默主动关着，聊天短追问开着，${chSummary}`;
    if (!fuOn) return `聊天短追问关着，长静默主动开着，${chSummary}`;
    if (sc.pauseMode) return `主动检查暂时收着等条件恢复，${chSummary}`;
    return `等有新对话就会自动排下次检查时间，${chSummary}`;
  }

  function renderBotState(st) {
    if (!st) return;
    lastBot = st;
    if (!st.configured) {
      botHead.className = 'botStatus drift';
      botHead.textContent = '未绑定机器人';
      bToggle.textContent = '启动';
      bToggle.classList.remove('on', 'warn');
      bToggle.disabled = true;
    } else {
      botHead.className = 'botStatus' + (st.running ? '' : ' drift');
      botHead.textContent = st.running
        ? (st.botTag ? `运行中  ${st.botTag}` : '机器人运行中')
        : '机器人已停止';
      bToggle.disabled = botBusyToggle || botBusyRestart;
      bToggle.textContent = botBusyToggle
        ? botToggleAction
        : botBusyRestart
          ? '重启'
          : (st.running ? '停止' : '启动');
      bToggle.classList.toggle('warn', !botBusyToggle && !botBusyRestart && !!st.running);
      bToggle.classList.toggle('on', !botBusyToggle && !botBusyRestart && !st.running);
    }
    renderBotGrid();
    if (!botCh.hidden) renderBotChannels();
    if (!botPro.hidden) renderBotProactive();
    if (!botUse.hidden) renderBotUsage();
    refreshTip();
  }

  function openBot() {
    if (!bot.hidden && botCh.hidden && botPro.hidden && botUse.hidden) { closePanels(); return; }
    closePanels(bot);
    bot.hidden = false;
    renderBotGrid();
    syncBarActive();
    if (desk && desk.botRefresh) desk.botRefresh().then(renderBotState).catch(() => {});
  }

  function openBotChannels() {
    chPage = 0;
    closePanels(botCh);
    botCh.hidden = false;
    renderBotChannels();
    syncBarActive();
    if (desk && desk.getBotState) desk.getBotState().then(renderBotState).catch(() => {});
  }

  function openBotProactive() {
    bpPage = 0;
    closePanels(botPro);
    botPro.hidden = false;
    renderBotProactive();
    syncBarActive();
    if (desk && desk.getBotState) desk.getBotState().then(renderBotState).catch(() => {});
  }

  function openBotUsage() {
    buPage = 0;
    closePanels(botUse);
    botUse.hidden = false;
    renderBotUsage();
    syncBarActive();
    if (desk && desk.getBotState) desk.getBotState().then(renderBotState).catch(() => {});
  }

  bBot.onclick = openBot;
  bPrev.onclick = () => { modPage--; renderBotGrid(); };
  bNext.onclick = () => { modPage++; renderBotGrid(); };
  bRefresh.onclick = () => {
    if (desk && desk.botRefresh) desk.botRefresh().then(renderBotState).catch(() => {});
    else renderBotGrid();
  };
  bcBack.onclick = () => { closePanels(bot); bot.hidden = false; renderBotGrid(); syncBarActive(); };
  bpBack.onclick = () => { closePanels(bot); bot.hidden = false; renderBotGrid(); syncBarActive(); };
  buBack.onclick = () => { closePanels(bot); bot.hidden = false; renderBotGrid(); syncBarActive(); };
  bcPrev.onclick = () => { chPage--; renderBotChannels(); };
  bcNext.onclick = () => { chPage++; renderBotChannels(); };
  bpPrev.onclick = () => { bpPage--; renderBotProactive(); };
  bpNextPg.onclick = () => { bpPage++; renderBotProactive(); };
  buPrev.onclick = () => { buPage--; renderBotUsage(); };
  buNext.onclick = () => { buPage++; renderBotUsage(); };
  bpRefresh.onclick = () => {
    if (desk && desk.botRefresh) desk.botRefresh().then(renderBotState).catch(() => {});
    else renderBotProactive();
  };
  buRefresh.onclick = () => {
    if (desk && desk.botRefresh) desk.botRefresh().then(renderBotState).catch(() => {});
    else renderBotUsage();
  };

  // 网络主页和三个二级设置页。
  const netHead = document.getElementById('netHead');
  const netTunTag = document.getElementById('netTunTag');
  const nBoot = document.getElementById('nBoot');
  const nBootT = document.getElementById('nBootT');
  const nBootS = document.getElementById('nBootS');
  const nGuard = document.getElementById('nGuard');
  const nGuardT = document.getElementById('nGuardT');
  const nGuardS = document.getElementById('nGuardS');
  const nLock = document.getElementById('nLock');
  const nLockT = document.getElementById('nLockT');
  const nLockS = document.getElementById('nLockS');
  const nSetup = document.getElementById('nSetup');
  const nSetupT = document.getElementById('nSetupT');
  const nSetupS = document.getElementById('nSetupS');
  const nRefresh = document.getElementById('nRefresh');
  const nLaunch = document.getElementById('nLaunch');
  const nKill = document.getElementById('nKill');

  const nbTag = document.getElementById('nbTag');
  const nbAuto = document.getElementById('nbAuto');
  const nbAutoT = document.getElementById('nbAutoT');
  const nbAutoS = document.getElementById('nbAutoS');
  const nbTun = document.getElementById('nbTun');
  const nbTunT = document.getElementById('nbTunT');
  const nbTunS = document.getElementById('nbTunS');
  const nbBack = document.getElementById('nbBack');

  const ngTag = document.getElementById('ngTag');
  const ngSwitch = document.getElementById('ngSwitch');
  const ngSwitchT = document.getElementById('ngSwitchT');
  const ngSwitchS = document.getElementById('ngSwitchS');
  const ngMode = document.getElementById('ngMode');
  const ngModeT = document.getElementById('ngModeT');
  const ngModeS = document.getElementById('ngModeS');
  const ngBack = document.getElementById('ngBack');

  const nsExe = document.getElementById('nsExe');
  const nsPick = document.getElementById('nsPick');
  const nsAuth = document.getElementById('nsAuth');
  const nsAuthT = document.getElementById('nsAuthT');
  const nsAuthS = document.getElementById('nsAuthS');
  const nsBack = document.getElementById('nsBack');

  let lastNet = null;
  let netAuthBusy = false;

  function shortExe(p) {
    if (!p) return '未找到';
    const parts = String(p).split(/[\\/]/);
    return parts[parts.length - 1] || p;
  }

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
    bNet.classList.toggle('alert', heart === 'alert');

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

    if (st.blocked) {
      netTunTag.textContent = '防漏中';
      netTunTag.className = 'bpTag alert';
    } else if (st.tunUp) {
      netTunTag.textContent = 'TUN已开';
      netTunTag.className = 'bpTag';
    } else {
      netTunTag.textContent = 'TUN未开';
      netTunTag.className = 'bpTag dim';
    }

    // 主页四块分区格。
    nBootT.className = 'btTitle' + (autoLaunch ? ' gold' : '');
    if (!autoLaunch) {
      nBootS.textContent = '未开自启';
      nBootS.className = 'btSub';
    } else if (autoTun) {
      nBootS.textContent = authed ? '梯子开  TUN开' : '梯子开  TUN待授权';
      nBootS.className = 'btSub' + (authed ? ' gold' : ' alert');
    } else {
      nBootS.textContent = '只开梯子  不开TUN';
      nBootS.className = 'btSub';
    }

    const modeName = isGlobal ? '全局' : '精准';
    nGuardT.className = 'btTitle' + (st.blocked ? ' alert' : killSwitch ? ' gold' : '');
    nGuardS.textContent = st.blocked ? `${modeName}拦截中` : killSwitch ? `${modeName}防漏已开` : '防漏未开';
    nGuardS.className = 'btSub' + (st.blocked ? ' alert' : '');

    nLockT.className = 'btTitle' + (st.expectedCountry ? ' gold' : '');
    nLockS.textContent = st.expectedCountry ? `盯着 ${st.expectedName || st.expectedCountry}` : '不限地区';
    nLockS.className = 'btSub' + (st.expectedCountry ? ' sky' : '');

    const appName = st.proxyName || shortExe(cfg.proxyExe).replace(/\.exe$/i, '') || '代理';
    nSetupT.className = 'btTitle' + (!authed ? ' alert' : '');
    nSetupS.textContent = `${appName}  ${authed ? '已放行' : '点去授权'}`;
    nSetupS.className = 'btSub' + (!authed ? ' alert' : '');

    nKill.textContent = st.blocked ? '恢复' : '断网';
    nKill.classList.toggle('warn', !!st.blocked);
    nKill.classList.remove('on');

    // 二级页：开机启动。
    nbTag.textContent = authed ? '免弹窗就绪' : '需先授权';
    nbTag.className = 'bpTag' + (authed ? '' : ' alert');
    nbAutoT.className = 'btTitle' + (autoLaunch ? ' gold' : '');
    nbAutoS.textContent = autoLaunch ? '已开 随小窝自启' : '已关 仅手动拉起';
    nbAutoS.className = 'btSub' + (autoLaunch ? ' gold' : '');
    nbTunT.className = 'btTitle' + (autoTun ? ' gold' : '');
    nbTunS.textContent = !autoTun
      ? '已关 普通代理'
      : authed
        ? '已开 免弹窗启动'
        : '已开 需先授权';
    nbTunS.className = 'btSub' + (!autoTun ? '' : authed ? ' gold' : ' alert');

    // 二级页：断网防漏。
    ngTag.textContent = st.blocked ? '拦截中' : killSwitch ? '已开启' : '已关闭';
    ngTag.className = 'bpTag' + (st.blocked ? ' alert' : killSwitch ? '' : ' dim');
    ngSwitchT.className = 'btTitle' + (killSwitch ? ' gold' : '');
    ngSwitchS.textContent = killSwitch ? '已开 断梯子护着' : '已关 不拦联网';
    ngSwitchS.className = 'btSub' + (killSwitch ? ' gold' : '');
    ngModeT.textContent = isGlobal ? '全局拦截' : '精准拦截';
    ngModeT.className = 'btTitle' + (isGlobal ? ' gold' : '');
    ngModeS.textContent = isGlobal ? '全电脑暂停联网' : 'Discord 与 Chrome 等';
    ngModeS.className = 'btSub' + (isGlobal ? ' sky' : '');

    // 二级页：程序与授权。
    nsExe.textContent = shortExe(cfg.proxyExe);
    nsAuthT.className = 'btTitle' + (authed ? ' gold' : ' alert');
    nsAuthS.textContent = netAuthBusy
      ? '正在申请管理员授权'
      : authed
        ? '已放行 断网与开 TUN 免确认'
        : '未授权 点一下放行防漏与开 TUN';
    nsAuthS.className = 'btSub' + (netAuthBusy ? ' sky' : authed ? ' gold' : ' alert');

    refreshTip();
  }

  function showNetPanel(target) {
    closePanels(target);
    target.hidden = false;
    syncBarActive();
  }

  function openNet() {
    if (!net.hidden && netBoot.hidden && netGuard.hidden && netSetup.hidden) { closePanels(); return; }
    showNetPanel(net);
    if (desk && desk.getNetState) desk.getNetState().then(renderNetState).catch(() => {});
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

  bNet.onclick = openNet;
  Nest.onHeartClick = () => {
    showNetPanel(net);
    if (desk && desk.getNetState) desk.getNetState().then(renderNetState).catch(() => {});
  };
  nBoot.onclick = () => showNetPanel(netBoot);
  nGuard.onclick = () => showNetPanel(netGuard);
  nSetup.onclick = () => showNetPanel(netSetup);
  nbBack.onclick = () => showNetPanel(net);
  ngBack.onclick = () => showNetPanel(net);
  nsBack.onclick = () => showNetPanel(net);

  nLock.onclick = () => {
    if (!lastNet) return;
    if (lastNet.expectedCountry) {
      saveNetPatch({ expectedCountry: '' });
    } else if (lastNet.country) {
      saveNetPatch({ expectedCountry: lastNet.country });
    } else {
      showNote('先连上梯子刷出当前地区再点锁区，点这里关掉。');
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

  // 点击面板外部收起当前弹窗。
  window.addEventListener('pointerdown', (ev) => {
    const openPanel = panels.find((p) => !p.hidden);
    if (!openPanel || openPanel.contains(ev.target) || bar.contains(ev.target)) return;
    ev.stopPropagation();
    closePanels();
  }, true);

  // 桌面窗口界面，包括贴边拖窗口，小屋管理卡片，网络控制和自动更新。
  const mVer = document.getElementById('mVer');
  const pPin = document.getElementById('pPin');
  const pPinT = document.getElementById('pPinT');
  const pPinS = document.getElementById('pPinS');
  const pAuto = document.getElementById('pAuto');
  const pAutoT = document.getElementById('pAutoT');
  const pAutoS = document.getElementById('pAutoS');
  const pUpdate = document.getElementById('pUpdate');
  const pQuit = document.getElementById('pQuit');

  function renderManageInfo(pinned, autoStart, ver) {
    if (ver) mVer.textContent = `v${ver}`;
    pPinT.className = 'btTitle' + (pinned ? ' gold' : '');
    pPinS.textContent = pinned ? '已开 浮在最上层' : '已关 正常叠放';
    pPinS.className = 'btSub' + (pinned ? ' gold' : '');
    pAutoT.className = 'btTitle' + (autoStart ? ' gold' : '');
    pAutoS.textContent = autoStart ? '已开 随电脑启动' : '已关 仅手动打开';
    pAutoS.className = 'btSub' + (autoStart ? ' gold' : '');
  }

  if (desk) {
    let edgePointer = null;
    window.addEventListener('mousemove', (ev) => {
      lastPtrX = ev.clientX;
      if (edgePointer === null && handPointer === null) updateIgnoreMouse(ev.clientX);
    });
    window.addEventListener('blur', () => {
      if (!sidebarOpen && desk.setIgnoreMouse) {
        lastIgnore = true;
        desk.setIgnoreMouse(true);
      }
    });
    const startDrag = (el, ev) => {
      edgePointer = ev.pointerId;
      if (desk.setIgnoreMouse) { lastIgnore = false; desk.setIgnoreMouse(false); }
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

    bar.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || ev.target.closest('button') || edgePointer !== null) return;
      startDrag(bar, ev);
    });
    bar.addEventListener('pointermove', (ev) => moveDrag(bar, ev));
    bar.addEventListener('lostpointercapture', endDrag);

    let curPin = true;
    let curAuto = true;
    let appVer = '';

    async function syncManageFlags() {
      const [pinned, autoStart, ver] = await Promise.all([
        desk.isPinned(),
        desk.isAutoStart(),
        desk.getVersion ? desk.getVersion() : Promise.resolve(''),
      ]);
      curPin = pinned;
      curAuto = autoStart;
      if (ver) appVer = ver;
      renderManageInfo(curPin, curAuto, appVer);
    }

    function openManage() {
      if (!manage.hidden) { closePanels(); return; }
      closePanels(manage);
      manage.hidden = false;
      syncBarActive();
      syncManageFlags().catch(() => {});
    }
    bManage.onclick = openManage;

    copy.onclick = async () => {
      let ok = false;
      try { ok = await desk.copy(Nest.log.text() || '没有记录'); } catch (e) { Nest.log.error(e); }
      copy.textContent = ok ? '好啦' : '没成';
      setTimeout(() => { copy.textContent = '复制'; }, 1200);
    };

    pPin.onclick = async () => {
      curPin = await desk.togglePin();
      renderManageInfo(curPin, curAuto, appVer);
    };
    pAuto.onclick = async () => {
      curAuto = await desk.toggleAutoStart();
      renderManageInfo(curPin, curAuto, appVer);
    };
    pQuit.onclick = () => desk.quit();

    if (desk.onUpdateStatus) {
      desk.onUpdateStatus((s) => {
        if (!s) return;
        if (s.state === 'checking') pUpdate.textContent = '正在查';
        else if (s.state === 'downloading') pUpdate.textContent = `下载 ${s.pct || 0}%`;
        else if (s.state === 'installing') pUpdate.textContent = '正在装';
      });
    }

    pUpdate.onclick = async () => {
      if (pUpdate.disabled) return;
      pUpdate.disabled = true;
      pUpdate.textContent = '正在查';
      const r = await desk.update();
      if (r.ok) {
        pUpdate.textContent = r.latest ? '已是最新' : '准备重开';
        if (r.latest) setTimeout(() => { pUpdate.textContent = '检查更新'; pUpdate.disabled = false; }, 2200);
        return;
      }
      showNote(`没更上，${r.msg}，点这里关掉。`);
      pUpdate.textContent = '没更上';
      setTimeout(() => { pUpdate.textContent = '检查更新'; pUpdate.disabled = false; }, 3000);
    };

    // 网络按钮动作。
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
      if (!desk.netLaunch || nLaunch.disabled) return;
      nLaunch.disabled = true;
      nLaunch.textContent = '拉着';
      try {
        const r = await desk.netLaunch();
        if (!r.ok) showNote(`${r.msg || '拉起失败'}，点这里关掉。`);
        else if (r.alreadyRunning) showNote('梯子已经连着了，点这里关掉。');
        if (r.state) renderNetState(r.state);
      } finally {
        nLaunch.textContent = '拉起';
        nLaunch.disabled = false;
      }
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

    nsPick.onclick = async () => {
      if (!desk.netPickExe) return;
      const picked = await desk.netPickExe();
      if (picked) await saveNetPatch({ proxyExe: picked });
    };

    nsAuth.onclick = async () => {
      if (!desk.netInstallGuard || netAuthBusy) return;
      netAuthBusy = true;
      nsAuth.disabled = true;
      if (lastNet) renderNetState(lastNet);
      try {
        const r = await desk.netInstallGuard();
        if (!r.ok) showNote(`${r.msg || '授权没完成'}，点这里关掉。`);
        else showNote('授权放行好了，以后防漏和开机开 TUN 都不再弹框，点这里关掉。');
        if (r.state) renderNetState(r.state);
      } finally {
        netAuthBusy = false;
        nsAuth.disabled = false;
        if (lastNet) renderNetState(lastNet);
      }
    };

    if (desk.onNetState) desk.onNetState(renderNetState);
    if (desk.onBotState) desk.onBotState(renderBotState);

    // 机器人总开关和默认新频道规则动作。
    bToggle.onclick = async () => {
      if (bToggle.disabled || botBusyToggle || botBusyRestart) return;
      const stopping = !!(lastBot && lastBot.running);
      botBusyToggle = true;
      botToggleAction = stopping ? '停着' : '起着';
      if (lastBot) renderBotState(lastBot);
      try {
        const r = stopping ? await desk.botStop() : await desk.botStart();
        if (!r.ok && r.msg) showNote(`${r.msg}，点这里关掉。`);
        if (r.state) renderBotState(r.state);
      } finally {
        botBusyToggle = false;
        botToggleAction = '';
        if (lastBot) renderBotState(lastBot);
      }
    };

    bcDef.onclick = async () => {
      if (!desk.botSetDefault || !lastBot) return;
      const cur = lastBot.defaultMode || 'ignore';
      const next = cur === 'ignore' ? 'mention' : cur === 'mention' ? 'reply' : 'ignore';
      const r = await desk.botSetDefault(next);
      if (!r.ok && r.msg) showNote(`${r.msg}，点这里关掉。`);
      if (r.state) renderBotState(r.state);
    };

    bpTogPro.onclick = async () => {
      if (!desk.botSetSchedule || !lastBot || !lastBot.configured) return;
      const cur = !lastBot.schedule || lastBot.schedule.proactiveEnabled !== false;
      const r = await desk.botSetSchedule({ proactiveEnabled: !cur });
      if (!r.ok && r.msg) showNote(`${r.msg}，点这里关掉。`);
      if (r.state) renderBotState(r.state);
    };

    bpTogFu.onclick = async () => {
      if (!desk.botSetSchedule || !lastBot || !lastBot.configured) return;
      const cur = !lastBot.schedule || lastBot.schedule.followupEnabled !== false;
      const r = await desk.botSetSchedule({ followupEnabled: !cur });
      if (!r.ok && r.msg) showNote(`${r.msg}，点这里关掉。`);
      if (r.state) renderBotState(r.state);
    };

    if (desk.getSidebar) {
      desk.getSidebar().then((open) => {
        Nest.room.setCabinet(open, true);
        applySidebar(open, false, true);
      }).catch(() => {});
    }
    if (desk.getNetState) desk.getNetState().then(renderNetState).catch(() => {});
    if (desk.getBotState) desk.getBotState().then(renderBotState).catch(() => {});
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
    renderBotState({
      configured: true,
      running: true,
      botTag: 'demo#0001',
      defaultMode: 'ignore',
      channels: [
        { id: '1', name: 'chat', special: '', mode: 'reply' },
        { id: '2', name: 'notes', special: '', mode: 'mention' },
        { id: '3', name: 'quiet', special: '', mode: 'ignore' },
      ],
      counts: { reply: 1, mention: 1, ignore: 1, special: 0 },
      schedule: { proactiveEnabled: true, followupEnabled: true, history: [] },
    });
    bcDef.onclick = () => {
      if (!lastBot) return;
      const cur = lastBot.defaultMode || 'ignore';
      lastBot.defaultMode = cur === 'ignore' ? 'mention' : cur === 'mention' ? 'reply' : 'ignore';
      renderBotState(lastBot);
    };
    bpTogPro.onclick = () => {
      if (!lastBot || !lastBot.schedule) return;
      lastBot.schedule.proactiveEnabled = !lastBot.schedule.proactiveEnabled;
      renderBotState(lastBot);
    };
    bpTogFu.onclick = () => {
      if (!lastBot || !lastBot.schedule) return;
      lastBot.schedule.followupEnabled = !lastBot.schedule.followupEnabled;
      renderBotState(lastBot);
    };
    let demoPin = true;
    let demoAuto = true;
    bManage.onclick = () => {
      if (!manage.hidden) { closePanels(); return; }
      closePanels(manage);
      renderManageInfo(demoPin, demoAuto, '0.2.17');
      manage.hidden = false;
      syncBarActive();
    };
    pPin.onclick = () => { demoPin = !demoPin; renderManageInfo(demoPin, demoAuto, '0.2.17'); };
    pAuto.onclick = () => { demoAuto = !demoAuto; renderManageInfo(demoPin, demoAuto, '0.2.17'); };
  }

  // 主循环，每帧先算再画，预览模式由外部逐帧推进。
  const params = new URLSearchParams(location.search);
  Nest.minutes = () => {
    if (!params.has('hour')) { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
    return (+params.get('hour') * 60 + Nest.clock * (+params.get('warp') || 0)) % 1440;
  };
  Nest.clock = 0;

  if (params.get('sidebar') === '1') {
    Nest.room.setCabinet(true, true);
    applySidebar(true, false, true);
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
