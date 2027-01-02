// 衣柜红丝绒聚光小舞台渲染，弹簧 Q 弹物理与两只的进场打招呼，点击，戴摘帽动画。
(() => {
  const { clamp } = Nest;
  const SW = 46, SH = 31;

  const panel = document.getElementById('wardrobe');
  const stageCvs = document.getElementById('wStage');
  const sctx = stageCvs.getContext('2d');
  sctx.imageSmoothingEnabled = false;

  const stageAnim = { crow: null, fish: null };
  let itemShow = null;
  let trailFx = null;
  const stageSpring = {
    crow: { sq: 0, sqv: 0 },
    fish: { sq: 0, sqv: 0 },
  };
  const lastOff = { crow: { dx: 0, dy: 0 }, fish: { dx: 0, dy: 0 } };
  const lastPose = { crow: { dx: 0, dy: 0 }, fish: { dx: 0, dy: 0 } };
  const easeOff = { crow: null, fish: null };
  const mote1 = { dx: 0, dy: 0 };
  let lastStageClock = 0;
  let pointerHover = null;
  let nextIdleAt = null;
  let lastIdle = null;
  const IDLE_ACTS = ['nudge', 'peek', 'chase'];

  const MOTES = [
    { x: 17, y: 8, ph: 0.2, col: '#FFF8D7' },
    { x: 28, y: 8, ph: 2.1, col: '#FFECAF' },
    { x: 23, y: 11, ph: 4.0, col: '#FFF8D7' },
  ];

  // 预渲染红丝绒聚光舞台底图，与两只共用同一套像素格。
  const stageBg = document.createElement('canvas');
  stageBg.width = SW;
  stageBg.height = SH;

  (function buildStageBg() {
    const g = stageBg.getContext('2d');
    const im = g.createImageData(SW, SH);
    const d = im.data;
    const FLOOR_Y = 23, APRON_Y = 29, CX = 22.5;
    const mix = (c1, c2, a) => {
      const k = clamp(a, 0, 1);
      return [
        Math.round(c1[0] * (1 - k) + c2[0] * k),
        Math.round(c1[1] * (1 - k) + c2[1] * k),
        Math.round(c1[2] * (1 - k) + c2[2] * k),
      ];
    };
    const setPx = (x, y, rgb) => {
      const i = (y * SW + x) * 4;
      d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255;
    };

    for (let y = 0; y < SH; y++) {
      for (let x = 0; x < SW; x++) {
        let col;
        if (y < FLOOR_Y) {
          const fold = 0.5 + 0.5 * Math.sin(x * 1.15);
          col = mix([0x38, 0x0b, 0x12], [0x64, 0x14, 0x1e], fold);
          if (y < 6) col = mix(col, [0x14, 0x0a, 0x0c], 0.35 * (1 - y / 6));
          if (y === FLOOR_Y - 1) col = [0x24, 0x14, 0x10];
          const dx = (x - CX) / 15.5, dy = (y - 14.5) / 13.0;
          const d2 = dx * dx + dy * dy;
          if (d2 < 1) col = mix(col, [255, 195, 125], 0.45 * Math.pow(1 - d2, 0.75));
          const edge = Math.min(x, SW - 1 - x);
          if (edge < 3) col = mix(col, [0x1a, 0x05, 0x08], 0.55 - edge * 0.16);
        } else if (y < APRON_Y) {
          if (y === FLOOR_Y) col = [0x5a, 0x39, 0x26];
          else if (y === 26) col = [0x52, 0x33, 0x21];
          else if (y === APRON_Y - 1) col = [0x7a, 0x52, 0x35];
          else col = [0x63, 0x40, 0x2a];
          const ex = (x - CX) / 16.5, ey = (y - 26.2) / 2.6;
          const d2 = ex * ex + ey * ey;
          if (d2 <= 1) {
            const a = d2 <= 0.45 ? 0.62 : (d2 <= 0.78 ? 0.38 : 0.18);
            col = mix(col, [255, 240, 186], a);
          }
        } else {
          col = y === APRON_Y ? [0x3c, 0x23, 0x17] : [0x2c, 0x19, 0x10];
        }
        if (y === 26 && x >= 9 && x <= 18) col = mix(col, [42, 24, 16], 0.32);
        if (y === 27 && x >= 27 && x <= 36) col = mix(col, [42, 24, 16], 0.32);
        setPx(x, y, col);
      }
    }
    g.putImageData(im, 0, 0);
  })();

  function kickSpring(who, sq, sqv = 0) {
    const sp = stageSpring[who.name];
    if (!sp) return;
    sp.sq = sq;
    sp.sqv = sqv;
  }

  function pushBubbleTrail(out, t, startT, baseY) {
    const specs = [
      [startT, 23, false],
      [startT + 0.38, 21, true],
      [startT + 0.76, 24, false],
    ];
    for (const [d0, x0, big] of specs) {
      const bt = t - d0;
      if (bt < 0 || bt >= 0.9) continue;
      const k = bt / 0.9;
      out.push({ x: x0 - Math.round(k), y: baseY - Math.round(k * 10), big, a: Math.max(0, 1 - Math.max(0, k - 0.6) / 0.4) });
    }
  }

  function seedEase(name) {
    const o = lastOff[name];
    if (o && (o.dx || o.dy)) easeOff[name] = { dx: o.dx, dy: o.dy, t: 0, dur: 0.16 };
  }

  function playAnim(who, kind) {
    if (!who) return;
    if (itemShow) {
      itemShow = null;
      trailFx = null;
      stageSpring.crow.sq = stageSpring.crow.sqv = 0;
      stageSpring.fish.sq = stageSpring.fish.sqv = 0;
      lastOff.crow.dx = lastOff.crow.dy = 0;
      lastOff.fish.dx = lastOff.fish.dy = 0;
      easeOff.crow = easeOff.fish = null;
    }
    const isCrow = who === Nest.crow;
    const prev = stageAnim[who.name];
    const isIdleAct = IDLE_ACTS.includes(kind);
    if (prev && prev.kind !== kind) {
      seedEase(who.name);
      if (!isIdleAct && IDLE_ACTS.includes(prev.kind)) {
        const otherName = isCrow ? 'fish' : 'crow';
        if (stageAnim[otherName] && stageAnim[otherName].kind === prev.kind) {
          seedEase(otherName);
          stageAnim[otherName] = null;
        }
      }
    }
    let dur = 1.6;
    if (kind === 'poke') dur = isCrow ? 2.0 : 2.35;
    else if (kind === 'greet') dur = isCrow ? 2.7 : 3.4;
    else if (kind === 'nudge') dur = 3.4;
    else if (kind === 'peek') dur = 3.8;
    else if (kind === 'chase') dur = 3.6;

    stageAnim[who.name] = { kind, start: Nest.clock || 0, dur, landed: false, bounce2: false };
    if (kind === 'poke') kickSpring(who, isCrow ? 0.24 : -0.14, 0);
    else if (kind === 'greet' && !isCrow) kickSpring(who, 0.14, 0);
  }

  function startBuilt(built, startOffset = 0) {
    if (!built) return false;
    stageAnim.crow = stageAnim.fish = null;
    stageSpring.crow.sq = stageSpring.crow.sqv = 0;
    stageSpring.fish.sq = stageSpring.fish.sqv = 0;
    lastOff.crow.dx = lastOff.crow.dy = 0;
    lastOff.fish.dx = lastOff.fish.dy = 0;
    easeOff.crow = easeOff.fish = null;
    nextIdleAt = null;
    built.start = (Nest.clock || 0) - startOffset;
    itemShow = built;
    return true;
  }

  function playShow(id, opts = null) {
    const built = Nest.wardrobeShows?.createShow?.(id, opts);
    if (!built) return false;
    trailFx = null;
    return startBuilt(built, 0);
  }

  function playCustom(built, startOffset = 0) {
    trailFx = null;
    return startBuilt(built, startOffset);
  }

  function capturePose(now) {
    if (itemShow && itemShow.snapshot) {
      const snap = itemShow.snapshot(now - itemShow.start);
      if (snap && snap.c && snap.f) {
        return {
          crow: { dx: snap.c.dx || 0, dy: snap.c.dy || 0 },
          fish: { dx: snap.f.dx || 0, dy: snap.f.dy || 0 },
        };
      }
    }
    return {
      crow: { dx: lastPose.crow.dx || 0, dy: lastPose.crow.dy || 0 },
      fish: { dx: lastPose.fish.dx || 0, dy: lastPose.fish.dy || 0 },
    };
  }

  function isOffBase(pose) {
    if (!pose) return false;
    return Math.abs(pose.crow.dx) > 0.25 || Math.abs(pose.crow.dy) > 0.25 ||
      Math.abs(pose.fish.dx) > 0.25 || Math.abs(pose.fish.dy) > 0.25;
  }

  function startOrGlide(pose, nextId, hatReq = null, oldSnap = null) {
    const trans = Nest.wardrobeTrans;
    if (trans && isOffBase(pose)) {
      trailFx = null;
      return startBuilt(trans.createGlideShow(pose, nextId, hatReq ? { hatReq, overrideHats: oldSnap } : {}), 0);
    }
    if (hatReq) {
      trailFx = null;
      return startBuilt(Nest.wardrobeHat?.createHatAction?.(hatReq), 0);
    }
    return playShow(nextId);
  }

  function triggerItem(itemId) {
    const now = Nest.clock || 0;
    const trans = Nest.wardrobeTrans;
    if (itemShow && itemShow.kind === 'switch') {
      itemShow.setNext(itemId, now - itemShow.start);
      return true;
    }
    if (itemShow && itemShow.kind === 'glide') {
      itemShow.setNext(itemId);
      return true;
    }
    const pose = capturePose(now);
    if (itemShow && !itemShow.kind && trans) {
      const snap = itemShow.snapshot ? itemShow.snapshot(now - itemShow.start) : null;
      if (itemShow.itemId === itemId) {
        if (snap && snap.hasProp && !snap.inEnding) {
          trailFx = null;
          return startBuilt(trans.createCancelShow(snap, now), 0);
        }
        return startOrGlide(pose, itemId);
      }
      if (snap && snap.hasProp && !snap.inEnding) {
        trailFx = null;
        return startBuilt(trans.createSwitchShow(snap, itemId), 0);
      }
    }
    return startOrGlide(pose, itemId);
  }

  function triggerHat(req) {
    const now = Nest.clock || 0;
    const trans = Nest.wardrobeTrans;
    const hatMod = Nest.wardrobeHat;
    if (!hatMod || !req) return false;
    const oldSnap = { crow: req.oldCrowHat || null, fish: req.oldFishHat || null };
    if (itemShow && itemShow.kind === 'switch') {
      itemShow.setNext(null, now - itemShow.start, req);
      return true;
    }
    if (itemShow && itemShow.kind === 'glide') {
      itemShow.setNext(null, req);
      return true;
    }
    const pose = capturePose(now);
    if (itemShow && !itemShow.kind && trans) {
      const snap = itemShow.snapshot ? itemShow.snapshot(now - itemShow.start) : null;
      if (snap && snap.hasProp && !snap.inEnding) {
        trailFx = null;
        return startBuilt(trans.createSwitchShow(snap, null, { hatReq: req, overrideHats: oldSnap }), 0);
      }
    }
    return startOrGlide(pose, null, req, oldSnap);
  }

  function cancelItem(itemId) {
    const now = Nest.clock || 0;
    const trans = Nest.wardrobeTrans;
    if (!itemShow) return false;
    if (itemShow.kind === 'glide' && itemShow.nextId === itemId) {
      itemShow.setNext(null);
      return true;
    }
    if (itemShow.kind === 'switch' && itemShow.nextId === itemId) {
      stopShow(true);
      return true;
    }
    if (!itemShow.kind && itemShow.itemId === itemId) {
      const pose = capturePose(now);
      const snap = itemShow.snapshot ? itemShow.snapshot(now - itemShow.start) : null;
      if (trans && snap && snap.hasProp && !snap.inEnding) {
        trailFx = null;
        return startBuilt(trans.createCancelShow(snap, now), 0);
      }
      if (trans && isOffBase(pose)) {
        trailFx = null;
        return startBuilt(trans.createGlideShow(pose, null), 0);
      }
      stopShow(true);
      return true;
    }
    return false;
  }

  function stopShow(snap = true) {
    if (!snap && !itemShow) return;
    itemShow = null;
    trailFx = null;
    stageAnim.crow = stageAnim.fish = null;
    stageSpring.crow.sq = stageSpring.crow.sqv = 0;
    stageSpring.fish.sq = stageSpring.fish.sqv = 0;
    lastOff.crow.dx = lastOff.crow.dy = 0;
    lastOff.fish.dx = lastOff.fish.dy = 0;
    lastPose.crow.dx = lastPose.crow.dy = 0;
    lastPose.fish.dx = lastPose.fish.dy = 0;
    easeOff.crow = easeOff.fish = null;
    nextIdleAt = null;
  }

  function reset() {
    itemShow = null;
    trailFx = null;
    stageAnim.crow = stageAnim.fish = null;
    stageSpring.crow.sq = stageSpring.crow.sqv = 0;
    stageSpring.fish.sq = stageSpring.fish.sqv = 0;
    lastOff.crow.dx = lastOff.crow.dy = 0;
    lastOff.fish.dx = lastOff.fish.dy = 0;
    lastPose.crow.dx = lastPose.crow.dy = 0;
    lastPose.fish.dx = lastPose.fish.dy = 0;
    easeOff.crow = easeOff.fish = null;
    mote1.dx = mote1.dy = 0;
    pointerHover = null;
    nextIdleAt = null;
  }

  function tickIdle(now) {
    if (itemShow || stageAnim.crow || stageAnim.fish || pointerHover) { nextIdleAt = null; return; }
    if (nextIdleAt === null) { nextIdleAt = now + 5 + Math.random() * 3; return; }
    if (now < nextIdleAt) return;
    const pool = IDLE_ACTS.filter((k) => k !== lastIdle);
    const kind = pool[Math.floor(Math.random() * pool.length)];
    lastIdle = kind;
    nextIdleAt = null;
    playAnim(Nest.crow, kind);
    playAnim(Nest.fish, kind);
  }

  function evalActor(who, now) {
    const isCrow = who === Nest.crow;
    let imgName = isCrow ? 'crow' : 'fish';
    let dx = 0, dy = 0, flip = false, heart = null;
    const bubbles = [];

    const anim = stageAnim[who.name];

    if (anim) {
      const t = now - anim.start;
      if (t >= anim.dur) {
        stageAnim[who.name] = null;
      } else if (anim.kind === 'greet') {
        if (isCrow) {
          // 谢幕时乌鸦理毛被打断，吓一小跳转回来，站直绷住，鞠一躬，抬起来偷偷脸红。
          if (t < 0.22) imgName = 'crow_preen';
          else if (t < 0.36) imgName = 'crow_preen2';
          else if (t < 0.52) { imgName = 'crow_mid'; dy = t < 0.44 ? -1 : 0; }
          else if (t < 0.8) {
            if (!anim.landed) { anim.landed = true; kickSpring(who, -0.16, 0); }
            imgName = 'crow';
          } else if (t < 1.45) {
            if (!anim.bounce2) { anim.bounce2 = true; kickSpring(who, 0.2, 0); }
            imgName = 'crow_bow_shut';
            dy = 1;
          } else if (t < 1.7) imgName = 'crow';
          else if (t < 1.82) imgName = 'crow_shut';
          else imgName = 'crow_soft';
        } else {
          // 小鱼先亮眼发现你，蹦一下，乌鸦鞠躬时愣住看它，回过神再欢快蹦一下吐泡泡。
          if (t < 0.32) imgName = 'fish_delight';
          else if (t < 0.72) {
            imgName = 'fish_happy';
            dy = -Math.round(Math.sin(((t - 0.32) / 0.4) * Math.PI) * 4);
          } else if (t < 0.9) {
            if (!anim.landed) { anim.landed = true; kickSpring(who, 0.24, 0); }
            imgName = 'fish_happy';
          } else if (t < 1.5) {
            imgName = 'fish_stunned';
          } else {
            if (!anim.bounce2) { anim.bounce2 = true; kickSpring(who, 0.18, 0); }
            imgName = 'fish_happy';
            if (t < 1.82) dy = -Math.round(Math.sin(((t - 1.5) / 0.32) * Math.PI) * 3);
            pushBubbleTrail(bubbles, t, 1.7, 21);
          }
        }
      } else if (anim.kind === 'nudge') {
        if (isCrow) {
          // 小鱼拱过来，乌鸦被挤得晃一下，闭眼装镇定再偷偷软下来。
          if (t >= 0.95 && t < 1.25) {
            if (!anim.landed) { anim.landed = true; kickSpring(who, 0.14, 0); }
            dx = -1;
          } else if (t >= 1.25 && t < 1.95) imgName = 'crow_shut';
          else if (t >= 1.95) imgName = 'crow_soft';
        } else {
          // 小鱼一蹦一蹦挪到乌鸦身边，拿头拱它蹭两下，再蹦回原位。
          if (t < 0.9) {
            const k = t / 0.9;
            dx = -Math.round(k * 4);
            dy = -Math.round(Math.abs(Math.sin(k * Math.PI * 2)) * 2);
          } else if (t < 1.95) {
            if (!anim.landed) { anim.landed = true; kickSpring(who, 0.16, 0); }
            imgName = 'fish_push';
            dx = t < 1.25 ? -5 : (Math.floor((t - 1.25) / 0.18) % 2 === 0 ? -4 : -5);
          } else if (t < 2.7) {
            const k = (t - 1.95) / 0.75;
            imgName = 'fish_happy';
            dx = -4 + Math.round(k * 4);
            dy = -Math.round(Math.abs(Math.sin(k * Math.PI * 2)) * 2);
          } else {
            if (!anim.bounce2) { anim.bounce2 = true; kickSpring(who, 0.14, 0); }
            imgName = 'fish_happy';
          }
        }
      } else if (anim.kind === 'peek') {
        if (isCrow) {
          // 小鱼一扭头，乌鸦就探身偷看，小鱼转回来它立刻假装理毛。
          if (t >= 0.6 && t < 1.9) { imgName = 'crow_lean'; dx = 1; }
          else if (t >= 1.9 && t < 2.02) {
            if (!anim.landed) { anim.landed = true; kickSpring(who, -0.14, 0); }
            imgName = 'crow_mid';
          } else if (t >= 2.02 && t < 3.3) imgName = Math.floor((t - 2.02) / 0.18) % 2 ? 'crow_preen2' : 'crow_preen';
          else if (t >= 3.3) imgName = 'crow_shut';
        } else {
          // 小鱼转过去看灯光里的小亮点，转回来后眯眼坏笑。
          if (t >= 0.3 && t < 1.9) {
            flip = true;
            dx = 2;
            dy = Math.floor((t - 0.3) / 0.4) % 2 ? -1 : 0;
          } else if (t >= 1.9 && t < 2.4) {
            if (!anim.bounce2) { anim.bounce2 = true; kickSpring(who, 0.14, 0); }
          } else if (t >= 2.4) imgName = 'fish_sly';
        }
      } else if (anim.kind === 'chase') {
        if (isCrow) {
          // 乌鸦一直在旁边看小鱼扑亮点，被小鱼回头一看立刻别开脸闭眼装没看。
          if (t >= 0.4 && t < 1.9) imgName = 'crow_soft';
          else if (t >= 1.9 && t < 2.15) imgName = 'crow';
          else if (t >= 2.15 && t < 3.1) { flip = true; imgName = t < 2.3 ? 'crow' : 'crow_shut'; }
        } else {
          // 小鱼盯上灯光里的小亮点，往上一扑没扑着，落地愣住后回头看乌鸦。
          if (t < 0.5) imgName = 'fish_delight';
          else if (t < 1.05) {
            const k = (t - 0.5) / 0.55;
            imgName = 'fish_happy';
            dx = Math.round(k * 2);
            dy = -Math.round(Math.sin(k * Math.PI) * 7);
          } else if (t < 1.7) {
            if (!anim.landed) { anim.landed = true; kickSpring(who, 0.24, 0); }
            imgName = 'fish_stunned';
            dx = 2;
          } else if (t < 2.9) {
            dx = t < 1.9 ? 2 : 1;
          } else imgName = 'fish_sly';
        }
      } else if (anim.kind === 'poke') {
        if (isCrow) {
          // 照小屋点击乌鸦动画，先 Q 弹压扁回弹，歪头冒爱心再回正。
          if (t >= 0.1 && t < 1.4) {
            imgName = 'crow_tilt';
            const k = Math.min(1, (t - 0.1) / 1.25);
            heart = { x: 12, y: 6 - Math.round(k * 5), a: Math.max(0, 1 - k) };
          }
        } else {
          // 照小屋点击小鱼动画，原地高蹦快速左右转圈，落地 Q 弹回弹并吐一串泡。
          if (t < 0.6) {
            flip = Math.floor(t * 10) % 2 === 1;
            dy = -Math.round(Math.sin((t / 0.6) * Math.PI) * 5);
          } else {
            if (!anim.landed) { anim.landed = true; kickSpring(who, 0.26, 0); }
            imgName = 'fish_happy';
            pushBubbleTrail(bubbles, t, 0.66, 22);
          }
        }
      }
    } else {
      const period = isCrow ? 4.3 : 3.7;
      const phase = (now + (isCrow ? 0.6 : 2.1)) % period;
      if (phase < 0.13) imgName = isCrow ? 'crow_shut' : 'fish_shut';
    }

    const e = easeOff[who.name];
    if (e) {
      const rem = Math.max(0, 1 - e.t / e.dur);
      dx += Math.round(e.dx * rem);
      dy += Math.round(e.dy * rem);
    }
    lastOff[who.name].dx = dx;
    lastOff[who.name].dy = dy;
    lastPose[who.name].dx = dx;
    lastPose[who.name].dy = dy;
    return { imgName, dx, dy, flip, heart, bubbles };
  }

  function drawActor(who, baseX, baseBottom, now) {
    const isCrow = who === Nest.crow;
    const st = evalActor(who, now);
    const im = Nest.img[st.imgName] || Nest.img[isCrow ? 'crow' : 'fish'];
    if (!im) return null;

    const sp = stageSpring[who.name];
    const scaleX = 1 + sp.sq * 0.8;
    const scaleY = 1 - sp.sq;
    const dw = Math.max(3, Math.round(im.width * scaleX));
    const dh = Math.max(3, Math.round(im.height * scaleY));
    const ox = st.imgName === 'crow_puff' ? 9 : 8;
    const ax = baseX + 8 + st.dx;
    const ay = baseBottom + st.dy;
    const drawLeft = Math.round(ax - ox * dw / im.width);
    const topY = Math.round(ay - dh);

    sctx.save();
    if (st.flip) {
      sctx.translate(Math.round(ax) * 2, 0);
      sctx.scale(-1, 1);
    }
    sctx.drawImage(Nest.squash(im, dw, dh, st.imgName), drawLeft, topY);
    sctx.restore();

    const wornHat = Nest.hats.get(who);
    if (wornHat) {
      Nest.hats.drawPose(sctx, who, wornHat, ax, topY, st.flip, st.imgName);
    }
    return st;
  }

  function drawShowActor(who, st) {
    const S = Nest.wardrobeShows;
    const isCrow = who === Nest.crow;
    const imgName = st.img || (isCrow ? 'crow' : 'fish');
    const im = Nest.img[imgName] || Nest.img[isCrow ? 'crow' : 'fish'];
    if (!im) return;

    const bx = isCrow ? 6 : 24;
    const by = isCrow ? 27 : 28;
    const dx = st.dx || 0;
    const dy = st.dy || 0;
    const sq = st.sq || 0;
    const flip = !!st.flip;
    const dw = Math.max(3, S.pyRound(im.width * (1 + sq * 0.8)));
    const dh = Math.max(3, S.pyRound(im.height * (1 - sq)));
    const ox = imgName === 'crow_puff' ? 9 : 8;
    const ax = bx + 8 + dx;
    const drawLeft = S.pyRound(ax - ox * dw / im.width);
    const topY = S.pyRound(by + dy - dh);
    const spIm = S.stageSquash(im, dw, dh, imgName, isCrow && sq !== 0);

    if (flip) {
      sctx.save();
      sctx.translate(drawLeft + spIm.width, 0);
      sctx.scale(-1, 1);
      sctx.drawImage(spIm, 0, topY);
      sctx.restore();
    } else {
      sctx.drawImage(spIm, drawLeft, topY);
    }

    lastOff[who.name].dx = S.pyRound(dx);
    lastOff[who.name].dy = S.pyRound(topY - (isCrow ? 13 : 17));
    lastPose[who.name].dx = dx;
    lastPose[who.name].dy = dy;

    if (itemShow && itemShow.hideAutoHat) return;
    const ov = itemShow && itemShow.overrideHats;
    const wornHat = ov ? ov[who.name] : Nest.hats.get(who);
    if (wornHat) {
      Nest.hats.drawPose(sctx, who, wornHat, S.pyRound(ax), topY, flip, imgName);
    }
  }

  function drawActorFx(st) {
    if (!st) return;
    if (st.heart && st.heart.a > 0) {
      sctx.globalAlpha = st.heart.a;
      Nest.fx.miniHeart(sctx, st.heart.x, st.heart.y);
      sctx.globalAlpha = 1;
    }
    for (const b of st.bubbles) {
      sctx.globalAlpha = b.a;
      Nest.fx.miniBubble(sctx, b.x, b.y, b.big);
    }
    sctx.globalAlpha = 1;
  }

  function draw() {
    if (panel.hidden || !Nest.img || !Nest.img.crow || !Nest.img.fish) return;
    const now = Nest.clock || 0;
    const dt = Math.max(0, Math.min(0.05, now - lastStageClock));
    lastStageClock = now;
    for (const sp of Object.values(stageSpring)) Nest.stepSpring(sp, dt, -0.32, 0.42);
    for (const name of ['crow', 'fish']) {
      if (!easeOff[name]) continue;
      easeOff[name].t += dt;
      if (easeOff[name].t >= easeOff[name].dur) easeOff[name] = null;
    }
    if (itemShow && now - itemShow.start >= itemShow.dur) {
      if ((itemShow.kind === 'switch' || itemShow.kind === 'glide') && itemShow.handoff) {
        const ho = itemShow.handoff();
        const prevStart = itemShow.start;
        const next = ho.hatReq
          ? Nest.wardrobeHat?.createHatAction?.(ho.hatReq)
          : (ho.nextId ? Nest.wardrobeShows?.createShow?.(ho.nextId, { noIntroEmo: ho.noIntroEmo }) : null);
        trailFx = ho.vanishFx ? { fx: ho.vanishFx, start: prevStart } : null;
        if (next) {
          startBuilt(next, ho.entryT || 0);
        } else {
          itemShow = null;
          lastOff.crow.dx = lastOff.crow.dy = 0;
          lastOff.fish.dx = lastOff.fish.dy = 0;
          lastPose.crow.dx = lastPose.crow.dy = 0;
          lastPose.fish.dx = lastPose.fish.dy = 0;
          nextIdleAt = null;
        }
      } else {
        itemShow = null;
        lastOff.crow.dx = lastOff.crow.dy = 0;
        lastOff.fish.dx = lastOff.fish.dy = 0;
        lastPose.crow.dx = lastPose.crow.dy = 0;
        lastPose.fish.dx = lastPose.fish.dy = 0;
        nextIdleAt = null;
      }
    }
    tickIdle(now);

    sctx.drawImage(stageBg, 0, 0);
    if (trailFx) {
      const td = now - trailFx.start;
      if (td >= trailFx.fx.dur) trailFx = null;
      else trailFx.fx.render(sctx, td);
    }
    if (itemShow) {
      itemShow.render(sctx, now - itemShow.start, drawShowActor);
    } else {
      const crowSt = drawActor(Nest.crow, 6, 27, now);
      const fishSt = drawActor(Nest.fish, 24, 28, now);
      drawActorFx(crowSt);
      drawActorFx(fishSt);
    }

    // 小鱼扑亮点时，被盯上的那颗亮点往上一闪躲开，中途被打断也会平滑飘回原处。
    const ch = stageAnim.fish && stageAnim.fish.kind === 'chase' ? now - stageAnim.fish.start : -1;
    let m1Tx = 0, m1Ty = 0;
    if (ch >= 0.5) {
      if (ch < 2.4) {
        const k = Math.min(1, (ch - 0.5) / 0.3);
        m1Tx = k * 3;
        m1Ty = -k * 4;
      } else {
        const k = Math.min(1, (ch - 2.4) / 1.0);
        m1Tx = (1 - k) * 3;
        m1Ty = -(1 - k) * 4;
      }
    }
    const mBlend = Math.min(1, dt * 14);
    mote1.dx += (m1Tx - mote1.dx) * mBlend;
    mote1.dy += (m1Ty - mote1.dy) * mBlend;
    if (Math.abs(mote1.dx) < 0.05 && m1Tx === 0) mote1.dx = 0;
    if (Math.abs(mote1.dy) < 0.05 && m1Ty === 0) mote1.dy = 0;

    MOTES.forEach((m, i) => {
      let a = 0.38 + 0.36 * Math.sin(now * 2.1 + m.ph);
      let dy = Math.round(Math.sin(now * 1.1 + m.ph) * 0.6);
      let dx = 0;
      if (i === 1) {
        if (ch >= 0 && ch < 2.4) a = 0.95;
        dx = Math.round(mote1.dx);
        dy += Math.round(mote1.dy);
      }
      sctx.globalAlpha = a;
      sctx.fillStyle = m.col;
      sctx.fillRect(m.x + dx, m.y + dy, 1, 1);
    });
    sctx.globalAlpha = 1;
  }

  function toCoords(clientX, clientY) {
    const r = stageCvs.getBoundingClientRect();
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return null;
    return [(clientX - r.left) * SW / r.width, (clientY - r.top) * SH / r.height];
  }

  function hitCreature(clientX, clientY) {
    const pt = toCoords(clientX, clientY);
    if (!pt) return null;
    const [nx, ny] = pt;
    const co = lastOff.crow, fo = lastOff.fish;
    if (nx >= 6 + co.dx && nx <= 21 + co.dx && ny >= 8 + co.dy && ny <= 27 + co.dy) return Nest.crow;
    if (nx >= 24 + fo.dx && nx <= 39 + fo.dx && ny >= 12 + fo.dy && ny <= 28 + fo.dy) return Nest.fish;
    return null;
  }

  Nest.wardrobeStage = {
    draw,
    playAnim,
    playShow,
    playCustom,
    triggerItem,
    triggerHat,
    cancelItem,
    stopShow,
    currentShow: () => (itemShow ? itemShow.id : null),
    currentState: () => (itemShow ? { id: itemShow.id, kind: itemShow.kind || 'show', itemId: itemShow.itemId || null, nextId: itemShow.nextId || null } : null),
    currentPose: () => ({ crow: { ...lastPose.crow }, fish: { ...lastPose.fish } }),
    reset,
    syncClock: () => { lastStageClock = Nest.clock || 0; },
    setPointerHover: (who) => { pointerHover = who || null; },
    hitCreature,
  };
})();
