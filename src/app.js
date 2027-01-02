// 屋里的鼠标手势，抓拎抛放，以及画面主循环。
(() => {
  const { clamp } = Nest;
  const cvs = document.getElementById('room');
  const EDGE_ZONE = 12;

  Nest.onEdge = (ev) => {
    const r = cvs.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    return x < EDGE_ZONE || y < EDGE_ZONE || x > r.width - EDGE_ZONE || y > r.height - EDGE_ZONE;
  };

  // 屋里的鼠标，点中重叠物体时挑中心最近的，同时记鼠标停留位置给鼠标互动用。
  const hand = { x: 0, y: 0, holding: null, trail: [], press: null, pending: null, inRoom: false, movedAt: 0 };
  const HOLD_SEC = 0.25, HOLD_MOVE = 2, MAX_V = 260;
  const HOLD = { x0: 10, x1: 110, y0: 3, y1: 66 };
  const clampHold = () => {
    hand.x = clamp(hand.x, HOLD.x0, HOLD.x1);
    hand.y = clamp(hand.y, HOLD.y0, HOLD.y1);
  };

  hand.down = (x, y) => {
    hand.x = x; hand.y = y;
    hand.inRoom = true;
    hand.movedAt = Nest.clock;
    if (Nest.visitors?.hitFloat?.(x, y) || Nest.visitors?.hitEgg?.(x, y)) { hand.press = { x, y }; return false; }
    const dist = (h) => { const c = h.center(); return Math.hypot(c.x - x, c.y - y); };
    const hits = [
      Nest.shineActs.handle,
      ...(Nest.trinkets?.handle ? [Nest.trinkets.handle] : []),
      ...(Nest.feed?.handle ? [Nest.feed.handle] : []),
      ...[...Nest.creatures].reverse(),
      Nest.props.handle,
      ...(Nest.gramo?.handle ? [Nest.gramo.handle] : []),
    ].filter((h) => h.hit(x, y));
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
    if (!hand.inRoom || Math.hypot(x - hand.x, y - hand.y) >= 1.5) hand.movedAt = Nest.clock;
    hand.inRoom = true;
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
    if (p && Math.hypot(hand.x - p.x, hand.y - p.y) < 3) {
      if (!Nest.actsMore?.onClick?.(p.x, p.y)) Nest.room.click(p.x, p.y);
    }
    if (hand.pending) {
      const w = hand.pending.who;
      if (w.poke) w.poke(); else Nest.acts.poke(w);
      hand.pending = null;
    }
    const who = hand.holding;
    if (!who) return;
    hand.holding = null;
    const a = hand.trail[0], dt = Math.max(0.016, Nest.clock - a.t);
    who.throwAt(hand.x, hand.y - 1, clamp((hand.x - a.x) / dt, -MAX_V, MAX_V), clamp((hand.y - a.y) / dt, -MAX_V, MAX_V));
  };

  const toCanvas = (ev) => {
    const r = cvs.getBoundingClientRect();
    return [(ev.clientX - r.left) * 120 / r.width, (ev.clientY - r.top) * 90 / r.height];
  };
  const onHotspot = (x, y) =>
    Nest.room.isHotspot(x, y) ||
    !!Nest.updateLetter?.hitLetter?.(x, y);

  let handPointer = null;
  let roomTip = '';
  const clearRoomTip = () => {
    if (!roomTip) return;
    Nest.ui?.clearCustomTip?.(roomTip);
    roomTip = '';
  };
  cvs.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || Nest.onEdge(ev) || handPointer !== null) return;
    const [rx, ry] = toCanvas(ev);
    if (Nest.eggs?.isPlaying?.()) return;
    if (Nest.updateLetter?.hitLetter?.(rx, ry)) {
      Nest.updateLetter.openLetter();
      return;
    }
    handPointer = ev.pointerId;
    hand.down(rx, ry);
    try { cvs.setPointerCapture(ev.pointerId); } catch {}
  });
  cvs.addEventListener('pointermove', (ev) => {
    if (handPointer !== null && ev.pointerId !== handPointer) return;
    const [x, y] = toCanvas(ev);
    hand.move(x, y);
    if (handPointer === null) {
      const edge = Nest.onEdge(ev);
      cvs.classList.toggle('edge', edge);
      cvs.classList.toggle('point', !edge && onHotspot(x, y));
      const bt = !edge && !Nest.ui?.hasOpenPanel?.() ? (Nest.visitors?.boxTipAt?.(x, y) || '') : '';
      if (bt) {
        if (roomTip !== bt) { roomTip = bt; Nest.ui?.setCustomTip?.(bt); }
      } else {
        clearRoomTip();
      }
    }
  });
  // 窗口没点焦但鼠标划进小屋时，也能通过 mousemove 实时更新鼠标位置。
  window.addEventListener('mousemove', (ev) => {
    if (handPointer !== null) return;
    const r = cvs.getBoundingClientRect();
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) {
      hand.inRoom = false;
      return;
    }
    hand.move((ev.clientX - r.left) * 120 / r.width, (ev.clientY - r.top) * 90 / r.height);
  });
  const endHand = (ev) => {
    if (ev.pointerId !== handPointer) return;
    handPointer = null;
    hand.up();
  };
  cvs.addEventListener('pointerup', endHand);
  cvs.addEventListener('pointercancel', endHand);
  cvs.addEventListener('lostpointercapture', endHand);
  cvs.addEventListener('pointerleave', () => { if (handPointer === null) { hand.inRoom = false; clearRoomTip(); } });
  document.addEventListener('mouseleave', () => { if (handPointer === null) { hand.inRoom = false; clearRoomTip(); } });
  // 接收主进程同步的系统鼠标坐标，离开小屋或打开面板时立刻清空停驻状态。
  if (window.desk && window.desk.onCursor) {
    window.desk.onCursor((s) => {
      if (handPointer !== null) return;
      if (!s || !s.inside || Nest.ui?.hasOpenPanel?.()) {
        hand.inRoom = false;
        return;
      }
      const r = cvs.getBoundingClientRect();
      if (s.x < r.left || s.x > r.right || s.y < r.top || s.y > r.bottom) {
        hand.inRoom = false;
        return;
      }
      hand.move((s.x - r.left) * 120 / r.width, (s.y - r.top) * 90 / r.height);
    });
  }
  Nest.hand = hand;

  Nest.ui.initWindowDrag(cvs, () => handPointer !== null);

  // 主循环，每帧先算再画，预览模式由外部逐帧推进。
  const params = new URLSearchParams(location.search);
  const warp = params.has('warp') ? (+params.get('warp') || 0) : 0;
  Nest.simScale = warp > 0 ? warp * 60 : 1;
  Nest.minutes = () => {
    if (!params.has('hour')) { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
    return (+params.get('hour') * 60 + Nest.clock * warp) % 1440;
  };
  Nest.clock = 0;
  Nest.spendEnergy = (who, amt = 1) => {
    const list = Array.isArray(who) ? who : who ? [who] : (Nest.creatures || []);
    for (const c of list) {
      Nest.feed?.spend?.(c, amt);
      Nest.alert?.spendWake?.(c, amt);
    }
  };
  Nest.alert.init?.();

  if (params.get('sidebar') === '1') {
    Nest.room.setCabinet(true, true);
    Nest.ui.applySidebar(true, false, true);
  }
  if (params.get('heart')) {
    const hm = params.get('heart');
    Nest.room.setHeartState(hm);
    Nest.ui.setNetAlert(hm === 'alert');
  }

  const ctx = cvs.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;
  const bg = document.createElement('canvas');
  bg.width = 120; bg.height = 90;
  const bgctx = bg.getContext('2d', { alpha: false });
  const hatBuf = document.createElement('canvas');
  hatBuf.width = 120; hatBuf.height = 90;
  const hatCtx = hatBuf.getContext('2d');
  hatCtx.imageSmoothingEnabled = false;

  function update(dt) {
    Nest.clock += dt;
    Nest.eggs?.update?.(dt);
    if (Nest.eggs?.isPlaying?.()) {
      Nest.room.update(dt);
      return;
    }
    Nest.hand.update();
    Nest.room.update(dt);
    Nest.ambient.update(dt);
    for (const c of Nest.creatures) c.update(dt);
    Nest.alert.update(dt);
    Nest.shineActs.update(dt);
    Nest.props.update(dt);
    Nest.gramo?.update?.(dt);
    Nest.notes?.update?.(dt);
    Nest.visitors?.update?.(dt);
    Nest.roomShows?.update?.(dt);
    Nest.updateLetter?.update?.(dt);
    Nest.trinkets?.update?.(dt);
    Nest.feed?.update?.(dt);
    Nest.runTimers();
    Nest.meet.update(dt);
    Nest.actsMore?.update?.(dt);
    Nest.hatActs?.update?.(dt);
    Nest.fx.update(dt);
    Nest.log.watch(dt);
  }

  function drawCarried(ctx, who) {
    Nest.props.drawCarried?.(ctx, who);
    Nest.shineActs.drawCarried?.(ctx, who);
    Nest.trinkets?.drawCarried?.(ctx, who);
    Nest.feed?.drawCarried?.(ctx, who);
    Nest.visitors?.drawLeafOn?.(ctx, who);
    Nest.visitors?.drawCarryOn?.(ctx, who);
  }

  function creatureDepth(c) {
    return c.onFloor() ? c.groundY() : Math.round(c.y);
  }

  function render() {
    if (Nest.eggs?.isOpaque?.() && Nest.eggs.drawRoom(ctx)) {
      Nest.wardrobe?.draw?.();
      Nest.healthUi?.draw?.();
      Nest.eggs?.drawAlbum?.();
      return;
    }
    Nest.room.draw(bgctx);
    Nest.updateLetter?.applyBgLight?.(bgctx);
    ctx.drawImage(bg, 0, 0);
    Nest.ambient.draw(ctx, bg);
    Nest.notes?.draw?.(ctx);
    Nest.visitors?.drawBack?.(ctx, bg);
    Nest.roomShows?.drawBack?.(ctx, bg);
    Nest.hatActs?.drawBack?.(ctx);
    Nest.props.draw(ctx, 'back');
    Nest.shineActs.draw(ctx, 'back');
    Nest.feed?.draw?.(ctx, 'back');
    const letterPlaying = !!Nest.updateLetter?.isPlaying?.();
    const letterHides = !!Nest.updateLetter?.hidesCreatures?.();
    const visitorClip = !letterPlaying && !!Nest.visitors?.isClipPlaying?.();
    const showClip = !letterPlaying && !visitorClip && !!Nest.roomShows?.isClipPlaying?.();
    const hideCreatures = letterHides || visitorClip || showClip;
    const nest = hideCreatures ? [] : Nest.creatures.filter((c) => c.inNest());
    const ground = hideCreatures ? [] : Nest.creatures.filter((c) => !c.inNest() && c.state !== 'held');
    const held = Nest.creatures.filter((c) => !c.inNest() && c.state === 'held');
    const tentNest = Nest.place.nest;
    if (tentNest && tentNest.frontMask) {
      if (nest.length) {
        if (Nest.room.isBedFightSleepActive()) {
          Nest.crow.draw(ctx);
          drawCarried(ctx, Nest.crow);
          Nest.fish.draw(ctx);
          drawCarried(ctx, Nest.fish);
          Nest.props.draw(ctx, 'nest');
          if (Nest.room.bedFightSleep === 'rim' && tentNest.rimMask) Nest.room.drawMask(ctx, bg, tentNest.rimMask);
          else ctx.drawImage(bg, 15, 78, 17, 4, 15, 78, 17, 4);
        } else if (Nest.room.isCrowOuterActive()) {
          const f = Nest.fish, c = Nest.crow;
          const showW = tentNest.crowOuter?.fish?.showW;
          if (showW) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(Math.round(f.x) - 8, 0, showW, 90);
            ctx.clip();
            f.draw(ctx);
            drawCarried(ctx, f);
            ctx.restore();
          } else {
            f.draw(ctx);
            drawCarried(ctx, f);
          }
          Nest.props.draw(ctx, 'nest');
          Nest.room.drawMask(ctx, bg, tentNest.frontMask);
          c.draw(ctx, true);
          if (c.hat) {
            hatCtx.clearRect(0, 0, 120, 90);
            c.drawHat(hatCtx);
            const fm = Nest.img[tentNest.frontMask];
            if (fm) {
              hatCtx.globalCompositeOperation = 'destination-out';
              hatCtx.drawImage(fm, 0, 0);
              hatCtx.globalCompositeOperation = 'source-over';
            }
            ctx.drawImage(hatBuf, 0, 0);
          }
          drawCarried(ctx, c);
          if (tentNest.rimMask) Nest.room.drawMask(ctx, bg, tentNest.rimMask);
        } else {
          for (const c of nest) {
            c.draw(ctx);
            drawCarried(ctx, c);
          }
          Nest.props.draw(ctx, 'nest');
          Nest.room.drawMask(ctx, bg, tentNest.frontMask);
        }
      } else {
        Nest.props.draw(ctx, 'nest');
      }
    } else {
      for (const c of nest) {
        c.draw(ctx);
        drawCarried(ctx, c);
      }
      Nest.props.draw(ctx, 'nest');
      Nest.drawNestProps(ctx);
      if (nest.length || Nest.blanket) Nest.room.drawBasketFront(ctx, bg);
    }
    for (const c of ground) c.drawShadow(ctx);
    Nest.props.drawShadow?.(ctx);
    Nest.gramo?.drawShadow?.(ctx);
    Nest.visitors?.drawShadow?.(ctx);
    Nest.roomShows?.drawShadow?.(ctx);
    Nest.updateLetter?.drawShadow?.(ctx);
    const layers = ground.map((c) => ({ y: creatureDepth(c), draw: () => { c.draw(ctx); drawCarried(ctx, c); } }));
    Nest.gramo?.collectLayers?.(layers, ctx);
    Nest.visitors?.collectLayers?.(layers, ctx, bg);
    Nest.roomShows?.collectLayers?.(layers, ctx, bg);
    Nest.updateLetter?.collectLayers?.(layers, ctx, bg);
    const shineY = Nest.shineActs.floorY?.();
    if (shineY !== null && shineY !== undefined) layers.push({ y: shineY, draw: () => Nest.shineActs.draw(ctx, 'floor') });
    for (const tr of Nest.trinkets?.floorItems?.() || []) {
      layers.push({ y: tr.y + 0.5, draw: () => Nest.trinkets.drawOne(ctx, tr) });
    }
    for (const fd of Nest.feed?.floorItems?.() || []) {
      layers.push({ y: fd.y + 0.5, draw: () => Nest.feed.drawOne(ctx, fd) });
    }
    for (const item of Nest.props.floorItems?.() || []) {
      layers.push({ y: item.y, draw: () => Nest.props.drawOne(ctx, item) });
    }
    layers.sort((a, b) => a.y - b.y);
    for (const l of layers) l.draw();
    for (const c of held) {
      c.draw(ctx);
      drawCarried(ctx, c);
    }
    Nest.props.draw(ctx, 'front');
    Nest.gramo?.drawFront?.(ctx);
    Nest.shineActs.draw(ctx, 'front');
    Nest.trinkets?.drawFront?.(ctx);
    Nest.feed?.draw?.(ctx, 'front');
    Nest.hatActs?.drawFront?.(ctx);
    Nest.visitors?.drawFront?.(ctx);
    Nest.roomShows?.drawFront?.(ctx);
    Nest.fx.draw(ctx);
    if (Nest.eggs?.isPlaying?.() || Nest.eggs?.isFading?.()) Nest.eggs.drawRoom(ctx);
    Nest.wardrobe?.draw?.();
    Nest.healthUi?.draw?.();
    Nest.eggs?.drawAlbum?.();
  }

  Nest.loadAll().then(() => {
    if (params.has('preview')) {
      window.__step = (dt) => { update(dt); render(); };
      window.__ready = true;
      return;
    }
    Nest.eggs?.checkAutoPlay?.();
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
