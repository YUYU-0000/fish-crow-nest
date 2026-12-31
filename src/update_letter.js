// 新版本来信的屋里演播与守信循环，点开地上的信后打开管理页提示更新。
(() => {
  const { clamp } = Nest;

  const ENV_ROWS = ['ooooooo', 'oEFFFEo', 'oFEWEFo', 'oFFwFFo', 'ooooooo'];
  const ENV_PAL = { o: '#2a1a10', F: '#f6e7d2', E: '#dfcbaf', W: '#f07a8e', w: '#ca4e66' };
  const envCv = document.createElement('canvas');
  envCv.width = 7;
  envCv.height = 5;
  Nest.drawRows(envCv.getContext('2d'), ENV_ROWS, ENV_PAL, 0, 0);

  const BOT = 72;
  const EY = BOT - 5;
  const CK = [[0.7, 0.16], [1.15, 0.18], [3.75, -0.16], [4.05, 0.2], [4.9, 0.18], [5.6, 0.16], [6.15, 0.12], [9.0, 0.16]];
  const EK = [[1.15, 0.3], [9.1, 0.2]];
  const FK = [[1.6, 0.2], [3.6, 0.22], [4.3, 0.2], [4.75, 0.2], [5.0, 0.16], [7.0, 0.18], [9.15, 0.16]];
  const CROW_LEAN = [-2, -1, 0, 1, 2, 1, 0, -1];
  const CROW_FEET = [0, 1, 1, 0, 0, 2, 2, 0];
  const CROW_LIFT = [0, 1, 1, 0, 0, 1, 1, 0];
  const NOTE_TEXT = '小窝有新版本啦，点信就能去更新，点这关掉。';

  let phase = 'idle';
  let version = '';
  let queuedVer = '';
  let enter = null;
  let t = 0;
  let leaveT = 0;
  let noteShown = false;
  let ci = 0, ei = 0, fi = 0;
  const sc = { sq: 0, v: 0 };
  const se = { sq: 0, v: 0 };
  const sf = { sq: 0, v: 0 };

  const lerp = (a, b, k) => a + (b - a) * clamp(k, 0, 1);
  const hopk = (k, h = 2, n = 2) => -Math.round(Math.abs(Math.sin(k * Math.PI * n)) * h);

  function stepSpring4(sp, dt) {
    const h = dt / 4;
    for (let k = 0; k < 4; k++) {
      const a = -320 * sp.sq - 13 * sp.v;
      sp.v += a * h;
      sp.sq += sp.v * h;
    }
  }

  function currentLetterX() {
    if (t >= 9.1) return 59;
    if (t >= 9.0) return 57 + Math.round(((t - 9.0) / 0.1) * 2);
    return 57;
  }

  function canStartNow() {
    const c = Nest.crow, f = Nest.fish;
    if (!c || !f) return false;
    if (Nest.hand?.holding || Nest.eggs?.isPlaying?.() || Nest.eggs?.isFading?.()) return false;
    const ok = (w) => w.isFree() && w.onFloor() && (w.state !== 'hop' || w.hopLift() === 0);
    return ok(c) && ok(f);
  }

  function resetShowTimers() {
    t = 0;
    leaveT = 0;
    noteShown = false;
    ci = ei = fi = 0;
    sc.sq = sc.v = 0;
    se.sq = se.v = 0;
    sf.sq = sf.v = 0;
  }

  function beginEnter(clean) {
    const c = Nest.crow, f = Nest.fish;
    const cx0 = c ? c.x - 8 : 40;
    const cy0 = c ? c.y : BOT;
    const fx0 = f ? f.x - 8 : 92;
    const fy0 = f ? f.y : BOT + 1;
    if (c) c.clearActive(false);
    if (f) f.clearActive(false);
    const cd = Math.hypot(40 - cx0, BOT - cy0);
    const fd = Math.hypot(92 - fx0, BOT + 1 - fy0);
    const dur = clamp(Math.max(cd / 32, fd / 26), 0.35, 2.2);
    queuedVer = '';
    version = clean;
    resetShowTimers();
    if (cd < 1.5 && fd < 1.5) {
      enter = null;
      phase = 'show';
      return;
    }
    enter = { cx0, cy0, fx0, fy0, cd, fd, t: 0, dur };
    phase = 'enter';
  }

  function start(ver, opts = null) {
    const clean = String(ver || '').replace(/^v/i, '').trim();
    if (!clean) return;
    Nest.manageUi?.setPendingUpdate?.(clean);
    if (phase !== 'idle' && version === clean) return;
    if (opts && opts.immediate) {
      queuedVer = '';
      version = clean;
      enter = null;
      resetShowTimers();
      phase = 'show';
      return;
    }
    if (!canStartNow()) {
      queuedVer = clean;
      return;
    }
    beginEnter(clean);
  }

  function hitLetter(rx, ry) {
    if (phase !== 'show' || t < 1.15) return false;
    const ex = currentLetterX();
    return rx >= ex - 4 && rx <= ex + 11 && ry >= EY - 6 && ry <= BOT + 4;
  }

  function openLetter() {
    if (phase !== 'show' || t < 1.15) return false;
    phase = 'leave';
    leaveT = 0;
    sc.sq = -0.18;
    sc.v = 0;
    sf.sq = 0.16;
    sf.v = 0;
    Nest.room.setCabinet(true);
    Nest.ui.applySidebar(true, true, false);
    Nest.manageUi?.openForUpdate?.(version);
    Nest.ui.showNote(NOTE_TEXT, 0);
    return true;
  }

  function finishLeave() {
    phase = 'idle';
    if (Nest.crow && Nest.crow.state !== 'held') {
      Nest.crow.floorBed = false;
      Nest.crow.clearActive(true);
      Nest.crow.x = 32;
      Nest.crow.face = -1;
      Nest.crow.idle();
    }
    if (Nest.fish && Nest.fish.state !== 'held') {
      Nest.fish.floorBed = false;
      Nest.fish.clearActive(true);
      Nest.fish.x = 76;
      Nest.fish.face = -1;
      Nest.fish.idle();
    }
  }

  function update(dt) {
    if (phase === 'idle') {
      if (queuedVer && canStartNow()) beginEnter(queuedVer);
      return;
    }
    let rem = Math.max(0, dt);
    while (rem > 0) {
      const step = Math.min(0.05, rem);
      rem -= step;
      if (phase === 'enter') {
        enter.t += step;
        if (enter.t >= enter.dur) {
          enter = null;
          phase = 'show';
        }
      } else if (phase === 'show') {
        const nextT = t + step;
        while (ci < CK.length && CK[ci][0] <= nextT) { sc.sq = CK[ci][1]; sc.v = 0; ci++; }
        while (ei < EK.length && EK[ei][0] <= nextT) { se.sq = EK[ei][1]; se.v = 0; ei++; }
        while (fi < FK.length && FK[fi][0] <= nextT) { sf.sq = FK[fi][1]; sf.v = 0; fi++; }
        stepSpring4(sc, step);
        stepSpring4(se, step);
        stepSpring4(sf, step);
        t = nextT;
        if (!noteShown && t >= 1.15) {
          noteShown = true;
          Nest.ui.showNote(NOTE_TEXT, 0);
        }
      } else if (phase === 'leave') {
        stepSpring4(sc, step);
        stepSpring4(sf, step);
        leaveT += step;
        if (leaveT >= 1.65) {
          finishLeave();
          return;
        }
      }
    }
  }

  function drawShadow(ctx, cx, groundY, lift = 0) {
    const half = Math.max(2, Math.round(5 - lift * 0.18));
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0.14, 0.28 - lift * 0.006).toFixed(3)})`;
    ctx.fillRect(Math.round(cx) - half, Math.round(groundY), half * 2, 1);
  }

  function drawSquashed(ctx, im, key, x, bottomY, sq, flip = false) {
    const dw = Math.max(3, Math.round(im.width * (1 + sq * 0.8)));
    const dh = Math.max(3, Math.round(im.height * (1 - sq)));
    const sqIm = Nest.squash(im, dw, dh, key);
    const dx = Math.round(x - Math.floor((sqIm.width - im.width) / 2));
    const dy = Math.round(bottomY - sqIm.height);
    ctx.save();
    if (flip) {
      ctx.translate(dx * 2 + sqIm.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(sqIm, dx, dy);
    ctx.restore();
    return { dx, dy, w: sqIm.width, h: sqIm.height };
  }

  function drawBlush(ctx, cx, topY, flip) {
    const rx = Math.round(cx + 8);
    ctx.save();
    if (flip) { ctx.translate(rx * 2, 0); ctx.scale(-1, 1); }
    ctx.fillStyle = '#F07A8E';
    ctx.fillRect(rx + 2, Math.round(topY) + 5, 1, 1);
    ctx.restore();
  }

  function drawShow(ctx) {
    const ex = currentLetterX();
    const fblink = (t + 0.7) % 3.1 < 0.14;
    const cblink = (t + 1.9) % 3.7 < 0.14;
    const bob = Math.sin(t * 2.6) > 0.55 ? -1 : 0;

    // 小鱼看到信凑过来想拱，被拦住蔫回去，乌鸦软下来后再蹦回信旁守着。
    let fx = 92, fn = 'fish', fdy = 0;
    if (t < 1.2) { fn = fblink ? 'fish_shut' : 'fish'; fdy = bob; }
    else if (t < 1.6) { fn = 'fish_delight'; fdy = -Math.round(Math.sin(((t - 1.2) / 0.4) * Math.PI) * 3); }
    else if (t < 3.0) { fn = 'fish_happy'; fdy = bob; }
    else if (t < 3.6) { const k = (t - 3.0) / 0.6; fx = Math.round(lerp(92, 70, k)); fdy = hopk(k); fn = 'fish_happy'; }
    else if (t < 4.2) { fx = 70; fn = 'fish_delight'; }
    else if (t < 4.4) { fx = 70; fn = 'fish_stunned'; }
    else if (t < 5.0) { const k = (t - 4.4) / 0.6; fx = Math.round(lerp(70, 92, k)); fdy = hopk(k); fn = 'fish_wilt'; }
    else if (t < 6.3) { fn = 'fish_wilt'; }
    else if (t < 7.0) { const k = (t - 6.3) / 0.7; fx = Math.round(lerp(92, 68, k)); fdy = hopk(k, 2, 3); fn = 'fish_delight'; }
    else {
      fx = 68;
      const u = (t - 7.0) % 4.0;
      if (fblink) fn = 'fish_shut';
      else if (t >= 9.1 && t < 9.8) { fn = 'fish_delight'; fdy = -Math.round(Math.sin(((t - 9.1) / 0.7) * Math.PI) * 2); }
      else if (u > 1.2 && u < 1.9) fn = 'fish_sly';
      else { fn = 'fish_happy'; fdy = bob; }
    }

    const fishIm = Nest.img && Nest.img[fn];
    if (fishIm) {
      drawShadow(ctx, fx + 8, BOT + 1, Math.max(0, -fdy));
      const box = drawSquashed(ctx, fishIm, fn, fx, BOT + 1 + fdy, sf.sq, false);
      Nest.hats?.drawOnBody?.(ctx, Nest.fish, fx + 8, box.dy, false, fn);
    }

    // 乌鸦掏信放下后装作理毛，拦住小鱼又心软，再一起守着信并忍不住往前推一格。
    let cx = 40, held = null, cdy = 0, cn = 'crow';
    const onFloor = t >= 1.15;
    if (t < 0.4) cn = cblink ? 'crow_shut' : 'crow';
    else if (t < 0.7) cn = 'crow_preen';
    else if (t < 1.0) { cn = 'crow'; held = [13, 4]; }
    else if (t < 1.15) { cn = 'crow_peck'; held = [15, 5]; cdy = 1; }
    else if (t < 1.35) { cn = 'crow_peck'; cdy = 1; }
    else if (t < 3.7) {
      const cyc = (t - 1.35) % 2.2;
      cn = cyc < 1.6 ? (Math.floor(cyc / 0.3) % 2 === 0 ? 'crow_preen' : 'crow_preen2') : 'crow';
    } else if (t < 5.6) {
      if (t < 4.05) { const k = (t - 3.7) / 0.35; cx = Math.round(lerp(40, 52, k)); cn = 'crow'; cdy = -Math.round(Math.sin(k * Math.PI) * 3); }
      else if (t < 4.9) { cx = 52; cn = 'crow_puff'; }
      else if (t < 5.25) { cx = 52; cn = 'crow'; }
      else { const k = (t - 5.25) / 0.35; cx = Math.round(lerp(52, 40, k)); cn = 'crow'; cdy = -Math.round(Math.sin(k * Math.PI) * 3); }
    } else if (t < 6.15) {
      cn = 'crow_shut';
    } else if (t < 7.0) {
      cn = 'crow_soft';
    } else {
      const u = (t - 7.0) % 4.0;
      if (t >= 9.0 && t < 9.2) { cn = 'crow_peck'; cdy = 1; }
      else if (cblink) cn = 'crow_shut';
      else if (u > 2.2 && u < 2.9) cn = 'crow';
      else cn = 'crow_soft';
    }

    if (onFloor) drawSquashed(ctx, envCv, 'update_env', ex, BOT, se.sq, false);
    const crowIm = Nest.img && Nest.img[cn];
    if (crowIm) {
      drawShadow(ctx, cx + 8, BOT, Math.max(0, -cdy));
      const box = drawSquashed(ctx, crowIm, cn, cx, BOT + cdy, sc.sq, false);
      const ax = cx + (cn === 'crow_puff' ? 9 : 8);
      Nest.hats?.drawOnBody?.(ctx, Nest.crow, ax, box.dy, false, cn);
      if (held) ctx.drawImage(envCv, cx + held[0] - 1, BOT - crowIm.height + held[1]);
    }

    // 信上方偶尔亮一颗小星，一次只亮一颗。
    if (onFloor && t > 1.6 && !(t >= 3.0 && t < 7.0)) {
      const ph = (t - 1.6) % 2.4;
      const idx = Math.floor((t - 1.6) / 2.4) % 2;
      const sx = idx === 0 ? ex + 3 : ex + 6;
      const sy = idx === 0 ? EY - 3 : EY - 2;
      if (ph < 0.25) {
        ctx.fillStyle = '#FFECAA';
        ctx.fillRect(sx, sy, 1, 1);
      } else if (ph < 0.55) {
        ctx.fillStyle = '#FFFBE1';
        ctx.fillRect(sx, sy, 1, 1);
        ctx.fillStyle = 'rgba(255, 214, 110, 0.78)';
        ctx.fillRect(sx + 1, sy, 1, 1);
        ctx.fillRect(sx - 1, sy, 1, 1);
        ctx.fillRect(sx, sy + 1, 1, 1);
        ctx.fillRect(sx, sy - 1, 1, 1);
      } else if (ph < 0.8) {
        ctx.fillStyle = 'rgba(255, 236, 170, 0.78)';
        ctx.fillRect(sx, sy, 1, 1);
      }
    }
  }

  function drawLeave(ctx) {
    const fishFloor = Nest.fish ? Nest.fish.floor : 80;
    const crowFloor = Nest.crow ? Nest.crow.floor : 78;
    const bob = Math.sin(leaveT * 3.0) > 0.5 ? -1 : 0;
    const fn = leaveT < 0.5 ? 'fish_delight' : 'fish_happy';
    let fy = BOT + 1;
    let fdy = leaveT < 0.35 ? -Math.round(Math.sin((leaveT / 0.35) * Math.PI) * 2) : bob;
    if (leaveT >= 0.9) {
      const fk = clamp((leaveT - 0.9) / 0.65, 0, 1);
      fy = Math.round(lerp(BOT + 1, fishFloor, fk));
      fdy = fk < 1 ? -Math.round(Math.sin(fk * Math.PI) * 3) : 0;
    }
    const fishIm = Nest.img && Nest.img[fn];
    if (fishIm) {
      drawShadow(ctx, 76, fy, Math.max(0, -fdy));
      const box = drawSquashed(ctx, fishIm, fn, 68, fy + fdy, sf.sq, false);
      Nest.hats?.drawOnBody?.(ctx, Nest.fish, 76, box.dy, false, fn);
    }

    if (leaveT < 0.4) {
      const jitter = Math.floor(leaveT / 0.08) % 2 ? 1 : -1;
      const im = Nest.img && Nest.img.crow_puff;
      if (im) {
        drawShadow(ctx, 48 + jitter, BOT, 0);
        const box = drawSquashed(ctx, im, 'crow_puff', 40 + jitter, BOT, sc.sq, false);
        drawBlush(ctx, 40 + jitter, box.dy, false);
        Nest.hats?.drawOnBody?.(ctx, Nest.crow, 49 + jitter, box.dy, false, 'crow_puff');
      }
    } else if (leaveT < 0.7) {
      const im = Nest.img && Nest.img.crow_soft;
      if (im) {
        drawShadow(ctx, 48, BOT, 0);
        const box = drawSquashed(ctx, im, 'crow_soft', 40, BOT, sc.sq, false);
        drawBlush(ctx, 40, box.dy, false);
        Nest.hats?.drawOnBody?.(ctx, Nest.crow, 48, box.dy, false, 'crow_soft');
      }
    } else {
      const k = clamp((leaveT - 0.7) / 0.95, 0, 1);
      const cx = Math.round(lerp(40, 24, k));
      const cy = Math.round(lerp(BOT, crowFloor, k));
      const walkIm = Nest.img && Nest.img.crow_walk;
      if (walkIm) {
        const step = Math.floor((leaveT - 0.7) / 0.11) % 8;
        const leanIdx = CROW_LEAN[step] + 2;
        const top = cy - 14 - CROW_LIFT[step];
        const ax = cx + 8;
        drawShadow(ctx, ax, cy, 0);
        ctx.save();
        ctx.translate(ax * 2, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(walkIm, leanIdx * 20, CROW_FEET[step] * 15, 20, 15, ax - 10, top, 20, 15);
        ctx.restore();
        drawBlush(ctx, cx, top, true);
        Nest.hats?.drawOnWalk?.(ctx, Nest.crow, ax, top, leanIdx, true);
      }
    }
  }

  // 两只先各自走或蹦到演播站位，按纵深排序穿行，避免跨侧瞬移。
  function drawEnter(ctx) {
    if (!enter) return;
    const k = clamp(enter.t / enter.dur, 0, 1);
    const cx = lerp(enter.cx0, 40, k);
    const cy = lerp(enter.cy0, BOT, k);
    const fx = lerp(enter.fx0, 92, k);
    const fy = lerp(enter.fy0, BOT + 1, k);
    const cFlip = 40 < enter.cx0 - 0.5;
    const fFlip = 92 > enter.fx0 + 0.5;
    const hops = Math.max(1, Math.round(enter.fd / 16));
    const fdy = enter.fd > 2 && k < 1 ? hopk(k, 3, hops) : 0;

    const drawCrow = () => {
      const ax = Math.round(cx) + 8;
      drawShadow(ctx, ax, cy, 0);
      const walkIm = Nest.img && Nest.img.crow_walk;
      if (enter.cd > 2 && k < 1 && walkIm) {
        const step = Math.floor(enter.t / 0.11) % 8;
        const leanIdx = CROW_LEAN[step] + 2;
        const top = Math.round(cy) - 14 - CROW_LIFT[step];
        ctx.save();
        if (cFlip) { ctx.translate(ax * 2, 0); ctx.scale(-1, 1); }
        ctx.drawImage(walkIm, leanIdx * 20, CROW_FEET[step] * 15, 20, 15, ax - 10, top, 20, 15);
        ctx.restore();
        Nest.hats?.drawOnWalk?.(ctx, Nest.crow, ax, top, leanIdx, cFlip);
      } else {
        const im = Nest.img && Nest.img.crow;
        if (!im) return;
        const box = drawSquashed(ctx, im, 'crow', Math.round(cx), Math.round(cy), 0, cFlip);
        Nest.hats?.drawOnBody?.(ctx, Nest.crow, ax, box.dy, cFlip, 'crow');
      }
    };

    const drawFish = () => {
      const im = Nest.img && Nest.img.fish;
      if (!im) return;
      const ax = Math.round(fx) + 8;
      drawShadow(ctx, ax, fy, Math.max(0, -fdy));
      const box = drawSquashed(ctx, im, 'fish', Math.round(fx), Math.round(fy) + fdy, 0, fFlip);
      Nest.hats?.drawOnBody?.(ctx, Nest.fish, ax, box.dy, fFlip, 'fish');
    };

    if (cy <= fy) { drawCrow(); drawFish(); }
    else { drawFish(); drawCrow(); }
  }

  function draw(ctx) {
    if (phase === 'idle') return false;
    if (phase === 'enter') drawEnter(ctx);
    else if (phase === 'show') drawShow(ctx);
    else if (phase === 'leave') drawLeave(ctx);
    return true;
  }

  // 启动后接上主进程发来的新版本通知。
  const desk = window.desk;
  if (desk) {
    if (desk.onUpdateAvailable) {
      desk.onUpdateAvailable((info) => {
        if (info && info.version) start(info.version);
      });
    }
    if (desk.getPendingUpdate) {
      desk.getPendingUpdate().then((info) => {
        if (info && info.version) start(info.version);
      }).catch(() => {});
    }
  }

  Nest.updateLetter = {
    start,
    openLetter,
    hitLetter,
    cancel: () => { phase = 'idle'; },
    isActive: () => phase !== 'idle',
    phase: () => phase,
    update,
    draw,
  };
})();
