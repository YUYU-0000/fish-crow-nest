// 帐篷小屋的盒子互动和客人系统，按 visitors_data.js 的逐帧坐标演播。
(() => {
  const { rnd, clamp } = Nest;
  const P = () => Nest.place;
  const D = () => Nest.VISITOR_DATA;
  const hasBoxes = () => !!P()?.boxes && !!D();

  const PAUSE_TIMEOUT = 20;
  const STAY_MIN = 360;
  const STAY_MAX = 600;
  const ACT_MIN = 90;
  const ACT_MAX = 180;
  const COOL_SEC = 1200;
  const NEAR_BED_MIN = 12;

  const isCrowName = (n) => n === 'crow' || n.startsWith('crow_');
  const isFishName = (n) => n === 'fish' || n.startsWith('fish_');
  const isLidName = (n) => n.startsWith('tent_lid');
  const isLeafName = (n) => n === 'puffer_leaf' || n === 'puffer_leaf2';
  const isVisitorName = (n) => n.startsWith('puffer_') || n.startsWith('heron_');

  let active = null;
  let phase = 'idle';
  let clip = null;
  let prep = null;
  let retreat = null;
  let stay = null;
  let stayLeft = 0;
  let nextActLeft = 0;
  let doneActs = new Set();
  let coolLeft = 0;
  let hasLeaf = false;
  let heronSwallowed = false;
  let lidPebble = false;
  let lidPebbleT = 0;
  const peeks = new Map();
  const puffDots = [];
  let puffNextId = 1;

  const trinketById = (id) => Nest.trinkets?.items?.find((t) => t.id === id) || null;

  function leafHost() {
    if (!hasLeaf) return null;
    if (!Nest.crow?.hat) return 'crow';
    if (!Nest.fish?.hat) return 'fish';
    return 'rug';
  }

  function creatureHeadPos(c) {
    if (!c) return { ax: 57, topY: 65, face: 1 };
    if (c.state === 'walk') {
      const CROW_LIFT = [0, 1, 1, 0, 0, 1, 1, 0];
      const k = Math.floor(c.t * c.pace() / 0.11) % 8;
      return { ax: Math.round(c.x), topY: c.floor - 14 - CROW_LIFT[k], face: c.face };
    }
    if (c.state === 'hop') {
      const hs = c.hopSheet;
      return { ax: Math.round(c.x + c.wig), topY: Math.round(c.y - c.hopLift() - hs.ch), face: c.face };
    }
    const s = c.img || { height: c.name === 'crow' ? 14 : 11 };
    const pose = c.state === 'act' ? c.pose : null;
    const ax = c.x + c.wig + (pose ? pose.dx : 0);
    const ay = c.y + (pose ? pose.dy : 0);
    const dh = Math.max(3, Math.round(s.height * (1 - c.sq)));
    return { ax: Math.round(ax), topY: Math.round(ay - dh), face: c.face };
  }

  function leafPosFor(ax, topY, face) {
    return { x: Math.round(ax) + (face > 0 ? -1 : -4), y: Math.round(topY) - 3 };
  }

  function nearBedtime() {
    if (!Nest.life || !Nest.creatures) return false;
    for (const c of Nest.creatures) {
      if (Nest.life.sleepy(c) || Nest.life.bedtime(c)) return true;
      if (typeof Nest.life.untilBed === 'function' && Nest.life.untilBed(c) <= NEAR_BED_MIN) return true;
    }
    return false;
  }

  function creaturesBlocked() {
    if (!Nest.crow || !Nest.fish) return true;
    for (const c of Nest.creatures) {
      if (c.inBed() || c.state === 'held' || Nest.hand?.holding === c) return true;
      if (Nest.life?.sleepy?.(c)) return true;
      if (Nest.feed?.isEating?.(c)) return true;
    }
    return false;
  }

  function canInvite(id) {
    if (!hasBoxes() || !D().visitors[id]) return false;
    if (active || phase !== 'idle') return false;
    if (coolLeft > 0 || nearBedtime() || creaturesBlocked()) return false;
    if (Nest.eggs?.isPlaying?.() || Nest.updateLetter?.isActive?.()) return false;
    return true;
  }

  function startPeek(boxIdx) {
    if (peeks.has(boxIdx)) return;
    peeks.set(boxIdx, { t: 0 });
  }

  function boxAt(x, y) {
    if (!hasBoxes()) return -1;
    const boxes = D().boxes;
    for (let i = 0; i < boxes.length; i++) {
      const h = boxes[i].hit;
      if (x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1) return i;
    }
    return -1;
  }

  function clipFirstObj(clipName, pred) {
    const fr = D().clips[clipName]?.frames?.[0] || [];
    return fr.find((o) => pred(o[0])) || null;
  }

  function clipLastObj(clipName, pred, endIdx = null) {
    const frames = D().clips[clipName]?.frames || [];
    const idx = endIdx !== null ? Math.min(endIdx, frames.length - 1) : frames.length - 1;
    return (frames[idx] || []).find((o) => pred(o[0])) || null;
  }

  function findInFrame(fr, pred) {
    return (fr || []).find((o) => pred(o[0])) || null;
  }

  function creatureReadyForPrep(c) {
    if (!c) return false;
    if (c.state === 'held' || c.inBed()) return false;
    return ['idle', 'walk', 'hop'].includes(c.state) && !c.pair;
  }

  function startPrep(kind, visitorId, clipName, opts = null) {
    const cf = clipFirstObj(clipName, isCrowName);
    const ff = clipFirstObj(clipName, isFishName);
    const vf = clipFirstObj(clipName, isVisitorName);
    const crowOnDesk = !!cf && cf[2] + cf[4] < 55;
    prep = {
      kind,
      visitorId,
      clipName,
      opts: opts || {},
      crowTx: cf ? Math.round(cf[1] + cf[3] / 2) : Nest.crow.x,
      crowFace: cf ? (cf[5] ? -1 : 1) : 1,
      crowDesk: crowOnDesk,
      fishTx: ff ? Math.round(ff[1] + ff[3] / 2) : Nest.fish.x,
      fishFace: ff ? (ff[5] ? 1 : -1) : 1,
      visTx: vf ? vf[1] : null,
      crowSent: false,
      crowDone: false,
      fishSent: false,
      fishDone: false,
      visDone: !stay || vf === null,
      timeout: 18,
    };
    phase = 'prep';
  }

  function sendCreatureToPrep(c, tx, face, onDesk, onDone) {
    if (c.carrying) c.clearActive(false);
    const done = () => {
      c.face = face;
      c.setState('idle');
      c.wait = 99;
      onDone();
    };
    if (onDesk) {
      const ch = Nest.propsKit?.crowHelpers;
      if (ch && ch.onDesk) {
        ch.onDesk(c, tx, done);
        return;
      }
    }
    const ch = Nest.propsKit?.crowHelpers;
    const goFloor = (w) => {
      if (Math.abs(w.x - tx) < 1.5) return done();
      w.goTo(tx, done);
    };
    if (c === Nest.crow && ch && ch.atDesk(c)) ch.offDesk(c, goFloor);
    else goFloor(c);
  }

  function beginClip(kind, visitorId, clipName, opts = null) {
    const cdata = D().clips[clipName];
    if (!cdata) { phase = active ? 'stay' : 'idle'; return; }
    const vcfg = D().visitors[visitorId];
    const pauses = kind === 'arrive' && !opts?.skipPauses ? (vcfg.pauses || []).slice() : [];
    const endFrame = kind === 'leave' && visitorId === 'heron' && !heronSwallowed && !opts?.forceSpit && vcfg.leaveNoSpitEnd
      ? vcfg.leaveNoSpitEnd
      : cdata.frames.length - 1;

    if (clipName === 'puffer_wait') {
      const peb = trinketById('gift_pebble');
      if (peb && peb.state === 'nest') Nest.trinkets.release(peb, 'visitor');
    } else if (clipName === 'heron_swallow') {
      const peb = trinketById('gift_pebble');
      const flw = trinketById('gift_flower');
      if (peb && peb.state === 'nest') Nest.trinkets.release(peb, 'visitor');
      if (flw && flw.state === 'nest') Nest.trinkets.release(flw, 'visitor');
    }

    if (Nest.crow && Nest.crow.state !== 'held') {
      Nest.crow.clearActive(false);
      Nest.crow.play({ dur: 9999, step() {}, pose: { visitor: true, floor: true } });
    }
    if (Nest.fish && Nest.fish.state !== 'held') {
      Nest.fish.clearActive(false);
      Nest.fish.play({ dur: 9999, step() {}, pose: { visitor: true, floor: true } });
    }

    if (kind === 'arrive') active = visitorId;
    clip = {
      kind,
      visitorId,
      name: clipName,
      fps: cdata.fps,
      frames: cdata.frames,
      endFrame,
      t: 0,
      frame: 0,
      pauses,
      nextPauseIdx: 0,
      pauseT: 0,
      opts: opts || {},
      swallowDone: false,
      leafReleased: false,
    };
    phase = 'play';
    syncCreaturesToFrame(cdata.frames[0]);
  }

  function syncCreaturesToFrame(fr) {
    if (!fr) return;
    const cf = findInFrame(fr, isCrowName);
    const ff = findInFrame(fr, isFishName);
    if (cf && Nest.crow && Nest.crow.state !== 'held') {
      Nest.crow.x = cf[1] + cf[3] / 2;
      Nest.crow.y = cf[2] + cf[4];
      Nest.crow.face = cf[5] ? -1 : 1;
      Nest.crow.pose = { visitor: true, img: cf[0], floor: cf[2] + cf[4] >= 70 };
    }
    if (ff && Nest.fish && Nest.fish.state !== 'held') {
      Nest.fish.x = ff[1] + ff[3] / 2;
      Nest.fish.y = ff[2] + ff[4];
      Nest.fish.face = ff[5] ? 1 : -1;
      Nest.fish.pose = { visitor: true, img: ff[0], floor: ff[2] + ff[4] >= 70 };
    }
  }

  function enterStay(visitorId, x, flip) {
    const vcfg = D().visitors[visitorId];
    const [x0, x1] = vcfg.stayRange;
    active = visitorId;
    phase = 'stay';
    stay = {
      id: visitorId,
      x: clamp(Math.round(x), x0, x1),
      y: vcfg.stayY,
      flip: flip ? 1 : 0,
      t: 0,
      mode: visitorId === 'puffer' ? 'small' : 'sit_shut',
      modeT: 0,
      nextChange: rnd(2.2, 4.8),
      hop: null,
      puff: null,
      heronPokes: 0,
      heronPokeReset: 0,
    };
  }

  function releaseCreaturesAfterClip(lastFr, skipWho = null) {
    const cf = findInFrame(lastFr, isCrowName);
    const ff = findInFrame(lastFr, isFishName);
    const ch = Nest.propsKit?.crowHelpers;
    if (skipWho) { skipWho.pose = null; skipWho.act = null; }
    if (Nest.crow && Nest.crow !== skipWho && Nest.crow.state !== 'held') {
      const onDesk = cf && cf[2] + cf[4] < 55;
      Nest.crow.setState('idle');
      Nest.crow.pose = null;
      Nest.crow.act = null;
      Nest.crow.x = clamp(cf ? Math.round(cf[1] + cf[3] / 2) : Nest.crow.x, Nest.crow.xMin, Nest.crow.xMax);
      Nest.crow.face = cf ? (cf[5] ? -1 : 1) : Nest.crow.face;
      Nest.crow.sq = Nest.crow.sqv = 0;
      if (onDesk && ch && ch.offDesk) {
        Nest.crow.y = P().surf.desk.y;
        ch.offDesk(Nest.crow);
      } else {
        Nest.crow.y = Nest.crow.floor;
        Nest.crow.idle(rnd(1.2, 2.6));
      }
    }
    if (Nest.fish && Nest.fish !== skipWho && Nest.fish.state !== 'held') {
      Nest.fish.pose = null;
      Nest.fish.act = null;
      Nest.fish.x = clamp(ff ? Math.round(ff[1] + ff[3] / 2) : Nest.fish.x, Nest.fish.xMin, Nest.fish.xMax);
      Nest.fish.y = Nest.fish.floor;
      Nest.fish.face = ff ? (ff[5] ? 1 : -1) : Nest.fish.face;
      Nest.fish.sq = Nest.fish.sqv = 0;
      Nest.fish.idle(rnd(1.2, 2.6));
    }
  }

  function finishClip() {
    const c = clip;
    const lastFr = c.frames[Math.min(c.endFrame, c.frames.length - 1)];
    clip = null;

    if (c.kind === 'arrive') {
      const vf = findInFrame(lastFr, isVisitorName);
      if (c.visitorId === 'puffer') hasLeaf = true;
      stayLeft = rnd(STAY_MIN, STAY_MAX);
      nextActLeft = rnd(ACT_MIN, ACT_MAX);
      doneActs = new Set();
      enterStay(c.visitorId, vf ? vf[1] : 82, vf ? vf[5] : 1);
      releaseCreaturesAfterClip(lastFr);
      return;
    }

    if (c.kind === 'act') {
      doneActs.add(c.name);
      if (c.name === 'puffer_wait') {
        const peb = trinketById('gift_pebble');
        const pf = findInFrame(lastFr, (n) => n === 'gift_pebble');
        if (peb && peb.state === 'visitor') {
          Nest.trinkets.release(peb, 'floor', { x: pf ? pf[1] + 2 : 63, y: P().trinketFloorY, vx: 0, vy: 0 });
        }
      } else if (c.name === 'heron_swallow') {
        heronSwallowed = true;
        const peb = trinketById('gift_pebble');
        if (peb) Nest.trinkets.release(peb, 'swallowed');
        const flw = trinketById('gift_flower');
        const ff = findInFrame(lastFr, (n) => n === 'gift_flower');
        if (flw && flw.state === 'visitor') {
          Nest.trinkets.release(flw, 'fall', { x: ff ? ff[1] + 2 : 68, y: ff ? ff[2] + 4 : 68, vx: 0, vy: 0 });
        }
      }
      const vf = findInFrame(lastFr, isVisitorName);
      nextActLeft = rnd(ACT_MIN, ACT_MAX);
      enterStay(c.visitorId, vf ? vf[1] : (stay ? stay.x : 80), vf ? vf[5] : 0);
      releaseCreaturesAfterClip(lastFr);
      return;
    }

    if (c.kind === 'leave') {
      const didSpit = c.visitorId === 'heron' && (heronSwallowed || c.opts.forceSpit);
      if (c.visitorId === 'puffer') hasLeaf = false;
      active = null;
      stay = null;
      phase = 'idle';
      doneActs = new Set();
      coolLeft = COOL_SEC;
      if (didSpit) {
        heronSwallowed = false;
        const peb = trinketById('gift_pebble');
        const sp = D().visitors.heron.spitLidPos;
        if (peb) {
          Nest.trinkets.release(peb, 'lid', { x: sp.x + 2.5, y: sp.y + 4, vx: 0, vy: 0 });
          lidPebble = true;
          lidPebbleT = 2.4;
        }
      }
      releaseCreaturesAfterClip(lastFr);
    }
  }

  function startRetreat(visitorId, itemObj, skipWho = null) {
    const vcfg = D().visitors[visitorId];
    const box = D().boxes[vcfg.boxIdx];
    clip = null;
    active = null;
    hasLeaf = false;
    phase = 'retreat';
    retreat = {
      visitorId,
      boxIdx: vcfg.boxIdx,
      clipY: box.clipY,
      img: itemObj[0],
      x: itemObj[1],
      y: itemObj[2],
      w: itemObj[3],
      h: itemObj[4],
      t: 0,
      stage: 'drop',
    };
    releaseCreaturesAfterClip(null, skipWho);
  }

  function interruptByPickup(who) {
    if (phase === 'prep' && prep) {
      const wasArrive = prep.kind === 'arrive';
      const other = who === Nest.crow ? Nest.fish : Nest.crow;
      prep = null;
      phase = wasArrive ? 'idle' : 'stay';
      if (other && other.state !== 'held') other.idle(rnd(1, 2));
      return;
    }
    if (phase !== 'play' && phase !== 'pause') return;
    const c = clip;
    const fr = c.frames[Math.min(c.frame, c.frames.length - 1)];
    const vcfg = D().visitors[c.visitorId];

    // 停顿浮起中或还没变身时被打断，直接退回盒子。
    if (c.kind === 'arrive' && c.frame < vcfg.arriveDoneFrame) {
      const itemObj = findInFrame(fr, (n) => n.startsWith('puffer_lemon') || n.startsWith('puffer_doze') || n.startsWith('heron_rice'));
      if (itemObj) {
        startRetreat(c.visitorId, itemObj, who);
        return;
      }
      clip = null;
      active = null;
      hasLeaf = false;
      phase = 'idle';
      releaseCreaturesAfterClip(fr, who);
      return;
    }

    // 已经变回柠檬或饭团进盒子的收尾阶段，直接算回家并保住石子不丢。
    if (c.kind === 'leave' && c.frame >= vcfg.leaveGoneFrame) {
      const peb = trinketById('gift_pebble');
      if (c.visitorId === 'heron' && heronSwallowed && peb) {
        heronSwallowed = false;
        const pf = findInFrame(fr, (n) => n === 'gift_pebble');
        const sp = D().visitors.heron.spitLidPos;
        Nest.trinkets.release(peb, 'fall', { x: pf ? pf[1] + 2 : sp.x + 2, y: pf ? pf[2] + 4 : sp.y + 4, vx: -12, vy: -18 });
      }
      if (c.visitorId === 'puffer') hasLeaf = false;
      clip = null;
      active = null;
      stay = null;
      phase = 'idle';
      coolLeft = COOL_SEC;
      releaseCreaturesAfterClip(fr, who);
      return;
    }

    // 演到一半被打断：客人留在原地自己待着，石子和小花掉到地上不丢。
    const peb = trinketById('gift_pebble');
    const flw = trinketById('gift_flower');
    const pf = findInFrame(fr, (n) => n === 'gift_pebble');
    const ff = findInFrame(fr, (n) => n === 'gift_flower');
    if (peb && peb.state === 'visitor') {
      if (pf) Nest.trinkets.release(peb, 'fall', { x: pf[1] + 2, y: pf[2] + 4, vx: rnd(-12, 12), vy: -16 });
      else Nest.trinkets.release(peb, 'nest', { x: P().nest.trinketHome.x, y: P().nest.trinketHome.y });
    }
    if (flw && flw.state === 'visitor') {
      if (ff) Nest.trinkets.release(flw, 'fall', { x: ff[1] + 2, y: ff[2] + 4, vx: rnd(-12, 12), vy: -16 });
      else Nest.trinkets.release(flw, 'nest', { x: P().nest.trinketHome.x, y: P().nest.trinketHome.y });
    }

    if (c.kind === 'arrive') {
      if (c.visitorId === 'puffer') hasLeaf = true;
      stayLeft = rnd(STAY_MIN, STAY_MAX);
      nextActLeft = rnd(ACT_MIN, ACT_MAX);
      doneActs = new Set();
    } else if (c.kind === 'leave') {
      stayLeft = Math.max(stayLeft, 15);
    }
    const vf = findInFrame(fr, isVisitorName);
    clip = null;
    enterStay(c.visitorId, vf ? vf[1] : (stay ? stay.x : 82), vf ? vf[5] : 1);
    releaseCreaturesAfterClip(fr, who);
  }

  Nest.onDrop((who, isPickUp) => {
    if (isPickUp && (phase === 'play' || phase === 'pause' || phase === 'prep')) {
      interruptByPickup(who);
    }
  });

  function pickNextAct() {
    if (!active) return null;
    const vcfg = D().visitors[active];
    const pool = (vcfg.acts || []).filter((name) => {
      if (doneActs.has(name)) return false;
      if (name === 'puffer_wait') {
        const peb = trinketById('gift_pebble');
        return !!peb && peb.state === 'nest';
      }
      if (name === 'heron_swallow') {
        const peb = trinketById('gift_pebble');
        const flw = trinketById('gift_flower');
        return !!peb && peb.state === 'nest' && !!flw && flw.state === 'nest';
      }
      return true;
    });
    if (!pool.length) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function fetchLidPebble() {
    const peb = trinketById('gift_pebble');
    if (!peb || peb.state !== 'lid') { lidPebble = false; return; }
    const c = Nest.crow;
    if (!c || !c.isFree() || c.busyWith(peb) || !c.canCarry(peb) || Nest.life?.sleepy?.(c)) {
      lidPebbleT = 1.5;
      return;
    }
    c.claim(peb);
    const sp = D().visitors.heron.spitLidPos;
    c.goTo(96, () => {
      if (peb.state !== 'lid' || !c.canCarry(peb)) return c.idle();
      c.face = 1;
      c.jumpTo(sp.x - 4, 62, 0.45, 10, () => {
        if (peb.state !== 'lid' || !c.canCarry(peb)) {
          return c.jumpTo(92, c.floor, 0.45, 6, () => c.idle());
        }
        Nest.trinkets.take(c, peb);
        lidPebble = false;
        c.jumpTo(92, c.floor, 0.45, 6, () => Nest.trinkets.returnToNest(c, peb));
      });
    });
  }

  function updateStay(dt) {
    if (!stay) return;
    const s = stay;
    const [x0, x1] = D().visitors[s.id].stayRange;
    s.t += dt;
    s.modeT += dt;

    if (s.id === 'puffer') {
      if (s.puff) {
        s.puff.t += dt;
        if (s.puff.t >= 1.5 && !s.puff.deflating) {
          s.puff.deflating = true;
          for (let k = 0; k < 5; k++) {
            puffDots.push({
              id: puffNextId++,
              x: s.x + (s.flip ? 13 : 1) + rnd(-1, 1),
              y: s.y + 4 + rnd(-2, 2),
              vx: (s.flip ? 1 : -1) * rnd(8, 18),
              vy: rnd(-8, 4),
              life: 0.45,
              t: 0,
            });
          }
        }
        if (s.puff.t >= 1.85) {
          s.puff = null;
          s.mode = 'small';
          s.modeT = 0;
        }
        return;
      }
      if (s.hop) {
        s.hop.t += dt;
        const k = Math.min(1, s.hop.t / s.hop.dur);
        s.x = s.hop.x0 + (s.hop.x1 - s.hop.x0) * k;
        if (k >= 1) {
          s.x = Math.round(s.hop.x1);
          s.hop = null;
          s.nextChange = rnd(2.2, 4.8);
          s.modeT = 0;
        }
        return;
      }
      if (s.modeT >= s.nextChange) {
        s.modeT = 0;
        const r = Math.random();
        if (s.mode === 'doze') {
          s.mode = 'small';
          s.nextChange = rnd(2.5, 5);
        } else if (r < 0.45) {
          s.mode = 'doze';
          s.nextChange = rnd(1.8, 3.6);
        } else {
          const step = (Math.random() < 0.5 ? -1 : 1) * rnd(3, 6);
          const nx = clamp(Math.round(s.x + step), x0, x1);
          if (Math.abs(nx - s.x) >= 2) {
            s.flip = nx < s.x ? 1 : 0;
            s.hop = { x0: s.x, x1: nx, t: 0, dur: 0.35 };
          } else {
            s.nextChange = rnd(2, 4);
          }
        }
      }
      return;
    }

    // 夜鹭自己待着，大部分时间闭眼蹲着，偶尔站起换方向再蹲下。
    if (s.heronPokeReset > 0) {
      s.heronPokeReset -= dt;
      if (s.heronPokeReset <= 0) s.heronPokes = 0;
    }
    if (s.modeT >= s.nextChange) {
      s.modeT = 0;
      if (s.mode === 'stand') {
        s.flip = 1 - s.flip;
        s.mode = 'sit';
        s.nextChange = rnd(0.8, 1.5);
      } else if (s.mode === 'sit') {
        s.mode = 'sit_shut';
        s.nextChange = rnd(4.5, 9);
      } else {
        const r = Math.random();
        if (r < 0.25) {
          s.mode = 'stand';
          s.nextChange = rnd(1.0, 1.8);
        } else if (r < 0.45) {
          s.mode = 'sit';
          s.nextChange = rnd(1.2, 2.2);
        } else {
          s.nextChange = rnd(4, 8);
        }
      }
    }
  }

  function update(dt) {
    if (!hasBoxes()) return;
    const simDt = dt * (Nest.simScale || 1);

    for (const [idx, pk] of [...peeks.entries()]) {
      pk.t += dt;
      if (pk.t >= 0.55) peeks.delete(idx);
    }
    for (let i = puffDots.length - 1; i >= 0; i--) {
      const p = puffDots[i];
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.t >= p.life) puffDots.splice(i, 1);
    }
    if (coolLeft > 0) coolLeft = Math.max(0, coolLeft - simDt);

    if (lidPebble && phase === 'idle') {
      const peb = trinketById('gift_pebble');
      if (!peb || peb.state !== 'lid') {
        lidPebble = false;
      } else if (!Nest.crow?.busyWith?.(peb)) {
        lidPebbleT -= dt;
        if (lidPebbleT <= 0) fetchLidPebble();
      }
    }

    if (phase === 'retreat' && retreat) {
      retreat.t += dt;
      if (retreat.stage === 'drop') {
        retreat.y += 38 * dt;
        if (retreat.y >= retreat.clipY + 2) {
          retreat.stage = 'close';
          retreat.t = 0;
        }
      } else if (retreat.t >= 0.22) {
        retreat = null;
        phase = 'idle';
      }
      return;
    }

    if (phase === 'prep' && prep) {
      prep.timeout -= dt;
      if (prep.timeout <= 0 || creaturesBlocked()) {
        const wasArrive = prep.kind === 'arrive';
        prep = null;
        phase = wasArrive ? 'idle' : 'stay';
        return;
      }
      if (!prep.crowSent && creatureReadyForPrep(Nest.crow)) {
        prep.crowSent = true;
        sendCreatureToPrep(Nest.crow, prep.crowTx, prep.crowFace, prep.crowDesk, () => { if (prep) prep.crowDone = true; });
      }
      if (!prep.fishSent && creatureReadyForPrep(Nest.fish)) {
        prep.fishSent = true;
        sendCreatureToPrep(Nest.fish, prep.fishTx, prep.fishFace, false, () => { if (prep) prep.fishDone = true; });
      }
      if (!prep.visDone && stay && prep.visTx !== null) {
        const dx = prep.visTx - stay.x;
        if (Math.abs(dx) <= 1.2) {
          stay.x = prep.visTx;
          prep.visDone = true;
        } else {
          stay.flip = dx < 0 ? 1 : 0;
          stay.x += Math.sign(dx) * Math.min(Math.abs(dx), 18 * dt);
        }
      }
      if (prep.crowDone && prep.fishDone && prep.visDone) {
        const { kind, visitorId, clipName, opts } = prep;
        prep = null;
        beginClip(kind, visitorId, clipName, opts);
      }
      return;
    }

    if (phase === 'pause' && clip) {
      clip.pauseT += dt;
      if (clip.pauseT >= PAUSE_TIMEOUT) {
        const fr = clip.frames[clip.frame];
        const itemObj = findInFrame(fr, (n) => n.startsWith('puffer_lemon') || n.startsWith('puffer_doze') || n.startsWith('heron_rice'));
        if (itemObj) startRetreat(clip.visitorId, itemObj);
        else { clip = null; active = null; phase = 'idle'; releaseCreaturesAfterClip(fr); }
      }
      return;
    }

    if (phase === 'play' && clip) {
      clip.t += dt;
      const target = Math.floor(clip.t * clip.fps);
      const nextPause = clip.pauses[clip.nextPauseIdx];
      if (nextPause !== undefined && target >= nextPause) {
        clip.frame = nextPause;
        clip.t = nextPause / clip.fps;
        clip.pauseT = 0;
        phase = 'pause';
        syncCreaturesToFrame(clip.frames[clip.frame]);
        return;
      }
      if (target > clip.endFrame) {
        finishClip();
        return;
      }
      clip.frame = target;
      if (clip.name === 'heron_swallow' && !clip.swallowDone && clip.frame >= 86) {
        clip.swallowDone = true;
        heronSwallowed = true;
        const peb = trinketById('gift_pebble');
        if (peb) Nest.trinkets.release(peb, 'swallowed');
      }
      if (clip.name === 'puffer_arrive' && clip.frame >= 71) hasLeaf = true;
      syncCreaturesToFrame(clip.frames[clip.frame]);
      return;
    }

    if (phase === 'stay' && active && stay) {
      updateStay(dt);
      stayLeft -= simDt;
      nextActLeft -= simDt;
      if (stayLeft <= 0 || nearBedtime()) {
        if (!creaturesBlocked()) {
          startPrep('leave', active, D().visitors[active].leave);
        }
        return;
      }
      if (nextActLeft <= 0) {
        nextActLeft = rnd(ACT_MIN, ACT_MAX);
        const actName = pickNextAct();
        if (actName && !creaturesBlocked()) {
          startPrep('act', active, actName);
        }
      }
    }
  }

  function floatHitBox() {
    if (phase !== 'pause' || !clip) return null;
    const fr = clip.frames[clip.frame];
    const obj = findInFrame(fr, (n) => n.startsWith('puffer_lemon') || n.startsWith('puffer_doze') || n.startsWith('heron_rice'));
    if (!obj) return null;
    const bob = Math.round(Math.sin(clip.pauseT * 3.2));
    return { x0: obj[1] - 3, x1: obj[1] + obj[3] + 3, y0: obj[2] + bob - 3, y1: obj[2] + bob + obj[4] + 3 };
  }

  function stayHitBox() {
    if (phase !== 'stay' || !stay) return null;
    const w = stay.id === 'puffer' ? 15 : 16;
    const h = stay.id === 'puffer' ? 13 : 13;
    return { x0: stay.x - 1, x1: stay.x + w + 1, y0: stay.y - 2, y1: stay.y + h + 1 };
  }

  function click(x, y) {
    if (!hasBoxes()) return false;
    const fb = floatHitBox();
    if (fb && x >= fb.x0 && x <= fb.x1 && y >= fb.y0 && y <= fb.y1) {
      clip.nextPauseIdx++;
      clip.frame++;
      clip.t = clip.frame / clip.fps;
      clip.pauseT = 0;
      phase = 'play';
      return true;
    }

    const sb = stayHitBox();
    if (sb && x >= sb.x0 && x <= sb.x1 && y >= sb.y0 && y <= sb.y1) {
      if (stay.id === 'puffer') {
        if (!stay.puff) {
          stay.puff = { t: 0, deflating: false };
          stay.hop = null;
          for (let k = 0; k < 8; k++) {
            const ang = (k / 8) * Math.PI * 2;
            puffDots.push({
              id: puffNextId++,
              x: stay.x + 7 + Math.cos(ang) * 4,
              y: stay.y + 5 + Math.sin(ang) * 4,
              vx: Math.cos(ang) * 16,
              vy: Math.sin(ang) * 16,
              life: 0.4,
              t: 0,
            });
          }
        }
        return true;
      }
      if (stay.id === 'heron') {
        stay.heronPokes++;
        stay.heronPokeReset = 8;
        if (stay.heronPokes === 5) {
          stay.mode = 'sit';
          stay.modeT = 0;
          stay.nextChange = 2.6;
        } else if (stay.heronPokes >= 6) {
          stay.flip = 1 - stay.flip;
          stay.mode = 'sit_shut';
          stay.modeT = 0;
          stay.nextChange = 5;
          stay.heronPokes = 0;
        }
        return true;
      }
    }

    const idx = boxAt(x, y);
    if (idx < 0) return false;
    const box = D().boxes[idx];
    if (box.id && canInvite(box.id)) {
      startPrep('arrive', box.id, D().visitors[box.id].arrive);
      return true;
    }
    startPeek(idx);
    return true;
  }

  function isHotspot(x, y) {
    if (!hasBoxes()) return false;
    const fb = floatHitBox();
    if (fb && x >= fb.x0 && x <= fb.x1 && y >= fb.y0 && y <= fb.y1) return true;
    const sb = stayHitBox();
    if (sb && x >= sb.x0 && x <= sb.x1 && y >= sb.y0 && y <= sb.y1) return true;
    return boxAt(x, y) >= 0;
  }

  function boxTipAt(x, y) {
    if (!hasBoxes()) return '';
    const idx = boxAt(x, y);
    return idx >= 0 ? D().boxes[idx].tip : '';
  }

  function drawScaled(ctx, name, x, y, w, h, flip) {
    const im = Nest.img[name];
    if (!im) return;
    const sp = w === im.width && h === im.height ? im : Nest.squash(im, w, h, name);
    ctx.save();
    if (flip) {
      ctx.translate(Math.round(x) + w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(sp, 0, Math.round(y));
    } else {
      ctx.drawImage(sp, Math.round(x), Math.round(y));
    }
    ctx.restore();
  }

  function drawTrinketAt(ctx, name, x, y) {
    const kind = name === 'gift_pebble' ? 'pebble' : name === 'gift_flower' ? 'flower' : 'sequin';
    const a = Nest.trinkets?.ART?.[kind];
    if (!a) return;
    Nest.drawRows(ctx, a.rows, a.pal, Math.round(x), Math.round(y));
  }

  function drawEntry(ctx, o, clipName, frameIdx, pauseBob = 0) {
    const [name, x, rawY, w, h, flip] = o;
    const y = rawY + pauseBob;
    if (name === 'heart') {
      Nest.fx.miniHeart(ctx, Math.round(x), Math.round(y));
      return;
    }
    if (name.startsWith('px:')) {
      ctx.fillStyle = `#${name.slice(3)}`;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
      return;
    }
    if (isLidName(name)) {
      const im = Nest.img[name];
      if (im) Nest.light.drawImage(ctx, name, im, x, y);
      return;
    }
    if (name === 'gift_pebble' || name === 'gift_flower') {
      drawTrinketAt(ctx, name, x, y);
      return;
    }

    drawScaled(ctx, name, x, y, w, h, flip);

    // 戴帽子时，乌鸦和小鱼的帽子跟着帧里的头顶走。
    if (isCrowName(name) && Nest.crow?.hat) {
      Nest.hats.drawOnBody(ctx, Nest.crow, Math.round(x + w / 2), Math.round(y), !!flip, name);
    } else if (isFishName(name) && Nest.fish?.hat) {
      Nest.hats.drawOnBody(ctx, Nest.fish, Math.round(x + w / 2), Math.round(y), !!flip, name);
    }

    // 夜鹭咽石子时脖子鼓起一格往下滑。
    const bulgeMap = D().bulge?.[clipName];
    if (bulgeMap && name === 'heron_stand' && bulgeMap[String(frameIdx)]) {
      for (const dy of bulgeMap[String(frameIdx)]) {
        const bx = flip ? Math.round(x) + 2 : Math.round(x) + w - 4;
        const wx = flip ? bx + 1 : bx - 1;
        ctx.fillStyle = '#1E2430';
        ctx.fillRect(bx, Math.round(y) + dy, 1, 1);
        ctx.fillStyle = '#F5F6FA';
        ctx.fillRect(wx, Math.round(y) + dy, 1, 1);
      }
    }
  }

  function boxClipY(clipName, frameIdx, objName) {
    const list = D().boxClips?.[clipName];
    if (!list) return null;
    for (const r of list) {
      if (frameIdx >= r.from && frameIdx <= r.to && objName.startsWith(r.prefix)) return r.clipY;
    }
    return null;
  }

  function remapLeafEntry(o, clipName, frameIdx, fr) {
    const host = leafHost();
    if (!host || host === 'crow') return o;
    const rug = D().visitors.puffer.rugLeaf;
    const ff = findInFrame(fr, isFishName);
    const fishTarget = ff
      ? leafPosFor(ff[1] + ff[3] / 2, ff[2], ff[5] ? 1 : -1)
      : { x: rug.x, y: rug.y };
    const dest = host === 'fish' ? fishTarget : rug;

    if (clipName === 'puffer_arrive') {
      if (frameIdx < 71) return o;
      if (frameIdx <= 100) {
        const k = (frameIdx - 71) / 29;
        const sx = 86, sy = 39;
        const nx = Math.round(sx + (dest.x - sx) * k);
        const ny = Math.round(sy + (dest.y - sy) * k - Math.sin(k * Math.PI) * 5);
        return [o[0], nx, ny, o[3], o[4], o[5]];
      }
      return [o[0], dest.x, dest.y, o[3], o[4], o[5]];
    }
    if (clipName === 'puffer_leave') {
      if (frameIdx <= 112) return [o[0], dest.x, dest.y, o[3], o[4], o[5]];
      if (frameIdx <= 119) {
        const k = (frameIdx - 112) / 7;
        const arcX = host === 'rug' ? Math.sin(k * Math.PI) * 7 : 0;
        const nx = Math.round(dest.x + (81 - dest.x) * k + arcX);
        const ny = Math.round(dest.y + (49 - dest.y) * k - Math.sin(k * Math.PI) * 10);
        return [o[0], nx, ny, o[3], o[4], o[5]];
      }
      return o;
    }
    return o;
  }

  function drawBack(ctx) {
    if (!hasBoxes()) return;

    // 河豚在家且藤篮盖着时，篮边露一截绿叶。
    const lid0Open = peeks.has(0) ||
      (retreat && retreat.boxIdx === 0) ||
      ((phase === 'play' || phase === 'pause') && clip && clip.frames[clip.frame].some((o) => o[0].startsWith('tent_lid0')));
    if (active !== 'puffer' && !lid0Open && !(retreat && retreat.visitorId === 'puffer')) {
      const hl = D().visitors.puffer.homeLeaf;
      const im = Nest.img[hl.img];
      if (im) ctx.drawImage(im, hl.x, hl.y);
    }

    // 掀盖预览小动作。
    for (const [idx, pk] of peeks.entries()) {
      const b = D().boxes[idx];
      const st = pk.t < 0.15 ? 1 : pk.t < 0.40 ? 2 : 1;
      const key = `${b.lidPrefix}_${st}`;
      const im = Nest.img[key];
      if (im) Nest.light.drawImage(ctx, key, im, b.x, b.y);
    }

    // 停顿超时退回盒子里。
    if (phase === 'retreat' && retreat) {
      const b = D().boxes[retreat.boxIdx];
      const key = `${b.lidPrefix}_${retreat.stage === 'drop' ? 2 : 1}`;
      const lim = Nest.img[key];
      if (lim) Nest.light.drawImage(ctx, key, lim, b.x, b.y);
      if (retreat.stage === 'drop') {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, 120, retreat.clipY);
        ctx.clip();
        drawScaled(ctx, retreat.img, retreat.x, retreat.y, retreat.w, retreat.h, 0);
        ctx.restore();
      }
    }

    // 演播中的盒盖和进出盒口裁剪件先画在书架层。
    if ((phase === 'play' || phase === 'pause') && clip) {
      const fr = clip.frames[clip.frame];
      for (const o of fr) {
        if (isLidName(o[0])) {
          drawEntry(ctx, o, clip.name, clip.frame, 0);
          continue;
        }
        const cy = boxClipY(clip.name, clip.frame, o[0]);
        if (cy !== null) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, 120, cy);
          ctx.clip();
          drawEntry(ctx, o, clip.name, clip.frame, 0);
          ctx.restore();
        }
      }
    }

    // 夜鹭吐在布筐盖子上的石子。
    const peb = trinketById('gift_pebble');
    if (peb && peb.state === 'lid') {
      const sp = D().visitors.heron.spitLidPos;
      drawTrinketAt(ctx, 'gift_pebble', sp.x, sp.y);
    }
  }

  function drawShadow(ctx) {
    if (!hasBoxes()) return;
    if (phase === 'stay' && stay) {
      const w = stay.id === 'puffer' ? 14 : 16;
      const cx = Math.round(stay.x + w / 2);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(cx - 5, 81, 10, 1);
    }
  }

  function drawStay(ctx) {
    if (!stay) return;
    const s = stay;
    if (s.id === 'puffer') {
      let name = s.mode === 'doze' ? 'puffer_doze' : 'puffer_small';
      let dy = Math.sin(s.t * 2.4) > 0.65 ? -1 : 0;
      if (s.puff) {
        name = s.puff.deflating ? 'puffer_big_soft' : 'puffer_big';
        dy = s.puff.deflating ? -1 : -3;
      } else if (s.hop) {
        const k = s.hop.t / s.hop.dur;
        dy = -Math.round(Math.sin(k * Math.PI) * 3);
      }
      const im = Nest.img[name];
      if (im) drawScaled(ctx, name, Math.round(s.x), s.y + dy, im.width, im.height, s.flip);
      return;
    }
    const name = s.mode === 'stand' ? 'heron_stand' : s.mode === 'sit' ? 'heron_sit' : 'heron_sit_shut';
    const im = Nest.img[name];
    const y = name === 'heron_stand' ? 69 : 70;
    if (im) drawScaled(ctx, name, Math.round(s.x), y, im.width, im.height, s.flip);
  }

  function drawClip(ctx) {
    if (!clip) return;
    const fr = clip.frames[clip.frame];
    const bob = phase === 'pause' ? Math.round(Math.sin(clip.pauseT * 3.2)) : 0;
    const hasLeafInFrame = fr.some((o) => isLeafName(o[0]));

    for (const raw of fr) {
      if (isLidName(raw[0])) continue;
      if (boxClipY(clip.name, clip.frame, raw[0]) !== null) continue;
      let o = raw;
      if (isLeafName(o[0])) o = remapLeafEntry(o, clip.name, clip.frame, fr);
      const isFloatObj = phase === 'pause' && (o[0].startsWith('puffer_lemon') || o[0].startsWith('puffer_doze') || o[0].startsWith('heron_rice'));
      drawEntry(ctx, o, clip.name, clip.frame, isFloatObj ? bob : 0);
    }

    // puffer_wait 帧表不含叶子，按当前戴叶位置补画。
    if (hasLeaf && clip.kind === 'act' && !hasLeafInFrame && active === 'puffer' && !clip.opts.rawTiming) {
      const host = leafHost();
      const im = Nest.img.puffer_leaf;
      if (im) {
        if (host === 'rug') {
          const r = D().visitors.puffer.rugLeaf;
          ctx.drawImage(im, r.x, r.y);
        } else {
          const target = findInFrame(fr, host === 'crow' ? isCrowName : isFishName);
          if (target) {
            const face = host === 'crow' ? (target[5] ? -1 : 1) : (target[5] ? 1 : -1);
            const pos = leafPosFor(target[1] + target[3] / 2, target[2], face);
            ctx.drawImage(im, pos.x, pos.y);
          }
        }
      }
    }
  }

  function gramoCapY() {
    const g = Nest.gramo;
    if (g && g.isVisualPlaced?.() && g.item.state === 'rest') return g.item.bottom() - 0.5;
    return 999;
  }

  function collectLayers(layers, ctx) {
    if (!hasBoxes()) return;
    const cap = gramoCapY();
    if ((phase === 'play' || phase === 'pause') && clip) {
      layers.push({ y: Math.min(79.5, cap), draw: () => drawClip(ctx) });
      return;
    }
    if (phase === 'stay' && stay) {
      layers.push({ y: Math.min(80.5, cap), draw: () => drawStay(ctx) });
    }
    if (hasLeaf && leafHost() === 'rug') {
      const im = Nest.img.puffer_leaf;
      const r = D().visitors.puffer.rugLeaf;
      if (im) layers.push({ y: 77.5, draw: () => ctx.drawImage(im, r.x, r.y) });
    }
  }

  function drawLeafOn(ctx, who) {
    if (!hasBoxes() || !hasLeaf || phase === 'play' || phase === 'pause') return;
    if (!who || who.state === 'held') return;
    if (leafHost() !== who.name) return;
    const im = Nest.img.puffer_leaf;
    if (!im) return;
    const h = creatureHeadPos(who);
    const pos = leafPosFor(h.ax, h.topY, h.face);
    ctx.drawImage(im, pos.x, pos.y);
  }

  function drawFront(ctx) {
    if (!puffDots.length) return;
    ctx.fillStyle = '#FFF0BE';
    for (const p of puffDots) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  function onRoomLeave() {
    const hadVisitor = active !== null || phase !== 'idle' || lidPebble;
    clip = null;
    prep = null;
    retreat = null;
    stay = null;
    active = null;
    phase = 'idle';
    hasLeaf = false;
    heronSwallowed = false;
    lidPebble = false;
    doneActs = new Set();
    peeks.clear();
    puffDots.length = 0;
    for (const c of Nest.creatures || []) {
      if (c.pose?.visitor) { c.pose = null; c.act = null; if (c.state === 'act') c.idle(); }
    }
    const pl = Nest.placeOf('tent');
    const sp = pl.nest?.trinketSpots;
    for (const [id, idx] of [['gift_pebble', 1], ['gift_flower', 2]]) {
      const tr = trinketById(id);
      if (tr && (['visitor', 'swallowed', 'lid'].includes(tr.state) || (hadVisitor && tr.state !== 'nest'))) {
        Nest.trinkets.release(tr, 'nest', { x: sp ? sp[idx].x : 25, y: sp ? sp[idx].y : 76, vx: 0, vy: 0 });
      }
    }
  }

  window.addEventListener('beforeunload', onRoomLeave);

  function stayZone() {
    if (!hasBoxes() || phase !== 'stay' || !stay) return null;
    return [stay.x - 10, stay.x + 24];
  }

  function holdsCreature(c) {
    if (!prep || !c) return false;
    return (c === Nest.crow && prep.crowDone) || (c === Nest.fish && prep.fishDone);
  }

  function requestBedtimeLeave() {
    if (!hasBoxes() || phase !== 'stay' || !active) return false;
    if (!creaturesBlocked()) {
      startPrep('leave', active, D().visitors[active].leave);
      return true;
    }
    return false;
  }

  Nest.visitors = {
    update,
    drawBack,
    drawShadow,
    collectLayers,
    drawLeafOn,
    drawFront,
    click,
    hitFloat: (x, y) => {
      const fb = floatHitBox();
      return !!fb && x >= fb.x0 && x <= fb.x1 && y >= fb.y0 && y <= fb.y1;
    },
    isHotspot,
    boxTipAt,
    isClipPlaying: () => phase === 'play' || phase === 'pause',
    isPrepping: () => phase === 'prep',
    isPresent: () => hasBoxes() && (active !== null || phase !== 'idle'),
    holdsCreature,
    stayZone,
    requestBedtimeLeave,
    onRoomLeave,
    demo: {
      playClip(clipName, opts = null) {
        const visitorId = clipName.startsWith('puffer') ? 'puffer' : 'heron';
        const kind = clipName.endsWith('_arrive') ? 'arrive' : clipName.endsWith('_leave') ? 'leave' : 'act';
        if (kind === 'leave' && opts?.forceSpit) heronSwallowed = true;
        if (visitorId === 'puffer' && (kind === 'act' || kind === 'leave')) hasLeaf = true;
        beginClip(kind, visitorId, clipName, { skipPauses: true, ...(opts || {}) });
      },
      setFrame(idx) {
        if (!clip) return;
        clip.frame = clamp(idx, 0, clip.frames.length - 1);
        clip.t = clip.frame / clip.fps;
        if (clip.name === 'puffer_arrive') hasLeaf = clip.frame >= 71;
        syncCreaturesToFrame(clip.frames[clip.frame]);
      },
      clickBox(idx) {
        const b = D().boxes[idx];
        return b ? click((b.hit.x0 + b.hit.x1) / 2, (b.hit.y0 + b.hit.y1) / 2) : false;
      },
      clickFloat() {
        const fb = floatHitBox();
        return fb ? click((fb.x0 + fb.x1) / 2, (fb.y0 + fb.y1) / 2) : false;
      },
      clickVisitor() {
        const sb = stayHitBox();
        return sb ? click((sb.x0 + sb.x1) / 2, (sb.y0 + sb.y1) / 2) : false;
      },
      setTimers(s, a, c) {
        if (typeof s === 'number') stayLeft = s;
        if (typeof a === 'number') nextActLeft = a;
        if (typeof c === 'number') coolLeft = c;
      },
      state: () => ({
        active, phase,
        clip: clip ? { name: clip.name, frame: clip.frame, pauseT: clip.pauseT } : null,
        stay: stay ? { ...stay } : null,
        hasLeaf, leafHost: leafHost(), heronSwallowed, lidPebble, coolLeft, stayLeft, nextActLeft,
        doneActs: [...doneActs],
        peeks: [...peeks.keys()],
      }),
    },
  };
})();
