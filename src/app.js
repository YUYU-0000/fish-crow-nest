// 屋里的鼠标手势，拖窗口，右键菜单，记录纸条，更新进度，以及主循环。
(() => {
  const cvs = document.getElementById('room');
  const EDGE_ZONE = 12;
  Nest.onEdge = (ev) => ev.clientX < EDGE_ZONE || ev.clientY < EDGE_ZONE ||
    ev.clientX > innerWidth - EDGE_ZONE || ev.clientY > innerHeight - EDGE_ZONE;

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
  let handPointer = null;
  cvs.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || Nest.onEdge(ev) || handPointer !== null) return;
    handPointer = ev.pointerId;
    hand.down(...toCanvas(ev));
    cvs.setPointerCapture(ev.pointerId);
  });
  cvs.addEventListener('pointermove', (ev) => {
    if (handPointer !== null && ev.pointerId !== handPointer) return;
    hand.move(...toCanvas(ev));
  });
  const endHand = (ev) => {
    if (ev.pointerId !== handPointer) return;
    handPointer = null;
    hand.up();
  };
  cvs.addEventListener('pointerup', endHand);
  cvs.addEventListener('pointercancel', endHand);
  Nest.hand = hand;

  // 桌面窗口界面，包括贴边拖窗口，右键菜单，记录纸条和自动更新
  const desk = window.desk;
  if (desk) {
    let edgePointer = null;
    cvs.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || !Nest.onEdge(ev) || edgePointer !== null) return;
      edgePointer = ev.pointerId;
      cvs.setPointerCapture(ev.pointerId);
      desk.grab(ev.screenX, ev.screenY);
    });
    cvs.addEventListener('pointermove', (ev) => {
      if (edgePointer === ev.pointerId && cvs.hasPointerCapture(ev.pointerId)) desk.drag(ev.screenX, ev.screenY);
      else if (edgePointer === null) cvs.classList.toggle('edge', Nest.onEdge(ev));
    });
    cvs.addEventListener('lostpointercapture', (ev) => {
      if (ev.pointerId !== edgePointer) return;
      edgePointer = null;
      desk.release();
    });

    const menu = document.getElementById('menu');
    const mPin = document.getElementById('mPin');
    const mAuto = document.getElementById('mAuto');
    const mUpdate = document.getElementById('mUpdate');
    const note = document.getElementById('note');
    note.onclick = () => { note.hidden = true; };

    window.addEventListener('contextmenu', async (ev) => {
      ev.preventDefault();
      menu.hidden = false;
      const r = menu.getBoundingClientRect();
      menu.style.left = Math.min(ev.clientX, innerWidth - r.width - 2) + 'px';
      menu.style.top = Math.min(ev.clientY, innerHeight - r.height - 2) + 'px';
      mPin.classList.toggle('on', await desk.isPinned());
      mAuto.classList.toggle('on', await desk.isAutoStart());
    });
    window.addEventListener('pointerdown', (ev) => {
      if (!menu.contains(ev.target)) menu.hidden = true;
    });

    // 记录纸条，一页三条翻页看
    const log = document.getElementById('log');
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

    const closeLog = () => { log.hidden = true; clear.textContent = '清空'; };
    document.getElementById('mLog').onclick = () => {
      menu.hidden = true;
      page = 0;
      showLog();
      log.hidden = false;
    };
    prev.onclick = () => { page--; showLog(); };
    next.onclick = () => { page++; showLog(); };
    copy.onclick = async () => {
      let ok = false;
      try { ok = await desk.copy(Nest.log.text() || '没有记录'); } catch (e) { Nest.log.error(e); }
      copy.textContent = ok ? '好啦' : '没成';
      setTimeout(() => { copy.textContent = '复制'; }, 1200);
    };
    clear.onclick = () => {
      if (clear.textContent !== '确定') {
        clear.textContent = '确定';
        return setTimeout(() => { clear.textContent = '清空'; }, 2000);
      }
      Nest.log.clear();
      clear.textContent = '清空';
      showLog();
    };
    document.getElementById('logClose').onclick = closeLog;
    window.addEventListener('pointerdown', (ev) => {
      if (log.hidden || log.contains(ev.target)) return;
      ev.stopPropagation();
      closeLog();
    }, true);

    mPin.onclick = async () => mPin.classList.toggle('on', await desk.togglePin());
    mAuto.onclick = async () => mAuto.classList.toggle('on', await desk.toggleAutoStart());
    document.getElementById('mQuit').onclick = () => desk.quit();

    if (desk.onUpdateStatus) {
      desk.onUpdateStatus((s) => {
        if (!s) return;
        if (s.state === 'checking') mUpdate.textContent = '查着';
        else if (s.state === 'downloading') mUpdate.textContent = `${s.pct || 0}%`;
        else if (s.state === 'installing') mUpdate.textContent = '在装';
      });
    }

    mUpdate.onclick = async () => {
      if (mUpdate.disabled) return;
      mUpdate.disabled = true;
      mUpdate.textContent = '查着';
      const r = await desk.update();
      if (r.ok) {
        mUpdate.textContent = r.latest ? '最新' : '重开';
        if (r.latest) setTimeout(() => { mUpdate.textContent = '更新'; mUpdate.disabled = false; }, 2200);
        return;
      }
      note.textContent = `没更上，${r.msg}，点这里关掉。`;
      note.hidden = false;
      mUpdate.textContent = '没成';
      setTimeout(() => { mUpdate.textContent = '更新'; mUpdate.disabled = false; }, 3000);
    };
  }

  // 主循环，每帧先算再画，预览模式由外部逐帧推进
  const params = new URLSearchParams(location.search);
  Nest.minutes = () => {
    if (!params.has('hour')) { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
    return (+params.get('hour') * 60 + Nest.clock * (+params.get('warp') || 0)) % 1440;
  };
  Nest.clock = 0;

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
