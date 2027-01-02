// 帐篷小屋的盒子，窝蛋和客人系统，按 visitors_data.js 配置和逐帧坐标演播。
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
  const EGG_MIN = 120;
  const EGG_MAX = 300;
  const EGG_AWAY_DELAY = 600;
  const FADE_DUR = 0.45;

  const isCrowName = (n) => n === 'crow' || n.startsWith('crow_');
  const isFishName = (n) => n === 'fish' || n.startsWith('fish_');
  const isLidName = (n) => n.startsWith('tent_lid');
  const isLeafName = (n) => n === 'puffer_leaf' || n === 'puffer_leaf2';
  const CROW_MIMIC_IMGS = new Set([
    'crow_preen', 'crow_preen2', 'crow_lean', 'crow_lean_open',
    'crow_bow', 'crow_bow_shut', 'crow_peck', 'crow_peck_sparkle',
    'crow_dip1', 'crow_dip2', 'crow_dip3',
  ]);
  const PARROT_BOW_SEQ = [
    ['parrot_bow1', 0.08], ['parrot_bow2', 0.08], ['parrot_bow3', 0.26],
    ['parrot_bow2', 0.08], ['parrot_bow1', 0.08],
  ];
  const NOTE_SHAKE_DX = [1, 0, 1, 1, 0, 1, 0];

  let active = null;
  let phase = 'idle';
  let clip = null;
  let prep = null;
  let retreat = null;
  let stay = null;
  let stayLeft = 0;
  let nextActLeft = 0;
  let doneActGroups = new Set();
  let coolLeft = 0;
  let hasLeaf = false;
  let heronSwallowed = false;
  let lidPebble = false;
  let lidPebbleT = 0;
  let looseProp = null;
  let carryReturn = null;
  let parrotEgg = false;
  let eggTimer = -1;
  let parrotDoneDay = null;
  let parrotCrack = null;
  let parrotColorEgg = null;
  let parrotNote = null;
  let eggAwayTimer = -1;
  const lastActByVisitor = {};
  const lastLeaveByVisitor = {};
  const fadingProps = [];
  const peeks = new Map();
  const puffDots = [];
  let puffNextId = 1;

  const todayKey = () => new Date().toDateString() + (Nest.fakeDay || '');
  const trinketById = (id) => Nest.trinkets?.items?.find((t) => t.id === id) || null;
  const vcfgOf = (id) => (id && D()?.visitors?.[id]) || null;

  function isBodyOf(id, name) {
    const cfg = vcfgOf(id);
    return !!cfg && Array.isArray(cfg.bodySprites) && cfg.bodySprites.includes(name);
  }

  function isFloatOf(id, name) {
    const cfg = vcfgOf(id);
    return !!cfg && Array.isArray(cfg.floatPrefixes) && cfg.floatPrefixes.some((p) => name.startsWith(p));
  }

  function leaveGoneOf(id, clipName) {
    const cfg = vcfgOf(id);
    if (!cfg || !cfg.leaveGoneFrame) return 9999;
    if (typeof cfg.leaveGoneFrame === 'number') return cfg.leaveGoneFrame;
    return cfg.leaveGoneFrame[clipName] ?? 9999;
  }

  function visitorInfoForClip(clipName) {
    if (clipName === 'egg_away_one' || clipName === 'egg_away_two') return { id: 'parrot', kind: 'eggAway' };
    const vs = D()?.visitors || {};
    for (const [id, cfg] of Object.entries(vs)) {
      if (cfg.arrive === clipName) return { id, kind: 'arrive' };
      if (Array.isArray(cfg.leave) ? cfg.leave.includes(clipName) : cfg.leave === clipName) return { id, kind: 'leave' };
      for (const grp of cfg.actGroups || []) {
        if (grp.includes(clipName)) return { id, kind: 'act' };
      }
    }
    return null;
  }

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

  // 上午 noonMin 在 1200..1439，life.untilBed 会返回 0，只在中午到凌晨三点段检查倒计时。
  function nearBedtime() {
    if (!Nest.life || !Nest.creatures) return false;
    const noonM = (Nest.minutes() - 720 + 1440) % 1440;
    const checkUntil = noonM < 900;
    for (const c of Nest.creatures) {
      if (Nest.life.sleepy(c) || Nest.life.bedtime(c)) return true;
      if (checkUntil && typeof Nest.life.untilBed === 'function' && Nest.life.untilBed(c) <= NEAR_BED_MIN) return true;
    }
    return false;
  }

  function isDaytime() {
    if (!Nest.room) return false;
    return ['morning', 'day', 'dusk'].includes(Nest.room.time) && !nearBedtime();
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
    if (!hasBoxes() || !vcfgOf(id)) return false;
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

  function findInFrame(fr, pred) {
    return (fr || []).find((o) => pred(o[0])) || null;
  }

  function creatureReadyForPrep(c) {
    if (!c) return false;
    if (c.state === 'held' || c.inBed()) return false;
    return ['idle', 'walk', 'hop'].includes(c.state) && !c.pair;
  }

  function fadeOutLooseProp() {
    if (!looseProp) return;
    if (carryReturn && carryReturn.fromLoose) {
      carryReturn = null;
      if (Nest.crow?.busy) Nest.crow.clearActive(false);
    }
    if (looseProp.state === 'floor') {
      fadingProps.push({ img: looseProp.img, x: looseProp.x, y: looseProp.y, w: looseProp.w, h: looseProp.h, t: 0, dur: FADE_DUR });
    }
    looseProp = null;
  }

  function clearNestEggs() {
    parrotEgg = false;
    parrotCrack = null;
    parrotColorEgg = null;
    eggAwayTimer = -1;
  }

  function hasLeftoverEggs() {
    return hasBoxes() && !active && phase === 'idle' && !!(parrotCrack || parrotColorEgg);
  }

  function eggAwayClipName() {
    if (parrotCrack && parrotColorEgg) return 'egg_away_two';
    if (parrotCrack) return 'egg_away_one';
    return null;
  }

  function eggAwayBlocked() {
    if (!Nest.crow || !Nest.fish) return true;
    for (const c of Nest.creatures) {
      if (c.inBed() || c.inNest() || c.state === 'held' || Nest.hand?.holding === c) return true;
      if (Nest.feed?.isEating?.(c)) return true;
    }
    if (Nest.eggs?.isPlaying?.() || Nest.updateLetter?.isActive?.()) return true;
    return false;
  }

  function startEggAway(forceNow = false) {
    const name = eggAwayClipName();
    if (!name || active || phase !== 'idle') return false;
    if (!forceNow && eggAwayBlocked()) return false;
    startPrep('eggAway', 'parrot', name);
    return true;
  }

  function gramoReadyFor(cfg) {
    const g = Nest.gramo;
    if (!g || !g.isAvailable?.()) return false;
    const gp = cfg?.gramoPos;
    if (!gp) return true;
    return Math.round(g.item.x) === gp.x && Math.round(g.item.y) === gp.y;
  }

  function pickLeaveClip(id) {
    const cfg = vcfgOf(id);
    if (!cfg) return null;
    const list = Array.isArray(cfg.leave) ? cfg.leave : [cfg.leave];
    const valid = list.filter((name) => {
      if (name === 'parrot_leave_song') return gramoReadyFor(cfg);
      return true;
    });
    if (!valid.length) return list[0];
    const last = lastLeaveByVisitor[id];
    const pool = valid.length > 1 && last ? valid.filter((n) => n !== last) : valid;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    lastLeaveByVisitor[id] = picked;
    return picked;
  }

  function startPrep(kind, visitorId, clipName, opts = null) {
    if (kind === 'arrive' && visitorId !== 'parrot') {
      parrotEgg = false;
      parrotCrack = null;
      parrotColorEgg = null;
      eggAwayTimer = -1;
    }
    if (kind === 'leave') {
      fadeOutLooseProp();
      if (clipName === 'parrot_leave_song') Nest.gramo?.setPlaying?.(false);
    }
    if (clipName === 'ghost_hide') Nest.gramo?.setPlaying?.(false);
    const cfg = vcfgOf(visitorId);
    const cf = clipFirstObj(clipName, isCrowName);
    const ff = clipFirstObj(clipName, isFishName);
    const vf = !cfg?.duo ? clipFirstObj(clipName, (n) => isBodyOf(visitorId, n)) : null;
    const gf = cfg?.duo ? clipFirstObj(clipName, (n) => n.startsWith('ghostgirl')) : null;
    const bf = cfg?.duo ? clipFirstObj(clipName, (n) => n.startsWith('ghostboy')) : null;
    const crowOnDesk = !!cf && cf[2] + cf[4] < 55;
    prep = {
      kind,
      visitorId,
      clipName,
      opts: opts || {},
      hadEgg: kind === 'arrive' && visitorId === 'parrot' && parrotEgg,
      crowTx: cf ? Math.round(cf[1] + cf[3] / 2) : Nest.crow.x,
      crowFace: cf ? (cf[5] ? -1 : 1) : 1,
      crowDesk: crowOnDesk,
      fishTx: ff ? Math.round(ff[1] + ff[3] / 2) : Nest.fish.x,
      fishFace: ff ? (ff[5] ? 1 : -1) : 1,
      visTx: vf ? vf[1] : null,
      girlTx: gf ? gf[1] : null,
      girlTy: gf ? gf[2] : null,
      boyTx: bf ? bf[1] : null,
      boyTy: bf ? bf[2] : null,
      crowSent: false,
      crowDone: false,
      fishSent: false,
      fishDone: false,
      visDone: !stay || (cfg?.duo ? (gf === null && bf === null) : vf === null),
      timeout: 18,
    };
    phase = 'prep';
  }

  function sendCreatureToPrep(c, tx, face, onDesk, onDone) {
    if (c.carrying) c.clearActive(false);
    if (carryReturn && c === Nest.crow) { carryReturn = null; c.clearActive(false); }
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
    const cfg = vcfgOf(visitorId);
    if (!cfg) { phase = active ? 'stay' : 'idle'; return; }
    if (kind === 'leave' && clipName === 'parrot_leave_song' && !opts?.forceGramo && !gramoReadyFor(cfg)) {
      const alt = pickLeaveClip(visitorId);
      if (alt && alt !== clipName) clipName = alt;
    }
    if (clipName === 'ghost_hide' && !opts?.forceGramo && !gramoReadyFor(cfg)) {
      phase = 'stay';
      return;
    }
    const cdata = D().clips[clipName];
    if (!cdata) { phase = active ? 'stay' : 'idle'; return; }
    const pauses = kind === 'arrive' && !opts?.skipPauses ? (cfg.pauses || []).slice() : [];
    const endFrame = kind === 'leave' && visitorId === 'heron' && !heronSwallowed && !opts?.forceSpit && cfg.leaveNoSpitEnd
      ? cfg.leaveNoSpitEnd
      : cdata.frames.length - 1;

    if (clipName === 'parrot_arrive') parrotEgg = false;
    if (clipName === 'parrot_leave_song' || clipName === 'ghost_hide') Nest.gramo?.setPlaying?.(false);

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
    const hasGramo = cdata.frames.some((fr) => fr.some((o) => o[0] === 'gramophone'));
    const hasNestFront = cdata.frames.some((fr) => fr.some((o) => o[0] === 'nest_front'));
    const hasParrotNote = cdata.frames.some((fr) => fr.some((o) => o[0] === 'parrot_note'));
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
      hasGramo,
      hasNestFront,
      hasParrotNote,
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

  function enterStay(visitorId, x, flip, extra = null) {
    const cfg = vcfgOf(visitorId);
    const [x0, x1] = cfg.stayRange;
    active = visitorId;
    phase = 'stay';
    Nest.notes?.markVisited?.(visitorId);
    if (cfg.duo) {
      const gx = Number.isFinite(extra?.gx) ? clamp(Math.round(extra.gx), 36, 98) : 76;
      const bx = Number.isFinite(extra?.bx) ? clamp(Math.round(extra.bx), 36, 98) : 88;
      stay = {
        id: visitorId,
        x: gx,
        y: cfg.girlY,
        flip: 0,
        t: 0,
        mode: cfg.stayMode || 'float',
        modeT: 0,
        nextChange: rnd(2.2, 4.5),
        girl: { x: gx, y: cfg.girlY, tx: null, hop: null },
        boy: { x: bx, y: cfg.boyY, tx: null, hop: null, hopDelay: 0, shrinkT: 0 },
        shutT: 0,
        swapped: false,
        nestNap: extra?.nestNap || null,
      };
      if (stay.nestNap) {
        stay.girl.x = cfg.nestNap.girl.x;
        stay.girl.y = cfg.nestNap.girl.y;
        stay.boy.x = cfg.nestNap.boy.x;
        stay.boy.y = cfg.nestNap.boy.y;
      }
      return;
    }
    const startX = Number.isFinite(x) ? clamp(Math.round(x), 30, 98) : Math.round((x0 + x1) / 2);
    stay = {
      id: visitorId,
      x: startX,
      y: cfg.stayY,
      flip: flip ? 1 : 0,
      t: 0,
      mode: cfg.stayMode || 'stand',
      modeT: 0,
      nextChange: startX < x0 || startX > x1 ? 0.3 : rnd(2.2, 4.8),
      hop: null,
      walk: null,
      puff: null,
      bow: null,
      pokeHop: null,
      heronPokes: 0,
      heronPokeReset: 0,
      crowWasDipping: false,
      mimicDelay: 0,
      mimicCool: 0,
    };
  }

  function releaseCreaturesAfterClip(lastFr, skipWho = null, walkBack = false) {
    const cf = findInFrame(lastFr, isCrowName);
    const ff = findInFrame(lastFr, isFishName);
    const ch = Nest.propsKit?.crowHelpers;
    if (skipWho) { skipWho.pose = null; skipWho.act = null; }
    if (Nest.crow && Nest.crow !== skipWho && Nest.crow.state !== 'held') {
      const onDesk = cf && cf[2] + cf[4] < 55;
      const rawX = cf ? Math.round(cf[1] + cf[3] / 2) : Nest.crow.x;
      Nest.crow.setState('idle');
      Nest.crow.pose = null;
      Nest.crow.act = null;
      Nest.crow.face = cf ? (cf[5] ? -1 : 1) : Nest.crow.face;
      Nest.crow.sq = Nest.crow.sqv = 0;
      if (onDesk && ch && ch.offDesk) {
        Nest.crow.x = clamp(rawX, Nest.crow.xMin, Nest.crow.xMax);
        Nest.crow.y = P().surf.desk.y;
        ch.offDesk(Nest.crow);
      } else if (rawX < Nest.crow.xMin) {
        Nest.crow.x = rawX;
        Nest.crow.y = Nest.crow.floor;
        Nest.crow.goTo(Nest.crow.xMin + 6, () => Nest.crow.idle(rnd(1.2, 2.6)));
      } else if (walkBack && rawX <= Nest.crow.xMin + 2 && !nearBedtime() && !Nest.life?.sleepy?.(Nest.crow)) {
        Nest.crow.x = rawX;
        Nest.crow.y = Nest.crow.floor;
        Nest.crow.goTo(Nest.crow.xMin + 8, () => Nest.crow.idle(rnd(1.2, 2.6)));
      } else {
        Nest.crow.x = clamp(rawX, Nest.crow.xMin, Nest.crow.xMax);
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

  function startCrowStow(info, fromLoose = false) {
    const c = Nest.crow;
    if (!c || c.state === 'held' || !Nest.hasPlace('nest') || nearBedtime()) {
      if (fromLoose) looseProp = null;
      return;
    }
    const token = { id: 'visitor_carry' };
    carryReturn = {
      img: info.img,
      leftImg: info.leftImg || info.img,
      fromLoose,
      token,
    };
    c.claim(token);
    c.carrying = token;
    const finish = () => {
      if (c.carrying === token) c.carrying = null;
      if (carryReturn && carryReturn.token === token) {
        if (carryReturn.fromLoose) looseProp = null;
        carryReturn = null;
      }
    };
    c.intoNest(() => {
      finish();
      c.face = c.nest.face;
      Nest.acts.seq(c, [
        { d: 0.14, img: 'crow_lean', dy: 1, kick: -1.2 },
        { d: 0.20, img: 'crow_lean_open', dy: 0, kick: 1.2 },
        { d: 0.22, img: 'crow' },
      ], { nest: true }, (w) => w.outOfNest());
    });
  }

  function fetchLooseProp() {
    if (!looseProp || looseProp.state !== 'floor' || phase !== 'stay') return;
    const c = Nest.crow;
    if (!c || !c.isFree() || !c.canCarry() || Nest.life?.sleepy?.(c) || nearBedtime()) {
      looseProp.timer = 2.0;
      return;
    }
    const lp = looseProp;
    lp.state = 'fetching';
    const cx = lp.x + lp.w / 2;
    const dir = cx >= c.x ? 1 : -1;
    const stand = clamp(Math.round(cx - dir * 10), c.xMin, c.xMax);
    const token = { id: 'visitor_loose' };
    lp.token = token;
    c.claim(token);
    c.goTo(stand, () => {
      if (looseProp !== lp || lp.state !== 'fetching' || phase !== 'stay') return c.idle();
      c.face = cx >= c.x ? 1 : -1;
      Nest.acts.seq(c, [
        { d: 0.08, img: 'crow_dip1' },
        { d: 0.08, img: 'crow_dip2' },
        {
          d: 0.14, img: 'crow_dip3',
          on: () => { if (looseProp === lp) lp.state = 'carried'; },
        },
        { d: 0.08, img: 'crow_dip2' },
        { d: 0.08, img: 'crow_dip1' },
      ], { floor: true }, () => {
        if (looseProp !== lp || lp.state !== 'carried') return c.idle();
        startCrowStow({ img: lp.img }, true);
      });
    });
  }

  function finishClip() {
    const c = clip;
    const cfg = vcfgOf(c.visitorId);
    const lastFr = c.frames[Math.min(c.endFrame, c.frames.length - 1)];
    clip = null;

    if (c.kind === 'arrive') {
      if (cfg.hasLeaf) hasLeaf = true;
      if (c.visitorId === 'parrot') {
        parrotDoneDay = todayKey();
        parrotCrack = { ...cfg.crackPos };
      }
      stayLeft = rnd(STAY_MIN, STAY_MAX);
      nextActLeft = rnd(ACT_MIN, ACT_MAX);
      doneActGroups = new Set();
      if (cfg.duo) {
        const gf = findInFrame(lastFr, (n) => n.startsWith('ghostgirl'));
        const bf = findInFrame(lastFr, (n) => n.startsWith('ghostboy'));
        enterStay(c.visitorId, 76, 0, { gx: gf ? gf[1] : 76, bx: bf ? bf[1] : 88 });
      } else {
        const vf = findInFrame(lastFr, (n) => isBodyOf(c.visitorId, n));
        enterStay(c.visitorId, vf ? vf[1] : 82, vf ? vf[5] : 1);
      }
      releaseCreaturesAfterClip(lastFr);
      return;
    }

    if (c.kind === 'act') {
      const gIdx = (cfg.actGroups || []).findIndex((g) => g.includes(c.name));
      if (gIdx >= 0) doneActGroups.add(gIdx);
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
      } else if (cfg.wearPrefix) {
        const wf = findInFrame(lastFr, (n) => n.startsWith(cfg.wearPrefix));
        if (wf) {
          looseProp = { img: wf[0], x: wf[1], y: wf[2], w: wf[3], h: wf[4], timer: rnd(4, 7), state: 'floor' };
        }
      }
      nextActLeft = rnd(ACT_MIN, ACT_MAX);
      if (cfg.duo && c.name === 'ghost_hide') {
        enterStay(c.visitorId, 76, 0, { nestNap: { phase: 'sleep', t: 0, dur: rnd(20, 40), wantLeave: false } });
      } else if (cfg.duo) {
        const gf = findInFrame(lastFr, (n) => n.startsWith('ghostgirl'));
        const bf = findInFrame(lastFr, (n) => n.startsWith('ghostboy'));
        enterStay(c.visitorId, 76, 0, { gx: gf ? gf[1] : 76, bx: bf ? bf[1] : 88 });
      } else {
        const vf = findInFrame(lastFr, (n) => isBodyOf(c.visitorId, n));
        enterStay(c.visitorId, vf ? vf[1] : (stay ? stay.x : 80), vf ? vf[5] : 0);
      }
      releaseCreaturesAfterClip(lastFr);
      return;
    }

    if (c.kind === 'eggAway') {
      parrotCrack = null;
      parrotColorEgg = null;
      eggAwayTimer = -1;
      phase = 'idle';
      releaseCreaturesAfterClip(lastFr, null, true);
      return;
    }

    if (c.kind === 'leave') {
      const didSpit = c.visitorId === 'heron' && (heronSwallowed || c.opts.forceSpit);
      if (cfg.hasLeaf) hasLeaf = false;
      if (c.visitorId === 'parrot') {
        if (c.name === 'parrot_leave_egg') {
          parrotCrack = { ...cfg.leaveCrackPos };
          parrotColorEgg = { ...cfg.colorEggPos };
        } else if (c.name === 'parrot_leave_note') {
          parrotCrack = { ...cfg.crackPos };
          parrotColorEgg = null;
          parrotNote = { day: todayKey(), shakeT: 0 };
        } else {
          parrotCrack = { ...cfg.crackPos };
          parrotColorEgg = null;
        }
        eggAwayTimer = EGG_AWAY_DELAY;
      }
      active = null;
      stay = null;
      phase = 'idle';
      doneActGroups = new Set();
      coolLeft = COOL_SEC;
      if (didSpit) {
        heronSwallowed = false;
        const peb = trinketById('gift_pebble');
        const sp = cfg.spitLidPos;
        if (peb) {
          Nest.trinkets.release(peb, 'lid', { x: sp.x + 2.5, y: sp.y + 4, vx: 0, vy: 0 });
          lidPebble = true;
          lidPebbleT = 2.4;
        }
      }
      releaseCreaturesAfterClip(lastFr);
      const stow = cfg.leaveStow?.[c.name];
      if (stow && !c.opts.rawTiming) startCrowStow(stow, false);
    }
  }

  function startRetreat(visitorId, itemObj, skipWho = null) {
    const cfg = vcfgOf(visitorId);
    const box = D().boxes[cfg.boxIdx];
    clip = null;
    active = null;
    stay = null;
    hasLeaf = false;
    phase = 'retreat';
    retreat = {
      visitorId,
      boxIdx: cfg.boxIdx,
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
      const wasEggAway = prep.kind === 'eggAway';
      const wasArrive = prep.kind === 'arrive';
      if (wasEggAway) {
        parrotCrack = null;
        parrotColorEgg = null;
        eggAwayTimer = -1;
      }
      if (prep.hadEgg) parrotEgg = true;
      const other = who === Nest.crow ? Nest.fish : Nest.crow;
      prep = null;
      phase = wasArrive || wasEggAway ? 'idle' : 'stay';
      if (other && other.state !== 'held') other.idle(rnd(1, 2));
      return;
    }
    if (phase !== 'play' && phase !== 'pause') return;
    const c = clip;
    const fr = c.frames[Math.min(c.frame, c.frames.length - 1)];
    const cfg = vcfgOf(c.visitorId);

    if (c.kind === 'eggAway') {
      parrotCrack = null;
      parrotColorEgg = null;
      eggAwayTimer = -1;
      clip = null;
      phase = 'idle';
      releaseCreaturesAfterClip(fr, who, true);
      return;
    }

    // 停顿浮起中或还没孵出变身时被打断，盒子客人退回盒里，窝蛋客人恢复原蛋，双人客人没全出来一起收走。
    if (c.kind === 'arrive' && c.frame < cfg.arriveDoneFrame) {
      if (cfg.source === 'nestEgg') {
        clip = null;
        active = null;
        stay = null;
        phase = 'idle';
        parrotEgg = true;
        releaseCreaturesAfterClip(fr, who);
        return;
      }
      const retreatMax = cfg.retreatUntilFrame ?? cfg.arriveDoneFrame;
      if (c.frame < retreatMax) {
        const itemObj = findInFrame(fr, (n) => isFloatOf(c.visitorId, n));
        if (itemObj) {
          startRetreat(c.visitorId, itemObj, who);
          return;
        }
      }
      clip = null;
      active = null;
      stay = null;
      hasLeaf = false;
      phase = 'idle';
      releaseCreaturesAfterClip(fr, who);
      return;
    }

    // 回家演过消失点被打断，直接算回家并妥善收尾残留物件。
    if (c.kind === 'leave' && c.frame >= leaveGoneOf(c.visitorId, c.name)) {
      const peb = trinketById('gift_pebble');
      if (c.visitorId === 'heron' && heronSwallowed && peb) {
        heronSwallowed = false;
        const pf = findInFrame(fr, (n) => n === 'gift_pebble');
        const sp = cfg.spitLidPos;
        Nest.trinkets.release(peb, 'fall', { x: pf ? pf[1] + 2 : sp.x + 2, y: pf ? pf[2] + 4 : sp.y + 4, vx: -12, vy: -18 });
      }
      if (cfg.hasLeaf) hasLeaf = false;
      if (c.visitorId === 'parrot') {
        if (c.name === 'parrot_leave_egg') {
          parrotCrack = { ...cfg.leaveCrackPos };
          parrotColorEgg = { ...cfg.colorEggPos };
        } else if (c.name === 'parrot_leave_note') {
          parrotCrack = { ...cfg.crackPos };
          parrotColorEgg = null;
          parrotNote = { day: todayKey(), shakeT: 0 };
        } else {
          parrotCrack = { ...cfg.crackPos };
          parrotColorEgg = null;
        }
        eggAwayTimer = EGG_AWAY_DELAY;
      }
      clip = null;
      active = null;
      stay = null;
      phase = 'idle';
      coolLeft = COOL_SEC;
      releaseCreaturesAfterClip(fr, who);
      return;
    }

    // 演到一半被打断：双人小幽灵成双收走或一起回 stay，单人留在原地自己待着，石子小花掉地上不丢。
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

    if (cfg.duo) {
      clip = null;
      active = null;
      stay = null;
      phase = 'idle';
      doneActGroups = new Set();
      releaseCreaturesAfterClip(fr, who);
      return;
    }

    if (c.kind === 'arrive') {
      if (cfg.hasLeaf) hasLeaf = true;
      if (c.visitorId === 'parrot') {
        parrotDoneDay = todayKey();
        parrotCrack = { ...cfg.crackPos };
      }
      stayLeft = rnd(STAY_MIN, STAY_MAX);
      nextActLeft = rnd(ACT_MIN, ACT_MAX);
      doneActGroups = new Set();
    } else if (c.kind === 'leave') {
      stayLeft = Math.max(stayLeft, 15);
    }
    const vf = findInFrame(fr, (n) => isBodyOf(c.visitorId, n));
    clip = null;
    const stayX = vf ? Math.max(35, vf[1]) : (stay ? stay.x : 82);
    enterStay(c.visitorId, stayX, vf ? vf[5] : 1);
    releaseCreaturesAfterClip(fr, who);
  }

  Nest.onDrop((who, isPickUp) => {
    if (who === Nest.crow && carryReturn) {
      if (carryReturn.fromLoose && looseProp) {
        looseProp.state = 'floor';
        looseProp.timer = 3.0;
      }
      carryReturn = null;
    }
    if (who === Nest.crow && looseProp && looseProp.state === 'fetching') {
      looseProp.state = 'floor';
      looseProp.timer = 3.0;
    }
    if (isPickUp && (phase === 'play' || phase === 'pause' || phase === 'prep')) {
      interruptByPickup(who);
    }
  });

  function actAvailable(name) {
    if (name === 'puffer_wait') {
      const peb = trinketById('gift_pebble');
      return !!peb && peb.state === 'nest';
    }
    if (name === 'heron_swallow') {
      const peb = trinketById('gift_pebble');
      const flw = trinketById('gift_flower');
      return !!peb && peb.state === 'nest' && !!flw && flw.state === 'nest';
    }
    if (name === 'ghost_hide') {
      const cfg = vcfgOf('ghost');
      return Nest.hasPlace('nest') && gramoReadyFor(cfg) && !(Nest.creatures || []).some((c) => c.inNest());
    }
    return true;
  }

  function pickNextAct() {
    if (!active) return null;
    const cfg = vcfgOf(active);
    const groups = cfg.actGroups || [];
    const availGroups = [];
    for (let i = 0; i < groups.length; i++) {
      if (doneActGroups.has(i)) continue;
      const items = groups[i].filter(actAvailable);
      if (items.length) availGroups.push(items);
    }
    if (!availGroups.length) return null;
    const grp = availGroups[Math.floor(Math.random() * availGroups.length)];
    const last = lastActByVisitor[active];
    const pool = grp.length > 1 && last ? grp.filter((n) => n !== last) : grp;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    lastActByVisitor[active] = picked;
    return picked;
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

  function startGhostEmerge(s, wantLeave = false) {
    if (!s.nestNap || s.nestNap.phase === 'emerge') {
      if (s.nestNap && wantLeave) s.nestNap.wantLeave = true;
      return;
    }
    const cfg = vcfgOf('ghost');
    s.nestNap = {
      phase: 'emerge',
      t: 0,
      dur: 1.6,
      wantLeave: !!wantLeave || !!s.nestNap.wantLeave,
      g0x: cfg.nestNap.girl.x,
      g0y: cfg.nestNap.girl.y,
      b0x: cfg.nestNap.boy.x,
      b0y: cfg.nestNap.boy.y,
      g1x: 76,
      g1y: cfg.girlY,
      b1x: 88,
      b1y: cfg.boyY,
    };
  }

  function ghostDrawPos(s) {
    const gFloat = s.nestNap ? 0 : Math.round(Math.sin(s.t * 2.2));
    const bFloat = s.nestNap ? 0 : Math.round(Math.sin(s.t * 2.2 + 1.4));
    const gHop = s.girl.hop ? -Math.round(Math.sin((s.girl.hop.t / s.girl.hop.dur) * Math.PI) * s.girl.hop.h) : 0;
    const bHop = s.boy.hop ? -Math.round(Math.sin((s.boy.hop.t / s.boy.hop.dur) * Math.PI) * s.boy.hop.h) : 0;
    const gImg = s.shutT > 0 ? 'ghostgirl_shut' : 'ghostgirl';
    const bImg = s.boy.shrinkT > 0 ? 'ghostboy_1' : (s.shutT > 0 ? 'ghostboy_shut' : 'ghostboy');
    const bxOff = s.boy.shrinkT > 0 ? 1 : 0;
    const byOff = s.boy.shrinkT > 0 ? 1 : 0;
    return {
      girl: { img: gImg, x: Math.round(s.girl.x), y: Math.round(s.girl.y) + gFloat + gHop, w: 9, h: 12 },
      boy: { img: bImg, x: Math.round(s.boy.x) + bxOff, y: Math.round(s.boy.y) + bFloat + bHop + byOff, w: s.boy.shrinkT > 0 ? 7 : 9, h: s.boy.shrinkT > 0 ? 8 : 10 },
    };
  }

  // 每位客人自己待着的行为和画法按 id 分发。
  const STAY_BEHAVIORS = {
    puffer: {
      update(s, dt, x0, x1) {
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
            s.nextChange = s.x < x0 || s.x > x1 ? 0.15 : rnd(2.2, 4.8);
            s.modeT = 0;
          }
          return;
        }
        if (s.x < x0 || s.x > x1) {
          const goal = clamp(s.x, x0, x1);
          const nx = s.x + Math.sign(goal - s.x) * Math.min(Math.abs(goal - s.x), 6);
          s.flip = nx < s.x ? 1 : 0;
          s.hop = { x0: s.x, x1: nx, t: 0, dur: 0.35 };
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
      },
      click(s) {
        if (!s.puff) {
          s.puff = { t: 0, deflating: false };
          s.hop = null;
          for (let k = 0; k < 8; k++) {
            const ang = (k / 8) * Math.PI * 2;
            puffDots.push({
              id: puffNextId++,
              x: s.x + 7 + Math.cos(ang) * 4,
              y: s.y + 5 + Math.sin(ang) * 4,
              vx: Math.cos(ang) * 16,
              vy: Math.sin(ang) * 16,
              life: 0.4,
              t: 0,
            });
          }
        }
      },
      draw(ctx, s) {
        let name = s.mode === 'doze' ? 'puffer_doze' : 'puffer_small';
        let dy = Math.sin(s.t * 2.4) > 0.65 ? -1 : 0;
        if (s.puff) {
          name = s.puff.deflating ? 'puffer_big_soft' : 'puffer_big';
          dy = s.puff.deflating ? -1 : -3;
        } else if (s.hop) {
          dy = -Math.round(Math.sin((s.hop.t / s.hop.dur) * Math.PI) * 3);
        }
        const im = Nest.img[name];
        if (im) drawScaled(ctx, name, Math.round(s.x), s.y + dy, im.width, im.height, s.flip);
      },
    },

    heron: {
      update(s, dt, x0, x1) {
        if (s.heronPokeReset > 0) {
          s.heronPokeReset -= dt;
          if (s.heronPokeReset <= 0) s.heronPokes = 0;
        }
        if (s.x < x0 || s.x > x1) {
          const goal = clamp(s.x, x0, x1);
          const dx = goal - s.x;
          s.mode = 'stand';
          s.flip = dx < 0 ? 1 : 0;
          s.x += Math.sign(dx) * Math.min(Math.abs(dx), 14 * dt);
          if (Math.abs(goal - s.x) < 0.5) { s.x = Math.round(goal); s.mode = 'sit_shut'; s.modeT = 0; }
          return;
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
            if (r < 0.25) { s.mode = 'stand'; s.nextChange = rnd(1.0, 1.8); }
            else if (r < 0.45) { s.mode = 'sit'; s.nextChange = rnd(1.2, 2.2); }
            else { s.nextChange = rnd(4, 8); }
          }
        }
      },
      click(s) {
        s.heronPokes++;
        s.heronPokeReset = 8;
        if (s.heronPokes === 5) {
          s.mode = 'sit';
          s.modeT = 0;
          s.nextChange = 2.6;
        } else if (s.heronPokes >= 6) {
          s.flip = 1 - s.flip;
          s.mode = 'sit_shut';
          s.modeT = 0;
          s.nextChange = 5;
          s.heronPokes = 0;
        }
      },
      draw(ctx, s) {
        const name = s.mode === 'stand' ? 'heron_stand' : s.mode === 'sit' ? 'heron_sit' : 'heron_sit_shut';
        const im = Nest.img[name];
        const y = name === 'heron_stand' ? 69 : 70;
        if (im) drawScaled(ctx, name, Math.round(s.x), y, im.width, im.height, s.flip);
      },
    },

    crab: {
      update(s, dt, x0, x1) {
        if (s.mode === 'shell_poke') {
          if (s.modeT >= 3.0) { s.mode = 'peek'; s.modeT = 0; s.nextChange = 0.55; }
          return;
        }
        if (s.mode === 'shell') {
          if (s.modeT >= s.nextChange) { s.mode = 'peek'; s.modeT = 0; s.nextChange = rnd(0.7, 1.2); }
          return;
        }
        if (s.mode === 'peek') {
          if (s.modeT >= s.nextChange) { s.mode = 'walk1'; s.modeT = 0; s.nextChange = rnd(2.2, 4.8); }
          return;
        }
        if (s.walk) {
          s.walk.t += dt;
          const dx = s.walk.tx - s.x;
          const step = 16 * dt;
          if (Math.abs(dx) <= step) {
            s.x = Math.round(s.walk.tx);
            s.walk = null;
            s.modeT = 0;
            s.nextChange = rnd(2.2, 4.8);
          } else {
            s.flip = dx < 0 ? 1 : 0;
            s.x += Math.sign(dx) * step;
          }
          return;
        }
        if (s.x < x0 || s.x > x1) {
          const tx = Math.round(rnd(x0, x1));
          s.flip = tx < s.x ? 1 : 0;
          s.walk = { tx, t: 0 };
          return;
        }
        if (s.modeT >= s.nextChange) {
          s.modeT = 0;
          if (Math.random() < 0.45) {
            s.mode = 'shell';
            s.nextChange = rnd(1.8, 3.2);
          } else {
            const step = (Math.random() < 0.5 ? -1 : 1) * rnd(3, 7);
            const nx = clamp(Math.round(s.x + step), x0, x1);
            if (Math.abs(nx - s.x) >= 2) {
              s.flip = nx < s.x ? 1 : 0;
              s.walk = { tx: nx, t: 0 };
            } else {
              s.nextChange = rnd(2, 4);
            }
          }
        }
      },
      click(s) {
        s.walk = null;
        s.mode = 'shell_poke';
        s.modeT = 0;
      },
      draw(ctx, s) {
        let name = 'crab_walk1';
        let y = s.y;
        if (s.mode === 'shell' || s.mode === 'shell_poke') {
          name = 'crab_shell';
          y = s.y + 1;
        } else if (s.mode === 'peek') {
          name = 'crab_peek';
        } else if (s.walk) {
          const step2 = Math.floor(s.walk.t / 0.14) % 2 === 1;
          name = step2 ? 'crab_walk2' : 'crab_walk1';
          if (step2) y = s.y - 1;
        }
        const im = Nest.img[name];
        if (im) drawScaled(ctx, name, Math.round(s.x), y, im.width, im.height, s.flip);
      },
    },

    parrot: {
      update(s, dt, x0, x1) {
        if (s.mimicCool > 0) s.mimicCool = Math.max(0, s.mimicCool - dt);
        const crowImg = Nest.crow?.imgName || '';
        const dipping = Nest.crow?.state === 'act' && CROW_MIMIC_IMGS.has(crowImg);
        if (dipping && !s.crowWasDipping && s.mimicCool <= 0 && !s.bow && !s.hop && s.x >= x0 && s.x <= x1) {
          s.mimicDelay = 0.45;
          s.mimicCool = 2.6;
        }
        s.crowWasDipping = dipping;

        if (s.pokeHop) {
          s.pokeHop.t += dt;
          if (s.pokeHop.t >= s.pokeHop.dur) s.pokeHop = null;
        }
        if (s.bow) {
          s.bow.t += dt;
          if (s.bow.t >= PARROT_BOW_SEQ[s.bow.idx][1]) {
            s.bow.t = 0;
            s.bow.idx++;
            if (s.bow.idx >= PARROT_BOW_SEQ.length) {
              s.bow = null;
              s.mode = 'stand';
              s.modeT = 0;
              s.nextChange = rnd(2.2, 4.5);
            }
          }
          return;
        }
        if (s.mimicDelay > 0) {
          s.mimicDelay -= dt;
          if (s.mimicDelay <= 0 && !s.hop) {
            s.mode = 'stand';
            s.bow = { idx: 0, t: 0 };
            return;
          }
        }
        if (s.hop) {
          s.hop.t += dt;
          const k = Math.min(1, s.hop.t / s.hop.dur);
          s.x = s.hop.x0 + (s.hop.x1 - s.hop.x0) * k;
          if (k >= 1) {
            s.x = Math.round(s.hop.x1);
            s.hop = null;
            s.modeT = 0;
            s.nextChange = s.x < x0 || s.x > x1 ? 0.12 : rnd(2.0, 4.5);
          }
          return;
        }
        if (s.x < x0 || s.x > x1) {
          const goal = clamp(s.x, x0, x1);
          const nx = s.x + Math.sign(goal - s.x) * Math.min(Math.abs(goal - s.x), 6);
          s.flip = nx < s.x ? 1 : 0;
          s.hop = { x0: s.x, x1: nx, t: 0, dur: 0.28 };
          return;
        }
        if (s.modeT >= s.nextChange) {
          s.modeT = 0;
          if (s.mode === 'tilt') {
            s.mode = 'stand';
            s.nextChange = rnd(2.0, 4.5);
            return;
          }
          const r = Math.random();
          if (r < 0.35) {
            s.mode = 'tilt';
            s.nextChange = rnd(1.0, 1.8);
          } else if (r < 0.65) {
            s.bow = { idx: 0, t: 0 };
          } else {
            const step = (Math.random() < 0.5 ? -1 : 1) * rnd(3, 6);
            const nx = clamp(Math.round(s.x + step), x0, x1);
            if (Math.abs(nx - s.x) >= 2) {
              s.flip = nx < s.x ? 1 : 0;
              s.hop = { x0: s.x, x1: nx, t: 0, dur: 0.28 };
            } else {
              s.flip = 1 - s.flip;
              s.nextChange = rnd(2, 4);
            }
          }
        }
      },
      click(s) {
        if (!s.pokeHop) s.pokeHop = { t: 0, dur: 0.32 };
        const pool = vcfgOf('parrot')?.noteFx || ['fx_note'];
        const img = pool[Math.floor(Math.random() * pool.length)];
        Nest.fx.add({
          x: Math.round(s.x) + (s.flip ? 2 : 11),
          y: s.y - 3,
          vx: (s.flip ? -1 : 1) * rnd(2, 5),
          vy: -7,
          sway: 0.12,
          life: 0.95,
          img,
        });
      },
      draw(ctx, s) {
        let name = s.mode === 'tilt' ? 'parrot_tilt' : 'parrot';
        if (s.bow) name = PARROT_BOW_SEQ[s.bow.idx][0];
        let dy = 0;
        if (s.pokeHop) dy = -Math.round(Math.sin((s.pokeHop.t / s.pokeHop.dur) * Math.PI) * 4);
        else if (s.hop) dy = -Math.round(Math.sin((s.hop.t / s.hop.dur) * Math.PI) * 3);
        const im = Nest.img[name];
        if (im) drawScaled(ctx, name, Math.round(s.x), s.y + dy, im.width, im.height, s.flip);
      },
    },

    ghost: {
      update(s, dt) {
        const cfg = vcfgOf('ghost');
        if (s.nestNap) {
          s.nestNap.t += dt;
          if (s.nestNap.phase === 'sleep') {
            if (s.nestNap.t >= s.nestNap.dur || s.nestNap.wantLeave || stayLeft <= 0 || nearBedtime()) {
              startGhostEmerge(s, s.nestNap.wantLeave || stayLeft <= 0 || nearBedtime());
            }
            return;
          }
          const k = Math.min(1, s.nestNap.t / s.nestNap.dur);
          const ease = k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2;
          const arc = -Math.sin(k * Math.PI) * 6;
          s.girl.x = s.nestNap.g0x + (s.nestNap.g1x - s.nestNap.g0x) * ease;
          s.girl.y = s.nestNap.g0y + (s.nestNap.g1y - s.nestNap.g0y) * ease + arc;
          s.boy.x = s.nestNap.b0x + (s.nestNap.b1x - s.nestNap.b0x) * ease;
          s.boy.y = s.nestNap.b0y + (s.nestNap.b1y - s.nestNap.b0y) * ease + arc;
          s.x = s.girl.x;
          if (k >= 1) {
            s.girl.x = s.nestNap.g1x;
            s.girl.y = cfg.girlY;
            s.boy.x = s.nestNap.b1x;
            s.boy.y = cfg.boyY;
            s.x = s.girl.x;
            s.nestNap = null;
            s.modeT = 0;
            s.nextChange = rnd(2.2, 4.5);
          }
          return;
        }

        if (s.shutT > 0) s.shutT = Math.max(0, s.shutT - dt);
        if (s.boy.shrinkT > 0) s.boy.shrinkT = Math.max(0, s.boy.shrinkT - dt);
        if (s.girl.hop) {
          s.girl.hop.t += dt;
          if (s.girl.hop.t >= s.girl.hop.dur) s.girl.hop = null;
        }
        if (s.boy.hopDelay > 0) {
          s.boy.hopDelay -= dt;
          if (s.boy.hopDelay <= 0) s.boy.hop = { t: 0, dur: 0.36, h: 6 };
        }
        if (s.boy.hop) {
          s.boy.hop.t += dt;
          if (s.boy.hop.t >= s.boy.hop.dur) s.boy.hop = null;
        }

        const stepTo = (who) => {
          if (who.tx === null) return false;
          const dx = who.tx - who.x;
          const step = 14 * dt;
          if (Math.abs(dx) <= step) { who.x = Math.round(who.tx); who.tx = null; return false; }
          who.x += Math.sign(dx) * step;
          return true;
        };
        const gMov = stepTo(s.girl);
        const bMov = stepTo(s.boy);
        s.x = s.girl.x;
        if (gMov || bMov) return;

        const gRange = s.swapped ? cfg.boyRange : cfg.girlRange;
        const bRange = s.swapped ? cfg.girlRange : cfg.boyRange;
        if (s.girl.x < gRange[0] || s.girl.x > gRange[1] || s.boy.x < bRange[0] || s.boy.x > bRange[1] || Math.abs(s.girl.x - s.boy.x) > cfg.maxGap) {
          const gx = clamp(Math.round(s.girl.x), gRange[0], gRange[1]);
          let bx = clamp(Math.round(s.boy.x), bRange[0], bRange[1]);
          if (Math.abs(gx - bx) > cfg.maxGap) {
            bx = clamp(gx + (s.swapped ? -11 : 11), bRange[0], bRange[1]);
          }
          s.girl.tx = gx;
          s.boy.tx = bx;
          return;
        }

        if (s.modeT >= s.nextChange) {
          s.modeT = 0;
          if (s.swapped) {
            s.swapped = false;
            const gx = Math.round(rnd(cfg.girlRange[0], cfg.girlRange[1]));
            const bx = clamp(gx + Math.round(rnd(10, cfg.maxGap)), cfg.boyRange[0], cfg.boyRange[1]);
            s.girl.tx = gx;
            s.boy.tx = bx;
            s.nextChange = rnd(3.2, 6.0);
            return;
          }
          const r = Math.random();
          if (r < 0.35) {
            s.shutT = rnd(1.8, 3.0);
            s.nextChange = rnd(3.5, 6.0);
          } else if (r < 0.65) {
            s.swapped = true;
            const bx = Math.round(rnd(cfg.girlRange[0], cfg.girlRange[1]));
            const gx = clamp(bx + Math.round(rnd(10, cfg.maxGap)), cfg.boyRange[0], cfg.boyRange[1]);
            s.girl.tx = gx;
            s.boy.tx = bx;
            s.nextChange = rnd(3.5, 6.0);
          } else {
            const gx = Math.round(rnd(cfg.girlRange[0], cfg.girlRange[1]));
            const bx = clamp(gx + Math.round(rnd(10, cfg.maxGap)), cfg.boyRange[0], cfg.boyRange[1]);
            s.girl.tx = gx;
            s.boy.tx = bx;
            s.nextChange = rnd(2.8, 5.2);
          }
        }
      },
      click(s, sub) {
        if (sub === 'nest') {
          startGhostEmerge(s, false);
          return;
        }
        if (sub === 'girl') {
          s.shutT = 0;
          s.girl.hop = { t: 0, dur: 0.36, h: 6 };
          s.boy.hopDelay = 0.08;
        } else if (sub === 'boy') {
          s.shutT = 0;
          s.boy.shrinkT = 2.0;
        }
      },
      draw(ctx, s) {
        if (s.nestNap?.phase === 'sleep') return;
        const pos = ghostDrawPos(s);
        const gi = Nest.img[pos.girl.img];
        const bi = Nest.img[pos.boy.img];
        if (bi) drawScaled(ctx, pos.boy.img, pos.boy.x, pos.boy.y, bi.width, bi.height, 0);
        if (gi) drawScaled(ctx, pos.girl.img, pos.girl.x, pos.girl.y, gi.width, gi.height, 0);
      },
    },
  };

  function updateStay(dt) {
    if (!stay) return;
    const cfg = vcfgOf(stay.id);
    const [x0, x1] = cfg.stayRange;
    stay.t += dt;
    stay.modeT += dt;
    STAY_BEHAVIORS[stay.id]?.update(stay, dt, x0, x1);
  }

  function updateParrotEggAndNote(dt, simDt) {
    if (parrotNote) {
      if (parrotNote.day !== todayKey()) {
        parrotNote = null;
      } else if (parrotNote.shakeT > 0) {
        parrotNote.shakeT = Math.max(0, parrotNote.shakeT - dt);
      }
    }

    const sleepingOrNear = nearBedtime() || (Nest.creatures || []).some((c) => c.inBed() || Nest.life?.sleepy?.(c));
    if (sleepingOrNear && phase !== 'play' && phase !== 'pause' && phase !== 'prep') {
      if (parrotEgg) parrotEgg = false;
      if (!active && (parrotCrack || parrotColorEgg)) {
        if (!startEggAway()) {
          parrotCrack = null;
          parrotColorEgg = null;
          eggAwayTimer = -1;
        }
      }
    } else if (!sleepingOrNear && !active && phase === 'idle' && (parrotCrack || parrotColorEgg)) {
      if (eggAwayTimer > 0) eggAwayTimer = Math.max(0, eggAwayTimer - simDt);
      if (eggAwayTimer === 0 && !creaturesBlocked() && !eggAwayBlocked() && !nearBedtime()) {
        startEggAway();
      }
    }

    if (active || phase !== 'idle' || parrotEgg || parrotCrack || parrotColorEgg) return;
    if (coolLeft > 0 || parrotDoneDay === todayKey()) return;
    if (!isDaytime() || creaturesBlocked()) return;
    if (Nest.eggs?.isPlaying?.() || Nest.updateLetter?.isActive?.()) return;
    if ((Nest.creatures || []).some((c) => c.inNest())) return;

    if (eggTimer < 0) eggTimer = rnd(EGG_MIN, EGG_MAX);
    eggTimer -= simDt;
    if (eggTimer <= 0) {
      eggTimer = rnd(EGG_MIN, EGG_MAX);
      parrotEgg = true;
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
    for (let i = fadingProps.length - 1; i >= 0; i--) {
      fadingProps[i].t += dt;
      if (fadingProps[i].t >= fadingProps[i].dur) fadingProps.splice(i, 1);
    }
    if (coolLeft > 0) coolLeft = Math.max(0, coolLeft - simDt);

    if (carryReturn && Nest.crow?.carrying !== carryReturn.token) {
      if (carryReturn.fromLoose && looseProp) {
        looseProp.state = 'floor';
        looseProp.timer = 3.0;
      }
      carryReturn = null;
    }
    if (looseProp && looseProp.state === 'fetching' && !Nest.crow?.busyWith?.(looseProp.token)) {
      looseProp.state = 'floor';
      looseProp.timer = 2.0;
    }

    updateParrotEggAndNote(dt, simDt);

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
      const prepBlocked = prep.kind === 'eggAway' ? eggAwayBlocked() : creaturesBlocked();
      if (prep.timeout <= 0 || prepBlocked) {
        const wasEggAway = prep.kind === 'eggAway';
        const wasArrive = prep.kind === 'arrive';
        if (wasEggAway) {
          parrotCrack = null;
          parrotColorEgg = null;
          eggAwayTimer = -1;
        }
        if (prep.hadEgg) parrotEgg = true;
        prep = null;
        phase = wasArrive || wasEggAway ? 'idle' : 'stay';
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
      if (!prep.visDone && stay) {
        stay.t += dt;
        const cfg = vcfgOf(stay.id);
        if (cfg?.duo) {
          const movePair = (who, tx, ty) => {
            if (tx === null) return true;
            const dx = tx - who.x;
            const dy = (ty ?? who.y) - who.y;
            const dist = Math.hypot(dx, dy);
            const step = 24 * dt;
            if (dist <= Math.max(1.2, step)) {
              who.x = tx;
              if (ty !== null) who.y = ty;
              return true;
            }
            who.x += (dx / dist) * step;
            who.y += (dy / dist) * step;
            return false;
          };
          const gd = movePair(stay.girl, prep.girlTx, prep.girlTy);
          const bd = movePair(stay.boy, prep.boyTx, prep.boyTy);
          stay.x = stay.girl.x;
          if (gd && bd) prep.visDone = true;
        } else if (prep.visTx !== null) {
          const dx = prep.visTx - stay.x;
          if (Math.abs(dx) <= 1.2) {
            stay.x = prep.visTx;
            stay.walk = null;
            stay.hop = null;
            prep.visDone = true;
          } else {
            stay.flip = dx < 0 ? 1 : 0;
            stay.x += Math.sign(dx) * Math.min(Math.abs(dx), 18 * dt);
            if (stay.id === 'crab') {
              if (!stay.walk) stay.walk = { tx: prep.visTx, t: 0 };
              stay.walk.t += dt;
            }
          }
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
        const itemObj = findInFrame(fr, (n) => isFloatOf(clip.visitorId, n));
        if (itemObj) startRetreat(clip.visitorId, itemObj);
        else { clip = null; active = null; stay = null; phase = 'idle'; releaseCreaturesAfterClip(fr); }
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
      if (looseProp && looseProp.state === 'floor') {
        looseProp.timer -= dt;
        if (looseProp.timer <= 0) fetchLooseProp();
      }
      stayLeft -= simDt;
      nextActLeft -= simDt;
      if (stay.nestNap) return;
      if (stayLeft <= 0 || nearBedtime()) {
        if (!creaturesBlocked()) {
          const leaveName = pickLeaveClip(active);
          if (leaveName) startPrep('leave', active, leaveName);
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
    const obj = findInFrame(fr, (n) => isFloatOf(clip.visitorId, n));
    if (!obj) return null;
    const bob = Math.round(Math.sin(clip.pauseT * 3.2));
    return { x0: obj[1] - 3, x1: obj[1] + obj[3] + 3, y0: obj[2] + bob - 3, y1: obj[2] + bob + obj[4] + 3 };
  }

  function parrotNoteHitBox() {
    if (!hasBoxes() || !parrotNote || parrotNote.day !== todayKey()) return null;
    if ((phase === 'play' || phase === 'pause') && clip?.hasParrotNote) return null;
    const np = vcfgOf('parrot')?.notePos;
    if (!np) return null;
    return { x0: np.x - 1, x1: np.x + np.w + 1, y0: np.y - 1, y1: np.y + np.h + 1 };
  }

  function eggHitBox() {
    if (!hasBoxes() || !parrotEgg || active || phase !== 'idle') return null;
    return vcfgOf('parrot')?.eggHit || null;
  }

  function hitBox(b, x, y) {
    return !!b && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
  }

  function stayHitTarget(x, y) {
    if (phase !== 'stay' || !stay) return null;
    const cfg = vcfgOf(stay.id);
    if (cfg?.duo) {
      if (stay.nestNap?.phase === 'sleep') {
        return x >= 15 && x <= 32 && y >= 65 && y <= 80 ? 'nest' : null;
      }
      if (stay.nestNap) return null;
      const pos = ghostDrawPos(stay);
      const gb = { x0: pos.girl.x - 1, x1: pos.girl.x + pos.girl.w + 1, y0: pos.girl.y - 1, y1: pos.girl.y + pos.girl.h + 1 };
      const bb = { x0: pos.boy.x - 1, x1: pos.boy.x + pos.boy.w + 1, y0: pos.boy.y - 1, y1: pos.boy.y + pos.boy.h + 1 };
      const hg = hitBox(gb, x, y);
      const hb = hitBox(bb, x, y);
      if (hg && hb) {
        const dg = Math.hypot(x - (pos.girl.x + pos.girl.w / 2), y - (pos.girl.y + pos.girl.h / 2));
        const db = Math.hypot(x - (pos.boy.x + pos.boy.w / 2), y - (pos.boy.y + pos.boy.h / 2));
        return dg <= db ? 'girl' : 'boy';
      }
      if (hg) return 'girl';
      if (hb) return 'boy';
      return null;
    }
    const sz = cfg?.staySize || { w: 16, h: 13 };
    const b = { x0: stay.x - 1, x1: stay.x + sz.w + 1, y0: stay.y - 2, y1: stay.y + sz.h + 1 };
    return hitBox(b, x, y) ? 'main' : null;
  }

  // 浮着的东西和鹦鹉便签优先于普通便签响应点击。
  function clickFront(x, y) {
    if (!hasBoxes()) return false;
    if (hitBox(floatHitBox(), x, y)) {
      clip.nextPauseIdx++;
      clip.frame++;
      clip.t = clip.frame / clip.fps;
      clip.pauseT = 0;
      phase = 'play';
      return true;
    }
    if (hitBox(parrotNoteHitBox(), x, y)) {
      parrotNote.shakeT = 0.42;
      return true;
    }
    return false;
  }

  function click(x, y) {
    if (!hasBoxes()) return false;
    if (clickFront(x, y)) return true;

    if (hitBox(eggHitBox(), x, y)) {
      if (!creaturesBlocked() && !nearBedtime()) {
        const cfg = vcfgOf('parrot');
        startPrep('arrive', 'parrot', cfg.arrive);
      }
      return true;
    }

    const stHit = stayHitTarget(x, y);
    if (stHit) {
      STAY_BEHAVIORS[stay.id]?.click(stay, stHit);
      return true;
    }

    const idx = boxAt(x, y);
    if (idx < 0) return false;
    const box = D().boxes[idx];
    if (box.id && canInvite(box.id)) {
      startPrep('arrive', box.id, vcfgOf(box.id).arrive);
      return true;
    }
    startPeek(idx);
    return true;
  }

  function isHotspot(x, y) {
    if (!hasBoxes()) return false;
    if (hitBox(floatHitBox(), x, y)) return true;
    if (hitBox(parrotNoteHitBox(), x, y)) return true;
    if (hitBox(eggHitBox(), x, y)) return true;
    if (stayHitTarget(x, y)) return true;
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

  function drawEntry(ctx, o, clipName, frameIdx, pauseBob = 0, bg = null) {
    const [name, x, rawY, w, h, flip] = o;
    const y = rawY + pauseBob;
    if (name === 'heart') {
      Nest.fx.miniHeart(ctx, Math.round(x), Math.round(y));
      return;
    }
    if (name === 'nest_front') {
      if (bg) ctx.drawImage(bg, x, y, w, h, x, y, w, h);
      return;
    }
    if (name === 'gramophone') {
      const im = Nest.gramo?.frame?.(0, false) || Nest.img.gramophone;
      if (im) Nest.light.drawImage(ctx, 'gramo_0_0', im, x, y);
      return;
    }
    if (name === 'parrot_note') {
      const im = Nest.img.parrot_note;
      if (im) Nest.light.drawImage(ctx, 'parrot_note', im, x, y, 1, 0.65);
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
      if (frameIdx >= r.from && frameIdx <= r.to) {
        if (r.name ? objName === r.name : objName.startsWith(r.prefix)) return r.clipY;
      }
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

  function drawBack(ctx, bg = null) {
    if (!hasBoxes()) return;

    // 鹦鹉留在第一张便签上的便签，当天盖住原便签。
    if (parrotNote && parrotNote.day === todayKey() && !((phase === 'play' || phase === 'pause') && clip?.hasParrotNote)) {
      const np = vcfgOf('parrot')?.notePos;
      const im = Nest.img.parrot_note;
      if (np && im) {
        let dx = 0;
        if (parrotNote.shakeT > 0) {
          const idx = clamp(Math.floor((0.42 - parrotNote.shakeT) / 0.06), 0, NOTE_SHAKE_DX.length - 1);
          dx = NOTE_SHAKE_DX[idx];
        }
        Nest.light.drawImage(ctx, 'parrot_note', im, np.x + dx, np.y, 1, 0.65);
      }
    }

    // 窝里的鹦鹉蛋，蛋壳，彩蛋，以及小幽灵窝里睡着的状态。
    const clipOwnsNest = (phase === 'play' || phase === 'pause') && clip?.hasNestFront;
    if (!clipOwnsNest) {
      let drewNestObj = false;
      if (parrotEgg || parrotCrack || parrotColorEgg) {
        const pcfg = vcfgOf('parrot');
        if (parrotEgg && Nest.img.parrot_egg) { ctx.drawImage(Nest.img.parrot_egg, pcfg.eggPos.x, pcfg.eggPos.y); drewNestObj = true; }
        if (parrotCrack && Nest.img.parrot_egg_crack) { ctx.drawImage(Nest.img.parrot_egg_crack, parrotCrack.x, parrotCrack.y); drewNestObj = true; }
        if (parrotColorEgg && Nest.img.parrot_color_egg) { ctx.drawImage(Nest.img.parrot_color_egg, parrotColorEgg.x, parrotColorEgg.y); drewNestObj = true; }
      }
      if (phase === 'stay' && stay?.id === 'ghost' && stay.nestNap?.phase === 'sleep') {
        const np = vcfgOf('ghost')?.nestNap;
        if (np) {
          if (Nest.img.ghostboy_shut) ctx.drawImage(Nest.img.ghostboy_shut, np.boy.x, np.boy.y);
          if (Nest.img.ghostgirl_shut) ctx.drawImage(Nest.img.ghostgirl_shut, np.girl.x, np.girl.y);
          drewNestObj = true;
        }
      }
      if (drewNestObj && bg) {
        const nf = vcfgOf('parrot')?.nestFront || { x: 15, y: 78, w: 17, h: 4 };
        ctx.drawImage(bg, nf.x, nf.y, nf.w, nf.h, nf.x, nf.y, nf.w, nf.h);
      }
    }

    // 在家且盖着时露小装饰的盒子（如河豚藤篮边的绿叶）。
    for (const [id, cfg] of Object.entries(D().visitors)) {
      if (!cfg.homeLeaf || cfg.boxIdx === null || cfg.boxIdx === undefined) continue;
      const b = D().boxes[cfg.boxIdx];
      const lidOpen = peeks.has(cfg.boxIdx) ||
        (retreat && retreat.boxIdx === cfg.boxIdx) ||
        ((phase === 'play' || phase === 'pause') && clip && clip.frames[clip.frame].some((o) => o[0].startsWith(b.lidPrefix)));
      if (active !== id && !lidOpen && !(retreat && retreat.visitorId === id)) {
        const im = Nest.img[cfg.homeLeaf.img];
        if (im) ctx.drawImage(im, cfg.homeLeaf.x, cfg.homeLeaf.y);
      }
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
          drawEntry(ctx, o, clip.name, clip.frame, 0, bg);
          continue;
        }
        const cy = boxClipY(clip.name, clip.frame, o[0]);
        if (cy !== null) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, 120, cy);
          ctx.clip();
          drawEntry(ctx, o, clip.name, clip.frame, 0, bg);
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
    if ((phase === 'play' || phase === 'pause') && clip) {
      const fr = clip.frames[clip.frame];
      const cfg = vcfgOf(clip.visitorId);
      for (const o of fr) {
        const [name, x, y, w, h] = o;
        const cx = x + w / 2;
        const bot = y + h;
        if (isCrowName(name)) {
          if (bot < 58) continue;
          Nest.drawShadow(ctx, cx, Math.max(79, bot), { lift: Math.max(0, 79 - bot) });
        } else if (isFishName(name)) {
          if (bot < 58) continue;
          Nest.drawShadow(ctx, cx, Math.max(Nest.fish.floor, bot), { lift: Math.max(0, 80 - bot) });
        } else if (isBodyOf(clip.visitorId, name)) {
          if (boxClipY(clip.name, clip.frame, name) !== null || cx < 34) continue;
          if (cfg?.duo) {
            if (bot < 62 || (clip.name === 'ghost_hide' && x >= 94 && bot <= 73)) continue;
            Nest.drawShadow(ctx, cx, 81, { lift: Math.max(3, 81 - bot) });
          } else {
            if (bot < 65) continue;
            const gbot = clip.visitorId === 'puffer' ? 81 : 82;
            Nest.drawShadow(ctx, cx, 81, { lift: Math.max(0, gbot - bot) });
          }
        }
      }
      return;
    }
    if ((phase === 'stay' || phase === 'prep') && stay) {
      const cfg = vcfgOf(stay.id);
      if (cfg?.duo) {
        if (stay.nestNap?.phase === 'sleep') return;
        const pos = ghostDrawPos(stay);
        for (const who of [pos.girl, pos.boy]) {
          const cx = who.x + who.w / 2;
          if (cx < 34) continue;
          Nest.drawShadow(ctx, cx, 81, { lift: Math.max(3, 81 - (who.y + who.h)) });
        }
        return;
      }
      let lift = 0;
      if (stay.id === 'puffer') {
        if (stay.puff) lift = stay.puff.deflating ? 1 : 3;
        else if (stay.hop) lift = Math.round(Math.sin((stay.hop.t / stay.hop.dur) * Math.PI) * 3);
        else lift = Math.sin(stay.t * 2.4) > 0.65 ? 1 : 0;
      } else if (stay.id === 'parrot') {
        if (stay.pokeHop) lift = Math.round(Math.sin((stay.pokeHop.t / stay.pokeHop.dur) * Math.PI) * 4);
        else if (stay.hop) lift = Math.round(Math.sin((stay.hop.t / stay.hop.dur) * Math.PI) * 3);
      } else if (stay.id === 'crab' && stay.walk && Math.floor(stay.walk.t / 0.14) % 2 === 1) {
        lift = 1;
      }
      const sz = cfg?.staySize || { w: 14 };
      Nest.drawShadow(ctx, stay.x + sz.w / 2, 81, { lift });
    }
  }

  function drawStay(ctx) {
    if (!stay) return;
    STAY_BEHAVIORS[stay.id]?.draw(ctx, stay);
  }

  function findEmoOwner(fr, x, y, w, h) {
    const ecx = x + w / 2;
    let best = null;
    let bestScore = Infinity;
    for (const c of fr) {
      if (!isCrowName(c[0]) && !isFishName(c[0]) && !isBodyOf(clip?.visitorId, c[0])) continue;
      const dx = Math.abs((c[1] + c[3] / 2) - ecx);
      const gap = c[2] - (y + h);
      if (dx > 14 || c[2] < y - 2 || gap > 16) continue;
      const score = dx + Math.max(0, gap) * 0.5;
      if (score < bestScore) { bestScore = score; best = c; }
    }
    return best;
  }

  function emoHatLift(o, fr) {
    const [name, x, y, w, h] = o;
    if (name !== 'heart' && !name.startsWith('fx_')) return 0;
    const owner = findEmoOwner(fr, x, y, w, h);
    if (!owner) return 0;
    const who = isCrowName(owner[0]) ? Nest.crow : isFishName(owner[0]) ? Nest.fish : null;
    if (!who) return 0;
    const lift = Nest.hats?.topLift?.(who, owner[0]) || 0;
    if (!lift) return 0;
    const hatTop = owner[2] - lift;
    if (name === 'heart') {
      let fi = clip.frame;
      let startY = y;
      let startOwner = owner;
      while (fi > 0) {
        const prevFr = clip.frames[fi - 1];
        const ph = prevFr.find((p) => p[0] === 'heart' && Math.abs(p[1] - x) <= 6);
        if (!ph) break;
        startY = ph[2];
        const po = findEmoOwner(prevFr, ph[1], ph[2], ph[3], ph[4]);
        if (po) startOwner = po;
        fi--;
      }
      const startGap = startOwner[2] - (startY + h);
      return startGap <= 4 ? lift : Math.max(0, (y + h) - (hatTop - 2));
    }
    const bareGap = owner[2] - (y + h);
    return bareGap <= 3 ? lift : Math.max(0, (y + h) - (hatTop - 2));
  }

  function drawClip(ctx, bg = null) {
    if (!clip) return;
    const fr = clip.frames[clip.frame];
    const bob = phase === 'pause' ? Math.round(Math.sin(clip.pauseT * 3.2)) : 0;
    const hasLeafInFrame = fr.some((o) => isLeafName(o[0]));

    for (const raw of fr) {
      if (isLidName(raw[0])) continue;
      if (boxClipY(clip.name, clip.frame, raw[0]) !== null) continue;
      let o = raw;
      if (isLeafName(o[0])) o = remapLeafEntry(o, clip.name, clip.frame, fr);
      const isFloatObj = phase === 'pause' && isFloatOf(clip.visitorId, o[0]);
      if (clip.kind === 'eggAway' && (o[0] === 'parrot_egg_crack' || o[0] === 'parrot_color_egg')) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, 120, 82);
        ctx.clip();
        drawEntry(ctx, o, clip.name, clip.frame, 0, bg);
        ctx.restore();
        continue;
      }
      const hatDy = emoHatLift(o, fr);
      drawEntry(ctx, o, clip.name, clip.frame, (isFloatObj ? bob : 0) - hatDy, bg);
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

  function hidesGramo() {
    return hasBoxes() && (phase === 'play' || phase === 'pause') && !!clip?.hasGramo;
  }

  function locksGramo() {
    return hasBoxes() && (phase === 'play' || phase === 'pause') && (!!clip?.hasGramo || clip?.name === 'ghost_hide');
  }

  function nestOccupied() {
    return hasBoxes() && phase === 'stay' && stay?.id === 'ghost' && stay.nestNap?.phase === 'sleep';
  }

  function gramoCapY() {
    if (hidesGramo()) return 999;
    const g = Nest.gramo;
    if (g && g.isVisualPlaced?.() && g.item.state === 'rest') return g.item.bottom() - 0.5;
    return 999;
  }

  function collectLayers(layers, ctx, bg = null) {
    if (!hasBoxes()) return;
    const cap = gramoCapY();
    if ((phase === 'play' || phase === 'pause') && clip) {
      layers.push({ y: Math.min(79.5, cap), draw: () => drawClip(ctx, bg) });
      return;
    }
    if ((phase === 'stay' || phase === 'prep') && stay) {
      layers.push({ y: Math.min(80.5, cap), draw: () => drawStay(ctx) });
    }
    if (looseProp && (looseProp.state === 'floor' || looseProp.state === 'fetching')) {
      const lp = looseProp;
      layers.push({ y: lp.y + lp.h - 0.2, draw: () => drawScaled(ctx, lp.img, lp.x, lp.y, lp.w, lp.h, 0) });
    }
    for (const fp of fadingProps) {
      const alpha = Math.max(0, 1 - fp.t / fp.dur);
      layers.push({
        y: fp.y + fp.h - 0.2,
        draw: () => {
          ctx.save();
          ctx.globalAlpha = alpha;
          drawScaled(ctx, fp.img, fp.x, fp.y, fp.w, fp.h, 0);
          ctx.restore();
        },
      });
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

  function drawCarryOn(ctx, who) {
    if (!hasBoxes() || !carryReturn || who !== Nest.crow || who.state === 'held') return;
    if (phase === 'play' || phase === 'pause') return;
    const name = who.face < 0 ? carryReturn.leftImg : carryReturn.img;
    const im = Nest.img[name];
    if (!im) return;
    const b = who.beakPos(8);
    ctx.drawImage(im, Math.round(b.x - im.width / 2), Math.round(b.y - im.height / 2));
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
    looseProp = null;
    if (carryReturn && Nest.crow?.carrying === carryReturn.token) Nest.crow.carrying = null;
    carryReturn = null;
    clearNestEggs();
    doneActGroups = new Set();
    fadingProps.length = 0;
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

  function stayZones() {
    if (!hasBoxes() || phase !== 'stay' || !stay) return [];
    const cfg = vcfgOf(stay.id);
    if (cfg?.duo) {
      if (stay.nestNap?.phase === 'sleep') return [];
      const gc = stay.girl.x + 4.5;
      const bc = stay.boy.x + 4.5;
      return [[gc - 14, gc + 14], [bc - 14, bc + 14]];
    }
    const w = cfg?.staySize?.w || 16;
    const cx = stay.x + w / 2;
    return [[cx - 16, cx + 16]];
  }

  function stayZone() {
    const zs = stayZones();
    if (!zs.length) return null;
    let lo = zs[0][0], hi = zs[0][1];
    for (let i = 1; i < zs.length; i++) {
      if (zs[i][0] < lo) lo = zs[i][0];
      if (zs[i][1] > hi) hi = zs[i][1];
    }
    return [lo, hi];
  }

  function isBlockedX(x) {
    const zs = stayZones();
    for (const [a, b] of zs) {
      if (x >= a && x <= b) return true;
    }
    return false;
  }

  function isBlockedRange(x0, x1) {
    const zs = stayZones();
    for (const [a, b] of zs) {
      if (x1 >= a && x0 <= b) return true;
    }
    return false;
  }

  function avoidX(c, probeX = c?.x) {
    if (!c || c.inNest() || c.y < c.floor - 2) return null;
    const zs = stayZones();
    if (!zs.length || !isBlockedX(probeX)) return null;
    const pad = c === Nest.fish ? 9 : 4;
    const cands = [];
    for (const [a, b] of zs) {
      cands.push(Math.round(a - pad), Math.round(b + pad));
    }
    const vz = stayZone();
    cands.push(Math.round(vz[0] - pad), Math.round(vz[1] + pad));
    const valid = cands.filter((x) => x >= c.xMin && x <= c.xMax && !isBlockedX(x));
    if (valid.length) {
      valid.sort((a, b) => Math.abs(a - probeX) - Math.abs(b - probeX));
      return valid[0];
    }
    for (let x = Math.round(c.xMin); x <= Math.round(c.xMax); x += 2) {
      if (!isBlockedX(x)) return x;
    }
    return null;
  }

  function holdsCreature(c) {
    if (!prep || !c) return false;
    return (c === Nest.crow && prep.crowDone) || (c === Nest.fish && prep.fishDone);
  }

  function requestBedtimeLeave() {
    if (!hasBoxes()) return false;
    if (hasLeftoverEggs()) {
      if (startEggAway()) return true;
      parrotCrack = null;
      parrotColorEgg = null;
      eggAwayTimer = -1;
      return false;
    }
    if (phase !== 'stay' || !active) return false;
    if (stay?.nestNap) {
      stayLeft = 0;
      startGhostEmerge(stay, true);
      return true;
    }
    if (!creaturesBlocked()) {
      const leaveName = pickLeaveClip(active);
      if (leaveName) {
        startPrep('leave', active, leaveName);
        return true;
      }
    }
    return false;
  }

  Nest.visitors = {
    update,
    drawBack,
    drawShadow,
    collectLayers,
    drawLeafOn,
    drawCarryOn,
    drawFront,
    clickFront,
    click,
    hitFloat: (x, y) => hitBox(floatHitBox(), x, y),
    hitEgg: (x, y) => hitBox(eggHitBox(), x, y),
    hidesGramo,
    locksGramo,
    nestOccupied,
    isHotspot,
    boxTipAt,
    isClipPlaying: () => phase === 'play' || phase === 'pause',
    isPrepping: () => phase === 'prep',
    isPresent: () => hasBoxes() && (active !== null || phase !== 'idle'),
    hasLeftoverEggs,
    holdsCreature,
    stayZones,
    stayZone,
    isBlockedX,
    isBlockedRange,
    avoidX,
    requestBedtimeLeave,
    onRoomLeave,
    demo: {
      playClip(clipName, opts = null) {
        const info = visitorInfoForClip(clipName);
        if (!info) return false;
        const { id, kind } = info;
        if (kind === 'leave' && opts?.forceSpit) heronSwallowed = true;
        if (vcfgOf(id)?.hasLeaf && (kind === 'act' || kind === 'leave')) hasLeaf = true;
        if (id === 'parrot' && (kind === 'act' || kind === 'leave')) parrotCrack = { ...vcfgOf('parrot').crackPos };
        beginClip(kind, id, clipName, { skipPauses: true, ...(opts || {}) });
        return true;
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
        return fb ? clickFront((fb.x0 + fb.x1) / 2, (fb.y0 + fb.y1) / 2) : false;
      },
      clickVisitor(sub = null) {
        if (phase !== 'stay' || !stay) return false;
        if (vcfgOf(stay.id)?.duo) {
          if (stay.nestNap?.phase === 'sleep') return click(22, 74);
          const pos = ghostDrawPos(stay);
          const target = sub === 'boy' ? pos.boy : pos.girl;
          return click(target.x + target.w / 2, target.y + target.h / 2);
        }
        const sz = vcfgOf(stay.id)?.staySize || { w: 16, h: 13 };
        return click(stay.x + sz.w / 2, stay.y + sz.h / 2);
      },
      spawnEgg() {
        if (!hasBoxes() || active || phase !== 'idle') return false;
        parrotEgg = true;
        return true;
      },
      spawnLeftoverEggs(count = 2) {
        if (!hasBoxes() || active || phase !== 'idle') return false;
        const cfg = vcfgOf('parrot');
        if (count === 1) {
          parrotCrack = { ...cfg.crackPos };
          parrotColorEgg = null;
        } else {
          parrotCrack = { ...cfg.leaveCrackPos };
          parrotColorEgg = { ...cfg.colorEggPos };
        }
        eggAwayTimer = EGG_AWAY_DELAY;
        return true;
      },
      triggerEggAway() {
        return startEggAway(false);
      },
      clickEgg() {
        const eb = eggHitBox();
        return eb ? click((eb.x0 + eb.x1) / 2, (eb.y0 + eb.y1) / 2) : false;
      },
      clickParrotNote() {
        const nb = parrotNoteHitBox();
        return nb ? clickFront((nb.x0 + nb.x1) / 2, (nb.y0 + nb.y1) / 2) : false;
      },
      clearDayLimit() {
        parrotDoneDay = null;
        coolLeft = 0;
      },
      setTimers(s, a, c) {
        if (typeof s === 'number') stayLeft = s;
        if (typeof a === 'number') nextActLeft = a;
        if (typeof c === 'number') coolLeft = c;
      },
      state: () => ({
        active, phase,
        clip: clip ? { name: clip.name, frame: clip.frame, pauseT: clip.pauseT } : null,
        stay: stay ? JSON.parse(JSON.stringify(stay)) : null,
        hasLeaf, leafHost: leafHost(), heronSwallowed, lidPebble,
        looseProp: looseProp ? { ...looseProp } : null,
        carryReturn: carryReturn ? { img: carryReturn.img, fromLoose: carryReturn.fromLoose } : null,
        parrotEgg, parrotCrack, parrotColorEgg, parrotNote, parrotDoneDay, eggAwayTimer,
        coolLeft, stayLeft, nextActLeft,
        doneActGroups: [...doneActGroups],
        lastActByVisitor: { ...lastActByVisitor },
        lastLeaveByVisitor: { ...lastLeaveByVisitor },
        peeks: [...peeks.keys()],
      }),
    },
  };
})();
