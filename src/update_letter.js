// 新版本粉色来信与更新完成金色来信的白天及半夜小幽灵演播与提示条交互。
(() => {
  const { rnd, clamp } = Nest;
  const D = () => Nest.LETTER_DATA;
  const GD = () => Nest.GHOST_MAIL_DATA;
  const isCrowName = (n) => n === 'crow' || n.startsWith('crow_');
  const isFishName = (n) => n === 'fish' || n.startsWith('fish_');
  const LIT_SPRITES = new Set([
    'mail_pink', 'mail_pink_p', 'mail_pink_o0', 'mail_pink_o1',
    'mail_gold', 'mail_gold_p', 'mail_gold_o0', 'mail_gold_o1',
    'mail_open', 'mail_roll_0', 'mail_roll_1', 'mail_roll_2', 'mail_roll_3', 'mail_roll_4',
    'mail_heart', 'mail_heart_2', 'mail_heart_3', 'mail_heart_4', 'mail_text',
  ]);
  const GHOST_MASK_CLIPS = new Set(['crow_wake', 'ghosts_back', 'fish_wake', 'fish_wake_sleep', 'fish_wake_click']);
  const GHOST_WAKE_BLOCK_CLIPS = new Set(['crow_wake', 'ghosts_back', 'fish_wake', 'fish_wake_click']);
  const GHOST_REMEMBER_CLIPS = new Set([
    'pink_in_hankie', 'pink_in_star', 'pink_place',
    'gold_in_hankie', 'gold_in_star', 'gold_place',
    'crow_wake', 'ghosts_back', 'fish_wake',
  ]);
  const GHOST_OPEN_NOW_CLIPS = new Set(['pink_wait', 'gold_wait', 'fish_wake_sleep']);
  const SEEN_VER_KEY = 'nest.seenVersion';
  const NOTE_NEW_TEXT = '小窝有新版本啦，点现在更新就行，点这关掉。';
  const NOTE_DONE_INTRO = '小窝更新好了，点这看看更新了什么。';
  const NOTE_DONE_EMPTY = '小窝更新好了，点这把信收好。';
  const NOTE_DONE_NEXT = '点这看下一条。';
  const NOTE_DONE_CLOSE = '点这把信收好。';

  let phase = 'idle';
  let activeKind = null;
  let ghostMode = false;
  let version = '';
  let queuedNewVer = '';
  let queuedDoneVer = '';
  let bootReady = false;
  let retryAt = 0;
  let prep = null;
  let clip = null;
  let doneLines = [];
  let doneLineIdx = 0;
  let doneNoteOpen = false;
  let stowedGramo = false;
  let stowedProps = [];

  let ghostPendingClick = false;
  let ghostMorningExit = false;
  let ghostWaitT = 0;
  let ghostWakeRolled = false;
  let ghostWakeNight = null;
  let ghostFishClickGoal = 'open';
  let leftoverGoldMail = false;
  const ghostVanishes = [];

  const nightKey = () => new Date(Date.now() - 12 * 3600 * 1000).toDateString() + (Nest.fakeDay || '');
  const isNightClock = () => ['night', 'deep', 'dawn'].includes(Nest.room?.time);

  function roomOffset() {
    return Nest.room?.theme === 'tent' ? { dx: 0, dy: 0 } : { dx: -3, dy: 0 };
  }

  function cleanVer(v) {
    return String(v || '').replace(/^v/i, '').trim();
  }

  function findInFrame(fr, pred) {
    return (fr || []).find((o) => pred(o[0])) || null;
  }

  function findGhostMailEntry(fr) {
    return findInFrame(fr, (n) => n.startsWith('mail_'));
  }

  function clipYFor(cdata, frameIdx, name) {
    const list = cdata?.clips;
    if (!list || !list.length) return null;
    for (const r of list) {
      if (frameIdx >= r.from && frameIdx <= r.to && r.name === name) return r.clipY;
    }
    return null;
  }

  function buildDoneLines(ver) {
    const raw = Nest.RELEASE_NOTES && Nest.RELEASE_NOTES[ver];
    if (!Array.isArray(raw) || !raw.length) return [NOTE_DONE_EMPTY];
    const out = [NOTE_DONE_INTRO];
    for (let i = 0; i < raw.length; i++) {
      out.push(raw[i] + (i === raw.length - 1 ? NOTE_DONE_CLOSE : NOTE_DONE_NEXT));
    }
    return out;
  }

  function stowRoomItems(xMin, xMax, animate = true) {
    Nest.roomShows?.setLetterHidden?.(true, animate);
    const g = Nest.gramo;
    if (g && g.isVisualPlaced?.()) {
      const gx0 = g.item.x, gx1 = g.item.x + 22;
      if (gx1 > xMin && gx0 < xMax) {
        stowedGramo = true;
        g.setLetterHidden?.(true, animate);
      }
    }
    stowedProps = [];
    for (const p of Nest.props?.items || []) {
      if (p.on !== 'floor' || p.showHidden) continue;
      if (p.x + p.w > xMin && p.x < xMax) {
        stowedProps.push(p.id);
        Nest.props?.setShowState?.(p.id, { hidden: true, locked: true });
      }
    }
  }

  function restoreRoomItems(animate = true) {
    Nest.roomShows?.setLetterHidden?.(false, animate);
    if (stowedGramo) {
      stowedGramo = false;
      Nest.gramo?.setLetterHidden?.(false, animate);
    }
    if (stowedProps.length) {
      for (const id of stowedProps) Nest.props?.setShowState?.(id, { hidden: false, locked: false });
      stowedProps = [];
    }
  }

  function hasPendingVanish() {
    return !!Nest.roomShows?.hasVanish?.() || !!Nest.gramo?.hasVanish?.();
  }

  function stowFishHatForDone(animate = true) {
    if (!Nest.fish || !Nest.hats?.get?.(Nest.fish) || Nest.hats.isTempHidden(Nest.fish)) return;
    if (animate) Nest.roomShows?.spawnHatVanish?.(Nest.fish);
    Nest.hats.setTempHidden(Nest.fish, 'letter_done_in', true);
  }

  function restoreFishHatForDone() {
    Nest.hats?.setTempHidden?.(Nest.fish, 'letter_done_in', false);
  }

  function stowGhostWakeHats(animate = true) {
    for (const c of [Nest.crow, Nest.fish]) {
      if (!c || !Nest.hats?.get?.(c) || Nest.hats.isTempHidden(c)) continue;
      if (animate) Nest.roomShows?.spawnHatVanish?.(c);
      Nest.hats.setTempHidden(c, 'ghost_wake', true);
    }
  }

  function restoreGhostWakeHats() {
    for (const c of [Nest.crow, Nest.fish]) {
      Nest.hats?.setTempHidden?.(c, 'ghost_wake', false);
    }
  }

  function spawnGhostVanish(img, x, y, w, h, flip = false) {
    ghostVanishes.push({ img, x, y, w, h, flip: !!flip, t: 0, dur: 0.72 });
  }

  function isGhostVanishTarget(name) {
    return name.startsWith('ghostgirl') || name.startsWith('ghostboy') ||
      name.startsWith('hankie') || name.startsWith('hat_') || name.startsWith('mail_');
  }

  function spawnGhostVanishesFromFrame(fr) {
    if (!fr) return;
    for (const o of fr) {
      const name = o[0];
      if (!isGhostVanishTarget(name)) continue;
      const alpha = o.length >= 7 && typeof o[6] === 'number' ? o[6] : 1;
      if (alpha <= 0.05) continue;
      const drawName = activeKind === 'new' && name === 'mail_gold' ? 'mail_pink' : name;
      spawnGhostVanish(drawName, o[1], o[2], o[3], o[4], !!o[5]);
    }
  }

  function canStartNow() {
    const c = Nest.crow, f = Nest.fish;
    if (!c || !f) return false;
    if (Nest.hand?.holding) return false;
    if (Nest.eggs?.isPlaying?.() || Nest.eggs?.isFading?.()) return false;
    if (Nest.visitors?.isPresent?.() || Nest.visitors?.isPrepping?.()) return false;
    if (Nest.roomShows?.isBusy?.()) return false;
    for (const w of [c, f]) {
      if (!w.isFree() || w.inBed() || w.inNest()) return false;
      if (Nest.life?.sleepy?.(w) || Nest.alert?.drowsy?.(w) || Nest.feed?.isEating?.(w)) return false;
    }
    return true;
  }

  function canStartGhostNight() {
    const c = Nest.crow, f = Nest.fish;
    if (!c || !f || !GD()) return false;
    if (Nest.room?.theme !== 'tent') return false;
    if (!isNightClock()) return false;
    if (Nest.hand?.holding) return false;
    if (Nest.eggs?.isPlaying?.() || Nest.eggs?.isFading?.()) return false;
    if (Nest.visitors?.isPresent?.() || Nest.visitors?.isPrepping?.()) return false;
    if (Nest.roomShows?.isBusy?.()) return false;
    if (!c.asleepInNest() || !f.asleepInNest()) return false;
    if (c.napping || f.napping) return false;
    return true;
  }

  function pickGhostEntry(kind) {
    const prefix = kind === 'new' ? 'pink' : 'gold';
    const forced = Nest.force.ghostEntry;
    const style = forced === 'hankie' || forced === 'star' ? forced : (Math.random() < 0.5 ? 'hankie' : 'star');
    return `${prefix}_in_${style}`;
  }

  function pickGhostExit(prefix) {
    const forced = Nest.force.ghostExit;
    const style = forced === 'hankie' || forced === 'star' ? forced : (Math.random() < 0.5 ? 'hankie' : 'star');
    return `${prefix}_out_${style}`;
  }

  function syncCreaturesToFrame(fr, off) {
    if (!fr) return;
    const cf = findInFrame(fr, isCrowName);
    const ff = findInFrame(fr, isFishName);
    if (cf && Nest.crow && Nest.crow.state !== 'held') {
      Nest.crow.x = cf[1] + off.dx + cf[3] / 2;
      Nest.crow.y = cf[2] + off.dy + cf[4];
      Nest.crow.face = cf[5] ? -1 : 1;
      Nest.crow.pose = { letter: true, img: cf[0], floor: true };
    }
    if (ff && Nest.fish && Nest.fish.state !== 'held') {
      Nest.fish.x = ff[1] + off.dx + ff[3] / 2;
      Nest.fish.y = ff[2] + off.dy + ff[4];
      Nest.fish.face = ff[5] ? 1 : -1;
      Nest.fish.pose = { letter: true, img: ff[0], floor: true };
    }
  }

  function syncGhostCreaturesToFrame(fr) {
    if (!fr) return;
    const cf = findInFrame(fr, isCrowName);
    const ff = findInFrame(fr, isFishName);
    if (cf && Nest.crow && Nest.crow.state === 'sleep') {
      Nest.crow.x = cf[1] + cf[3] / 2;
      Nest.crow.y = cf[2] + cf[4];
      Nest.crow.face = cf[5] ? -1 : 1;
    }
    if (Nest.fish && Nest.fish.state === 'sleep') {
      if (!ff || ff[0] === 'fish_tuck') {
        Nest.fish.x = 23;
        Nest.fish.y = 78;
        Nest.fish.face = -1;
      } else {
        Nest.fish.x = ff[1] + ff[3] / 2;
        Nest.fish.y = ff[2] + ff[4];
        Nest.fish.face = ff[5] ? 1 : -1;
      }
    }
  }

  function commitFishWakeSleep() {
    Nest.room.sleepOrder = 'fishOuter';
    Nest.room.nightOrder = 'fishOuter';
    Nest.room.bedFightSleep = 'rim';
    if (Nest.crow) {
      Nest.crow.x = 19;
      Nest.crow.y = 79;
      Nest.crow.face = 1;
      Nest.crow.sleepImg = 'crow_sit_shut';
      Nest.crow.floorBed = false;
      if (Nest.crow.state !== 'sleep') Nest.crow.setState('sleep');
    }
    if (Nest.fish) {
      Nest.fish.x = 29;
      Nest.fish.y = 81;
      Nest.fish.face = -1;
      Nest.fish.sleepImg = 'fish_shut';
      Nest.fish.floorBed = false;
      if (Nest.fish.state !== 'sleep') Nest.fish.setState('sleep');
    }
  }

  function restoreGhostCreaturesAfterAbort(skipWho) {
    const bedFight = Nest.room?.isBedFightSleepActive?.();
    for (const c of [Nest.crow, Nest.fish]) {
      if (!c || c === skipWho || c.state !== 'sleep' || c.floorBed) continue;
      const sl = bedFight
        ? (c === Nest.crow ? { x: 19, y: 79, face: 1 } : { x: 29, y: 81, face: -1 })
        : Nest.room?.nestSlot?.(c);
      if (!sl) continue;
      if (Math.abs(c.x - sl.x) > 8) {
        c.jumpTo(sl.x, sl.y, 0.45, 8, () => { c.face = sl.face; c.setState('sleep'); }, true);
      } else {
        c.x = sl.x;
        c.y = sl.y;
        c.face = sl.face;
      }
    }
  }

  function releaseCreatures(lastFr, off, skipWho = null, fishExitNest = false) {
    const cf = findInFrame(lastFr, isCrowName);
    const ff = findInFrame(lastFr, isFishName);
    const visHold = (c) => !!Nest.visitors?.holdsCreature?.(c);
    if (skipWho) { skipWho.pose = null; skipWho.act = null; }
    if (Nest.crow && Nest.crow !== skipWho && Nest.crow.state !== 'held' && !visHold(Nest.crow)) {
      Nest.crow.setState('idle');
      Nest.crow.pose = null;
      Nest.crow.act = null;
      Nest.crow.x = clamp(cf ? Math.round(cf[1] + off.dx + cf[3] / 2) : Nest.crow.x, Nest.crow.xMin, Nest.crow.xMax);
      Nest.crow.y = Nest.crow.floor;
      Nest.crow.face = cf ? (cf[5] ? -1 : 1) : Nest.crow.face;
      Nest.crow.sq = Nest.crow.sqv = 0;
      Nest.crow.idle(rnd(1.2, 2.6));
    }
    if (Nest.fish && Nest.fish !== skipWho && Nest.fish.state !== 'held' && !visHold(Nest.fish)) {
      Nest.fish.pose = null;
      Nest.fish.act = null;
      Nest.fish.sq = Nest.fish.sqv = 0;
      if (fishExitNest && Nest.fish.nest) {
        const sl = Nest.room.nestSlot(Nest.fish, 'fishOuter') || Nest.fish.nest;
        Nest.fish.x = sl.x;
        Nest.fish.y = sl.y;
        Nest.fish.face = 1;
        Nest.fish.pose = { nest: true };
        Nest.fish.outOfNest(() => Nest.fish.idle(rnd(1.2, 2.6)));
      } else {
        Nest.fish.setState('idle');
        Nest.fish.x = clamp(ff ? Math.round(ff[1] + off.dx + ff[3] / 2) : Nest.fish.x, Nest.fish.xMin, Nest.fish.xMax);
        Nest.fish.y = Nest.fish.floor;
        Nest.fish.face = ff ? (ff[5] ? 1 : -1) : Nest.fish.face;
        Nest.fish.idle(rnd(1.2, 2.6));
      }
    }
  }

  function startClip(name) {
    const cdata = D()?.[name];
    if (!cdata) return false;
    const off = roomOffset();
    if (Nest.crow && Nest.crow.state !== 'held') {
      Nest.crow.clearActive(false);
      Nest.crow.play({ dur: 9999, step() {}, pose: { letter: true, floor: true } });
    }
    if (Nest.fish && Nest.fish.state !== 'held') {
      Nest.fish.clearActive(false);
      Nest.fish.play({ dur: 9999, step() {}, pose: { letter: true, floor: true } });
    }
    clip = {
      name,
      data: cdata,
      fps: cdata.fps || 20,
      frames: cdata.frames,
      loop: cdata.loop || null,
      t: 0,
      frame: 0,
      off,
      ghost: false,
    };
    phase = 'play';
    syncCreaturesToFrame(cdata.frames[0], off);
    return true;
  }

  function startGhostClip(name) {
    const cdata = GD()?.[name];
    if (!cdata) return false;
    clip = {
      name,
      data: cdata,
      fps: cdata.fps || 20,
      frames: cdata.frames,
      loop: cdata.loop || null,
      t: 0,
      frame: 0,
      off: { dx: 0, dy: 0 },
      ghost: true,
    };
    phase = 'play';
    if (GHOST_MASK_CLIPS.has(name)) syncGhostCreaturesToFrame(cdata.frames[0]);
    return true;
  }

  function beginGhostPrep(kind, clean) {
    const entryName = pickGhostEntry(kind);
    if (!GD()?.[entryName] || !Nest.crow || !Nest.fish) return false;
    if (kind === 'new') queuedNewVer = '';
    else queuedDoneVer = '';
    version = clean;
    activeKind = kind;
    ghostMode = true;
    phase = 'prep';
    doneLines = [];
    doneLineIdx = 0;
    doneNoteOpen = false;
    ghostPendingClick = false;
    ghostMorningExit = false;
    ghostWaitT = 0;
    ghostWakeRolled = false;
    ghostFishClickGoal = 'open';
    if (leftoverGoldMail) {
      leftoverGoldMail = false;
      spawnGhostVanish('mail_gold', 30, 80, 7, 5, false);
    }
    stowRoomItems(26, 100, true);
    prep = {
      kind,
      ghost: true,
      clipName: entryName,
      t: 0,
    };
    return true;
  }

  function beginNewPrep(clean) {
    const cdata = D()?.letter_new_in;
    if (!cdata || !Nest.crow || !Nest.fish) return false;
    const off = roomOffset();
    const f0 = cdata.frames[0];
    const cf = findInFrame(f0, isCrowName);
    const ff = findInFrame(f0, isFishName);
    const crowTx = cf ? clamp(Math.round(cf[1] + off.dx + cf[3] / 2), Nest.crow.xMin, Nest.crow.xMax) : Nest.crow.x;
    const crowFace = cf ? (cf[5] ? -1 : 1) : 1;
    const fishTx = ff ? clamp(Math.round(ff[1] + off.dx + ff[3] / 2), Nest.fish.xMin, Nest.fish.xMax) : Nest.fish.x;
    const fishFace = ff ? (ff[5] ? 1 : -1) : -1;

    queuedNewVer = '';
    version = clean;
    activeKind = 'new';
    ghostMode = false;
    phase = 'prep';
    stowRoomItems(38 + off.dx, 100 + off.dx, true);

    prep = {
      kind: 'new',
      ghost: false,
      clipName: 'letter_new_in',
      crowDone: false,
      fishDone: false,
      t: 0,
    };
    const pRef = prep;
    const holdAt = (c, face, key) => {
      if (prep !== pRef) return;
      c.face = face;
      pRef[key] = true;
      c.play({ dur: 14, step() {}, pose: { floor: true } });
    };
    const ch = Nest.propsKit?.crowHelpers;
    Nest.crow.clearActive(false);
    const walkCrow = () => {
      if (prep !== pRef) return;
      if (Math.abs(Nest.crow.x - crowTx) < 1.5) holdAt(Nest.crow, crowFace, 'crowDone');
      else Nest.crow.goTo(crowTx, () => holdAt(Nest.crow, crowFace, 'crowDone'));
    };
    if (Nest.crow.inNest()) Nest.crow.outOfNest(walkCrow);
    else if (ch?.atDesk?.(Nest.crow)) ch.offDesk(Nest.crow, walkCrow);
    else walkCrow();

    Nest.fish.clearActive(false);
    const walkFish = () => {
      if (prep !== pRef) return;
      if (Math.abs(Nest.fish.x - fishTx) < 1.5) holdAt(Nest.fish, fishFace, 'fishDone');
      else Nest.fish.goTo(fishTx, () => holdAt(Nest.fish, fishFace, 'fishDone'));
    };
    if (Nest.fish.inNest()) Nest.fish.outOfNest(walkFish);
    else walkFish();
    return true;
  }

  function beginDonePrep(clean) {
    const cdata = D()?.letter_done_in;
    if (!cdata || !Nest.crow || !Nest.fish) return false;
    const off = roomOffset();
    const inTent = Nest.room?.theme === 'tent';
    const f0 = cdata.frames[0];
    const cf = findInFrame(f0, isCrowName);
    const ff = findInFrame(f0, isFishName);
    const crowTx = cf ? clamp(Math.round(cf[1] + off.dx + cf[3] / 2), Nest.crow.xMin, Nest.crow.xMax) : Nest.crow.x;
    const crowFace = cf ? (cf[5] ? -1 : 1) : -1;
    const fishTx = ff ? clamp(Math.round(ff[1] + off.dx + ff[3] / 2), Nest.fish.xMin, Nest.fish.xMax) : Nest.fish.x;
    const fishFace = ff ? (ff[5] ? 1 : -1) : 1;

    queuedDoneVer = '';
    version = clean;
    activeKind = 'done';
    ghostMode = false;
    phase = 'prep';
    doneLines = [];
    doneLineIdx = 0;
    doneNoteOpen = false;
    stowRoomItems(10 + off.dx, 92 + off.dx, true);
    stowFishHatForDone(true);

    prep = {
      kind: 'done',
      ghost: false,
      clipName: 'letter_done_in',
      crowDone: false,
      fishDone: false,
      t: 0,
    };
    const pRef = prep;
    const holdAt = (c, face, key, pose = { floor: true }) => {
      if (prep !== pRef) return;
      c.face = face;
      pRef[key] = true;
      c.play({ dur: 14, step() {}, pose });
    };
    const ch = Nest.propsKit?.crowHelpers;
    Nest.crow.clearActive(false);
    const walkCrow = () => {
      if (prep !== pRef) return;
      if (Math.abs(Nest.crow.x - crowTx) < 1.5) holdAt(Nest.crow, crowFace, 'crowDone');
      else Nest.crow.goTo(crowTx, () => holdAt(Nest.crow, crowFace, 'crowDone'));
    };
    if (Nest.crow.inNest()) Nest.crow.outOfNest(walkCrow);
    else if (ch?.atDesk?.(Nest.crow)) ch.offDesk(Nest.crow, walkCrow);
    else walkCrow();

    Nest.fish.clearActive(false);
    if (inTent && Nest.fish.nest) {
      if (Nest.fish.inNest()) {
        holdAt(Nest.fish, 1, 'fishDone', { nest: true });
      } else {
        Nest.fish.intoNest(() => holdAt(Nest.fish, 1, 'fishDone', { nest: true }));
      }
    } else {
      const walkFish = () => {
        if (prep !== pRef) return;
        if (Math.abs(Nest.fish.x - fishTx) < 1.5) holdAt(Nest.fish, fishFace, 'fishDone');
        else Nest.fish.goTo(fishTx, () => holdAt(Nest.fish, fishFace, 'fishDone'));
      };
      if (Nest.fish.inNest()) Nest.fish.outOfNest(walkFish);
      else walkFish();
    }
    return true;
  }

  function start(ver, opts = null) {
    const clean = cleanVer(ver);
    if (!clean) return;
    Nest.manageUi?.setPendingUpdate?.(clean);
    if (phase !== 'idle' && activeKind === 'new' && version === clean) return;
    if (opts && opts.immediate) {
      if (doneNoteOpen) { doneNoteOpen = false; Nest.ui?.hideNote?.(); }
      queuedNewVer = '';
      version = clean;
      activeKind = 'new';
      prep = null;
      if (opts.ghost) {
        ghostMode = true;
        ghostPendingClick = false;
        ghostMorningExit = false;
        ghostWaitT = 0;
        ghostWakeRolled = false;
        ghostFishClickGoal = 'open';
        stowRoomItems(26, 100, false);
        startGhostClip(opts.clip || pickGhostEntry('new'));
      } else {
        ghostMode = false;
        const off = roomOffset();
        stowRoomItems(38 + off.dx, 100 + off.dx, false);
        startClip('letter_new_in');
      }
      return;
    }
    queuedNewVer = clean;
    if (bootReady && !queuedDoneVer && phase === 'idle' && Nest.clock >= retryAt) {
      if (canStartGhostNight()) beginGhostPrep('new', clean);
      else if (canStartNow()) beginNewPrep(clean);
    }
  }

  function startDone(ver, opts = null) {
    const clean = cleanVer(ver);
    if (!clean) return;
    if (phase !== 'idle' && activeKind === 'done' && version === clean) return;
    if (opts && opts.immediate) {
      if (doneNoteOpen) { doneNoteOpen = false; Nest.ui?.hideNote?.(); }
      queuedDoneVer = '';
      version = clean;
      activeKind = 'done';
      prep = null;
      doneLines = [];
      doneLineIdx = 0;
      if (opts.ghost) {
        ghostMode = true;
        ghostPendingClick = false;
        ghostMorningExit = false;
        ghostWaitT = 0;
        ghostWakeRolled = false;
        ghostFishClickGoal = 'open';
        stowRoomItems(26, 100, false);
        startGhostClip(opts.clip || pickGhostEntry('done'));
      } else {
        ghostMode = false;
        const off = roomOffset();
        stowRoomItems(10 + off.dx, 92 + off.dx, false);
        stowFishHatForDone(false);
        startClip('letter_done_in');
      }
      return;
    }
    queuedDoneVer = clean;
    if (phase === 'idle' && Nest.clock >= retryAt) {
      if (canStartGhostNight()) beginGhostPrep('done', clean);
      else if (canStartNow()) beginDonePrep(clean);
    }
  }

  function checkBootDone(ver) {
    const clean = cleanVer(ver);
    if (!clean) return false;
    const seen = Nest.store.get(SEEN_VER_KEY, null);
    if (Nest.isFirstInstall && !seen) {
      Nest.store.set(SEEN_VER_KEY, clean);
      return false;
    }
    if (seen === clean) return false;
    queuedDoneVer = clean;
    return true;
  }

  function canClickLetter() {
    if (phase !== 'play' || !clip) return false;
    if (ghostMode) {
      if (GHOST_OPEN_NOW_CLIPS.has(clip.name) || GHOST_REMEMBER_CLIPS.has(clip.name)) {
        return !!findGhostMailEntry(clip.frames[clip.frame]);
      }
      return false;
    }
    if (activeKind === 'new') {
      return clip.name === 'letter_new_in' && clip.frame >= (clip.loop ? clip.loop[0] : 220);
    }
    if (activeKind === 'done') {
      return clip.name === 'letter_done_wait';
    }
    return false;
  }

  function hitLetter(rx, ry) {
    if (!canClickLetter()) return false;
    if (ghostMode) {
      const m = findGhostMailEntry(clip.frames[clip.frame]);
      if (!m) return false;
      return rx >= m[1] - 4 && rx <= m[1] + m[3] + 4 && ry >= m[2] - 4 && ry <= m[2] + m[4] + 4;
    }
    const off = clip.off;
    const x0 = 62 + off.dx;
    const y0 = 77 + off.dy;
    return rx >= x0 - 4 && rx <= x0 + 11 && ry >= y0 - 4 && ry <= y0 + 8;
  }

  function openLetter() {
    if (!canClickLetter()) return false;
    if (ghostMode) {
      if (clip.name === 'pink_wait') {
        ghostPendingClick = false;
        startGhostClip('pink_open');
        return true;
      }
      if (clip.name === 'gold_wait') {
        ghostPendingClick = false;
        startGhostClip('gold_open');
        return true;
      }
      if (clip.name === 'fish_wake_sleep') {
        ghostPendingClick = false;
        ghostFishClickGoal = 'open';
        startGhostClip('fish_wake_click');
        return true;
      }
      if (GHOST_REMEMBER_CLIPS.has(clip.name)) {
        ghostPendingClick = true;
        return true;
      }
      return false;
    }
    if (activeKind === 'new') {
      startClip('letter_new_open');
      return true;
    }
    if (activeKind === 'done') {
      startClip('letter_done_open');
      return true;
    }
    return false;
  }

  function showCurrentDoneNote() {
    if (!doneLines.length || doneLineIdx >= doneLines.length) return;
    doneNoteOpen = true;
    Nest.ui.showNote(doneLines[doneLineIdx], 0, { top: true, onClick: advanceDoneNote });
  }

  function enterDoneRead() {
    doneLines = buildDoneLines(version);
    doneLineIdx = 0;
    if (ghostMode) startGhostClip('gold_read');
    else startClip('letter_done_read');
    showCurrentDoneNote();
  }

  function advanceDoneNote() {
    const readName = ghostMode ? 'gold_read' : 'letter_done_read';
    if (phase !== 'play' || activeKind !== 'done' || clip?.name !== readName) {
      doneNoteOpen = false;
      Nest.ui?.hideNote?.();
      return;
    }
    doneLineIdx++;
    if (doneLineIdx < doneLines.length) {
      showCurrentDoneNote();
      return;
    }
    doneNoteOpen = false;
    Nest.ui?.hideNote?.();
    if (version) Nest.store.set(SEEN_VER_KEY, version);
    if (ghostMode) startGhostClip('gold_close');
    else startClip('letter_done_close');
  }

  function openNewManageUi() {
    Nest.room.setCabinet(true);
    Nest.ui.applySidebar(true, true, false);
    Nest.manageUi?.openForUpdate?.(version);
    Nest.ui.showNote(NOTE_NEW_TEXT, 0);
  }

  function finishNewOpen() {
    const c = clip;
    const lastFr = c ? c.frames[c.frames.length - 1] : null;
    const off = c ? c.off : roomOffset();
    clip = null;
    phase = 'idle';
    activeKind = null;
    ghostMode = false;
    releaseCreatures(lastFr, off);
    restoreRoomItems(true);
    openNewManageUi();
  }

  function finishDoneClose() {
    const c = clip;
    const lastFr = c ? c.frames[c.frames.length - 1] : null;
    const off = c ? c.off : roomOffset();
    if (version) Nest.store.set(SEEN_VER_KEY, version);
    clip = null;
    phase = 'idle';
    activeKind = null;
    ghostMode = false;
    doneLines = [];
    doneLineIdx = 0;
    doneNoteOpen = false;
    restoreFishHatForDone();
    releaseCreatures(lastFr, off);
    restoreRoomItems(true);
    retryAt = Math.max(retryAt, Nest.clock + 0.6);
  }

  function startGhostWake(who) {
    ghostWakeNight = nightKey();
    stowGhostWakeHats(true);
    return startGhostClip(who === 'crow' ? 'crow_wake' : 'fish_wake');
  }

  function startGhostMorningExit() {
    const fr = clip ? clip.frames[clip.frame] : null;
    const m = findGhostMailEntry(fr);
    if (m) {
      const mn = activeKind === 'new' && m[0] === 'mail_gold' ? 'mail_pink' : m[0];
      spawnGhostVanish(mn, m[1], m[2], m[3], m[4], !!m[5]);
    } else {
      spawnGhostVanish(activeKind === 'new' ? 'mail_pink' : 'mail_gold', 62, 77, 7, 5, false);
    }
    ghostMorningExit = true;
    ghostPendingClick = false;
    startGhostClip(pickGhostExit('pink'));
  }

  function finishGhostOut(prefix) {
    const wasMorning = ghostMorningExit;
    const wasKind = activeKind;
    const wasVer = version;
    if (prefix === 'gold' && wasVer) Nest.store.set(SEEN_VER_KEY, wasVer);
    if (prefix === 'gold' && Nest.room?.theme === 'tent') leftoverGoldMail = true;
    clip = null;
    phase = 'idle';
    activeKind = null;
    ghostMode = false;
    ghostMorningExit = false;
    ghostPendingClick = false;
    ghostWaitT = 0;
    ghostWakeRolled = false;
    ghostFishClickGoal = 'open';
    doneLines = [];
    doneLineIdx = 0;
    doneNoteOpen = false;
    restoreGhostWakeHats();
    restoreRoomItems(true);
    if (wasMorning && wasVer) {
      if (wasKind === 'new') queuedNewVer = wasVer;
      else if (wasKind === 'done') queuedDoneVer = wasVer;
    }
    retryAt = Math.max(retryAt, Nest.clock + 0.6);
  }

  function shouldRequeueGhost(wasKind, wasClipName, wasMorning, wasPrep) {
    if (wasMorning) return true;
    if (wasPrep) return true;
    if (wasKind === 'new') {
      return wasClipName !== 'pink_out_hankie' && wasClipName !== 'pink_out_star';
    }
    if (wasKind === 'done') {
      return wasClipName !== 'gold_close' && wasClipName !== 'gold_out_hankie' && wasClipName !== 'gold_out_star';
    }
    return false;
  }

  function abortActive({ skipWho = null, animate = true, requeue = false, delay = 0, roomLeave = false } = {}) {
    if (phase === 'idle') return;
    const wasGhost = ghostMode;
    const wasKind = activeKind;
    const wasVer = version;
    const wasClipName = clip?.name || '';
    const wasMorning = ghostMorningExit;
    const wasPrep = prep !== null;
    const fr = clip ? clip.frames[Math.min(clip.frame, clip.frames.length - 1)] : null;
    const off = clip ? clip.off : roomOffset();

    if (doneNoteOpen) {
      doneNoteOpen = false;
      Nest.ui?.hideNote?.();
    }

    if (wasGhost) {
      if (animate && fr) spawnGhostVanishesFromFrame(fr);
      prep = null;
      clip = null;
      phase = 'idle';
      activeKind = null;
      ghostMode = false;
      ghostPendingClick = false;
      ghostMorningExit = false;
      ghostWaitT = 0;
      ghostWakeRolled = false;
      ghostFishClickGoal = 'open';
      doneLines = [];
      doneLineIdx = 0;
      restoreGhostWakeHats();
      if (!roomLeave && GHOST_MASK_CLIPS.has(wasClipName)) restoreGhostCreaturesAfterAbort(skipWho);
      restoreRoomItems(animate);
      if (requeue && wasVer && shouldRequeueGhost(wasKind, wasClipName, wasMorning, wasPrep)) {
        if (wasKind === 'new') queuedNewVer = wasVer;
        else if (wasKind === 'done') queuedDoneVer = wasVer;
        if (delay > 0) retryAt = Nest.clock + delay;
      }
      return;
    }

    const wasWaitingNew = wasKind === 'new' && (wasPrep || wasClipName === 'letter_new_in');
    const wasUnfinishedDone = wasKind === 'done' && wasClipName !== 'letter_done_close';
    const ff = findInFrame(fr, isFishName);
    const fishInTentNest = animate && wasKind === 'done' && Nest.room?.theme === 'tent' && (
      (wasPrep && Nest.fish?.inNest?.()) ||
      (wasClipName === 'letter_done_in' && fr && (fr.some((o) => o[0] === 'nest_front') || (ff && ff[1] + ff[3] / 2 < 32)))
    );

    prep = null;
    clip = null;
    phase = 'idle';
    activeKind = null;
    doneLines = [];
    doneLineIdx = 0;
    restoreFishHatForDone();
    releaseCreatures(fr, off, skipWho, fishInTentNest);
    restoreRoomItems(animate);
    if (requeue && wasWaitingNew && wasVer) {
      queuedNewVer = wasVer;
      if (delay > 0) retryAt = Nest.clock + delay;
    } else if (requeue && wasUnfinishedDone && wasVer) {
      queuedDoneVer = wasVer;
      if (delay > 0) retryAt = Nest.clock + delay;
    }
  }

  function cancel() {
    queuedNewVer = '';
    if (activeKind === 'new') abortActive({ animate: true, requeue: false });
  }

  function onRoomLeave() {
    leftoverGoldMail = false;
    ghostVanishes.length = 0;
    if (phase !== 'idle') abortActive({ animate: false, requeue: true, roomLeave: true });
  }

  function onRoomEnter() {
    retryAt = Math.max(retryAt, Nest.clock + 0.8);
  }

  Nest.onDrop((who, isPickUp) => {
    if (isPickUp && phase !== 'idle') abortActive({ skipWho: who, animate: true, requeue: true, delay: 8 });
  });

  function updateGhost(dt) {
    if (Nest.visitors?.isPresent?.() || Nest.visitors?.isPrepping?.()) {
      abortActive({ animate: true, requeue: true, delay: 2 });
      return;
    }
    if (!Nest.crow?.asleepInNest?.() || !Nest.fish?.asleepInNest?.() || Nest.crow.napping || Nest.fish.napping) {
      abortActive({ animate: true, requeue: true, delay: 1.5 });
      return;
    }
    if (phase === 'prep' && prep) {
      prep.t += dt;
      if (!isNightClock() || Nest.hand?.holding || Nest.eggs?.isPlaying?.() || prep.t > 6) {
        abortActive({ animate: true, requeue: true, delay: 0.6 });
        return;
      }
      if (!hasPendingVanish()) {
        const nextName = prep.clipName;
        prep = null;
        startGhostClip(nextName);
      }
      return;
    }
    if (phase !== 'play' || !clip) return;

    if ((clip.name === 'pink_wait' || clip.name === 'gold_wait') && !isNightClock()) {
      startGhostMorningExit();
      return;
    }
    if (clip.name === 'fish_wake_sleep' && !isNightClock()) {
      ghostFishClickGoal = 'morning';
      startGhostClip('fish_wake_click');
      return;
    }

    if (clip.name === 'pink_wait' || clip.name === 'gold_wait') {
      ghostWaitT += dt;
      const waitNeed = typeof Nest.force.ghostWakeWait === 'number' ? Nest.force.ghostWakeWait : 60;
      if (!ghostWakeRolled && ghostWaitT >= waitNeed) {
        ghostWakeRolled = true;
        const canWake = ghostWakeNight !== nightKey() &&
          Nest.room.isCrowOuterActive() && !Nest.room.isBedFightSleepActive();
        if (canWake) {
          let who = null;
          if ('ghostWake' in Nest.force) {
            who = Nest.force.ghostWake === 'crow' || Nest.force.ghostWake === 'fish' ? Nest.force.ghostWake : null;
          } else if (Math.random() < 0.3) {
            who = Math.random() < 0.5 ? 'crow' : 'fish';
          }
          if (who) {
            startGhostWake(who);
            return;
          }
        }
      }
    }

    clip.t += dt;
    const rawIdx = Math.floor(clip.t * clip.fps);
    if (clip.loop && rawIdx >= clip.loop[1]) {
      const span = Math.max(1, clip.loop[1] - clip.loop[0]);
      clip.frame = clip.loop[0] + ((rawIdx - clip.loop[0]) % span);
      if (GHOST_MASK_CLIPS.has(clip.name)) syncGhostCreaturesToFrame(clip.frames[clip.frame]);
      return;
    }
    if (rawIdx < clip.frames.length) {
      clip.frame = rawIdx;
      if (GHOST_MASK_CLIPS.has(clip.name)) syncGhostCreaturesToFrame(clip.frames[clip.frame]);
      return;
    }

    const finished = clip.name;
    if (finished === 'pink_in_hankie' || finished === 'pink_in_star') {
      startGhostClip('pink_place');
    } else if (finished === 'gold_in_hankie' || finished === 'gold_in_star') {
      startGhostClip('gold_place');
    } else if (finished === 'pink_place') {
      if (ghostPendingClick) { ghostPendingClick = false; startGhostClip('pink_open'); }
      else if (!isNightClock()) startGhostMorningExit();
      else { ghostWaitT = 0; startGhostClip('pink_wait'); }
    } else if (finished === 'gold_place') {
      if (ghostPendingClick) { ghostPendingClick = false; startGhostClip('gold_open'); }
      else if (!isNightClock()) startGhostMorningExit();
      else { ghostWaitT = 0; startGhostClip('gold_wait'); }
    } else if (finished === 'crow_wake') {
      startGhostClip('ghosts_back');
    } else if (finished === 'ghosts_back') {
      restoreGhostWakeHats();
      if (Nest.crow) Nest.crow.sleepImg = null;
      Nest.room.syncTentSleepPos();
      if (ghostPendingClick) {
        ghostPendingClick = false;
        startGhostClip(activeKind === 'new' ? 'pink_open' : 'gold_open');
      } else if (!isNightClock()) {
        startGhostMorningExit();
      } else {
        startGhostClip(activeKind === 'new' ? 'pink_wait' : 'gold_wait');
      }
    } else if (finished === 'fish_wake') {
      commitFishWakeSleep();
      restoreGhostWakeHats();
      if (ghostPendingClick) {
        ghostPendingClick = false;
        ghostFishClickGoal = 'open';
        startGhostClip('fish_wake_click');
      } else if (!isNightClock()) {
        ghostFishClickGoal = 'morning';
        startGhostClip('fish_wake_click');
      } else {
        startGhostClip('fish_wake_sleep');
      }
    } else if (finished === 'fish_wake_click') {
      if (ghostFishClickGoal === 'morning') startGhostMorningExit();
      else startGhostClip(activeKind === 'new' ? 'pink_open' : 'gold_open');
    } else if (finished === 'pink_open') {
      openNewManageUi();
      ghostMorningExit = false;
      startGhostClip(pickGhostExit('pink'));
    } else if (finished === 'gold_open') {
      enterDoneRead();
    } else if (finished === 'gold_close') {
      if (version) Nest.store.set(SEEN_VER_KEY, version);
      startGhostClip(pickGhostExit('gold'));
    } else if (finished === 'pink_out_hankie' || finished === 'pink_out_star') {
      finishGhostOut('pink');
    } else if (finished === 'gold_out_hankie' || finished === 'gold_out_star') {
      finishGhostOut('gold');
    } else {
      abortActive({ animate: true, requeue: false });
    }
  }

  function update(dt) {
    for (let i = ghostVanishes.length - 1; i >= 0; i--) {
      ghostVanishes[i].t += dt;
      if (ghostVanishes[i].t >= ghostVanishes[i].dur) ghostVanishes.splice(i, 1);
    }
    if (leftoverGoldMail) {
      if (Nest.room?.theme !== 'tent') {
        leftoverGoldMail = false;
      } else if (!Nest.crow?.inBed?.() || !Nest.fish?.inBed?.()) {
        leftoverGoldMail = false;
        spawnGhostVanish('mail_gold', 30, 80, 7, 5, false);
      }
    }

    if (ghostMode && phase !== 'idle') {
      updateGhost(dt);
      return;
    }

    if (phase !== 'idle' && (Nest.visitors?.isPresent?.() || Nest.visitors?.isPrepping?.())) {
      abortActive({ animate: true, requeue: true, delay: 2 });
      return;
    }
    if (phase === 'idle') {
      if (queuedDoneVer && Nest.clock >= retryAt) {
        if (canStartGhostNight()) beginGhostPrep('done', queuedDoneVer);
        else if (canStartNow()) beginDonePrep(queuedDoneVer);
      } else if (bootReady && queuedNewVer && Nest.clock >= retryAt) {
        if (canStartGhostNight()) beginGhostPrep('new', queuedNewVer);
        else if (canStartNow()) beginNewPrep(queuedNewVer);
      }
      return;
    }
    if (phase === 'prep' && prep) {
      prep.t += dt;
      if (Nest.hand?.holding || Nest.eggs?.isPlaying?.() || Nest.crow?.state === 'held' || Nest.fish?.state === 'held' || prep.t > 14) {
        abortActive({ animate: true, requeue: true, delay: 4 });
        return;
      }
      if (prep.crowDone && prep.fishDone && !hasPendingVanish()) {
        const nextName = prep.clipName;
        prep = null;
        startClip(nextName);
      }
      return;
    }
    if (phase === 'play' && clip) {
      clip.t += dt;
      const rawIdx = Math.floor(clip.t * clip.fps);
      if (clip.loop && rawIdx >= clip.loop[1]) {
        const span = Math.max(1, clip.loop[1] - clip.loop[0]);
        clip.frame = clip.loop[0] + ((rawIdx - clip.loop[0]) % span);
      } else if (rawIdx >= clip.frames.length) {
        const finished = clip.name;
        if (finished === 'letter_new_open') finishNewOpen();
        else if (finished === 'letter_done_in') { restoreFishHatForDone(); startClip('letter_done_wait'); }
        else if (finished === 'letter_done_open') enterDoneRead();
        else if (finished === 'letter_done_close') finishDoneClose();
        else abortActive({ animate: true, requeue: false });
        return;
      } else {
        clip.frame = rawIdx;
      }
      syncCreaturesToFrame(clip.frames[clip.frame], clip.off);
    }
  }

  function applyBgLight(bgctx) {
    if (!ghostMode || phase !== 'play' || !clip) return;
    const fr = clip.frames[clip.frame];
    if (!fr || !fr.length) return;
    const lights = [];
    let x0 = 120, y0 = 90, x1 = -1, y1 = -1;
    for (const o of fr) {
      if (o[0] !== 'light') continue;
      const br = o[3];
      if (!(br > 0)) continue;
      lights.push(o);
      x0 = Math.min(x0, Math.floor(o[1] - 15));
      x1 = Math.max(x1, Math.ceil(o[1] + 15));
      y0 = Math.min(y0, Math.floor(o[2] - 15));
      y1 = Math.max(y1, Math.ceil(o[2] + 15));
    }
    if (!lights.length) return;
    x0 = Math.max(0, x0);
    y0 = Math.max(0, y0);
    x1 = Math.min(119, x1);
    y1 = Math.min(89, y1);
    if (x1 < x0 || y1 < y0) return;
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const im = bgctx.getImageData(x0, y0, w, h);
    const d = im.data;
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        let f = 0;
        for (let k = 0; k < lights.length; k++) {
          const l = lights[k];
          const dist = Math.hypot(px - l[1], (py - l[2]) * 1.05) / 15;
          if (dist < 1) {
            const fi = l[3] * Math.pow(1 - dist, 1.5);
            f = 1 - (1 - f) * (1 - fi);
          }
        }
        if (f <= 0) continue;
        const idx = ((py - y0) * w + (px - x0)) * 4;
        const g = 1.0625 * f;
        d[idx] = Math.min(255, Math.round(d[idx] * (1 + g * 1.16) + 13.8 * f));
        d[idx + 1] = Math.min(255, Math.round(d[idx + 1] * (1 + g * 1.02) + 12.1 * f));
        d[idx + 2] = Math.min(255, Math.round(d[idx + 2] * (1 + g * 0.82) + 9.8 * f));
      }
    }
    bgctx.putImageData(im, x0, y0);
  }

  function drawScaled(ctx, name, x, y, w, h, flip, alpha = 1) {
    const im = Nest.img[name];
    if (!im || alpha <= 0.01) return;
    const sp = w === im.width && h === im.height ? im : Nest.squash(im, w, h, name);
    ctx.save();
    if (alpha < 0.99) ctx.globalAlpha *= alpha;
    if (flip) {
      ctx.translate(Math.round(x) + w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(sp, 0, Math.round(y));
    } else {
      ctx.drawImage(sp, Math.round(x), Math.round(y));
    }
    ctx.restore();
  }

  function drawLitScaled(ctx, name, x, y, w, h, flip, alpha = 1) {
    const im = Nest.img[name];
    if (!im || alpha <= 0.01) return;
    const sp = w === im.width && h === im.height ? im : Nest.squash(im, w, h, name);
    const id = w === im.width && h === im.height ? name : `${name}_${w}x${h}`;
    if (!flip) {
      Nest.light.drawImage(ctx, id, sp, x, y, alpha);
      return;
    }
    const rx = Math.round(x), ry = Math.round(y);
    const prev = ctx.globalAlpha;
    for (const [look, a] of Nest.room.looks()) {
      const lit = Nest.light.image(id, sp, rx, ry, look);
      ctx.save();
      ctx.globalAlpha = prev * alpha * a;
      ctx.translate(rx + w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(lit, 0, ry);
      ctx.restore();
    }
  }

  function drawGhostVanish(ctx, v) {
    if (v.t < 0.25) {
      const rise = Math.round((v.t / 0.20) * 3);
      const alpha = Math.max(0, 1 - v.t / 0.25);
      drawScaled(ctx, v.img, v.x, v.y - rise, v.w, v.h, v.flip, alpha);
    }
    const offsets = [[-2, 0], [3, -3], [6, -1]];
    for (let k = 0; k < offsets.length; k++) {
      const q = v.t - 0.10 - k * 0.07;
      if (q <= 0 || q >= 0.45) continue;
      const sim = Nest.img[k % 2 ? 'fx_star_gold' : 'fx_star_pale'];
      if (!sim) continue;
      const [dx, dy] = offsets[k];
      ctx.save();
      ctx.globalAlpha = q < 0.30 ? 1 : 0.5;
      ctx.drawImage(sim, Math.round(v.x + dx), Math.round(v.y + dy - Math.round(q * 8)));
      ctx.restore();
    }
  }

  function drawEntry(ctx, o, off, hatDy = 0, bg = null) {
    const [name, rawX, rawY, w, h, flip] = o;
    if (name === 'shadow') return;
    const alpha = o.length >= 7 && typeof o[6] === 'number' ? o[6] : 1;
    if (alpha <= 0.01) return;
    const x = rawX + off.dx;
    const y = rawY + off.dy - hatDy;
    if (name === 'heart') {
      ctx.save();
      if (alpha < 0.99) ctx.globalAlpha *= alpha;
      Nest.fx.miniHeart(ctx, Math.round(x), Math.round(y));
      ctx.restore();
      return;
    }
    if (name === 'nest_front') {
      if (bg && Nest.room?.theme === 'tent') ctx.drawImage(bg, x, y, w, h, x, y, w, h);
      return;
    }
    if (name.startsWith('px:')) {
      ctx.save();
      if (alpha < 0.99) ctx.globalAlpha *= alpha;
      ctx.fillStyle = `#${name.slice(3)}`;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
      ctx.restore();
      return;
    }
    if (LIT_SPRITES.has(name)) {
      drawLitScaled(ctx, name, x, y, w, h, flip, alpha);
      return;
    }
    drawScaled(ctx, name, x, y, w, h, flip, alpha);
    if (isCrowName(name) && Nest.crow?.hat) {
      Nest.hats.drawOnBody(ctx, Nest.crow, Math.round(x + w / 2), Math.round(y), !!flip, name);
    } else if (isFishName(name) && Nest.fish?.hat) {
      Nest.hats.drawOnBody(ctx, Nest.fish, Math.round(x + w / 2), Math.round(y), !!flip, name);
    }
  }

  function drawGhostEntry(ctx, o, bg = null) {
    const name = o[0];
    if (name === 'light') return;
    if (name === 'mask') {
      if (bg) {
        const maskName = o[1] === 'front' ? 'tent_front_mask' : o[1] === 'rim' ? 'tent_rim_mask' : null;
        if (maskName) Nest.room.drawMask(ctx, bg, maskName);
      }
      return;
    }
    if (name === 'shadow') {
      const a = o.length >= 7 && typeof o[6] === 'number' ? o[6] : 0.243;
      if (a > 0.005) {
        ctx.fillStyle = `rgba(20,10,6,${a.toFixed(3)})`;
        ctx.fillRect(Math.round(o[1]), Math.round(o[2]), Math.max(1, Math.round(o[3])), Math.max(1, Math.round(o[4])));
      }
      return;
    }
    const [, x, y, w, h, flip] = o;
    const alpha = o.length >= 7 && typeof o[6] === 'number' ? o[6] : 1;
    if (alpha <= 0.01) return;
    if (name === 'heart') {
      ctx.save();
      if (alpha < 0.99) ctx.globalAlpha *= alpha;
      Nest.fx.miniHeart(ctx, Math.round(x), Math.round(y));
      ctx.restore();
      return;
    }
    if (name.startsWith('px:')) {
      ctx.save();
      if (alpha < 0.99) ctx.globalAlpha *= alpha;
      ctx.fillStyle = `#${name.slice(3)}`;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
      ctx.restore();
      return;
    }
    const drawName = activeKind === 'new' && name === 'mail_gold' ? 'mail_pink' : name;
    drawScaled(ctx, drawName, x, y, w, h, flip, alpha);
    if (isCrowName(drawName) && Nest.crow?.hat) {
      Nest.hats.drawOnBody(ctx, Nest.crow, Math.round(x + w / 2), Math.round(y), !!flip, drawName);
    } else if (isFishName(drawName) && Nest.fish?.hat) {
      Nest.hats.drawOnBody(ctx, Nest.fish, Math.round(x + w / 2), Math.round(y), !!flip, drawName);
    }
  }

  function drawShadow(ctx) {
    if (leftoverGoldMail && Nest.room?.theme === 'tent') {
      ctx.fillStyle = 'rgba(20,10,6,0.310)';
      ctx.fillRect(29, 85, 7, 1);
    }
    if (phase !== 'play' || !clip || ghostMode) return;
    const fr = clip.frames[clip.frame];
    const off = clip.off;
    const inNestFrame = Nest.room?.theme === 'tent' && fr.some((o) => o[0] === 'nest_front');
    for (const o of fr) {
      const [name, rawX, rawY, w, h] = o;
      const x = rawX + off.dx;
      const y = rawY + off.dy;
      if (name === 'shadow') {
        const rawA = o.length >= 7 && typeof o[6] === 'number' ? o[6] : 0.243;
        Nest.drawShadow(ctx, x + w / 2, y, { exact: true, x, w, alpha: Math.min(1, rawA / 0.243) });
        continue;
      }
      const cx = x + w / 2;
      const bot = y + h;
      if (isCrowName(name)) {
        if (bot < 58) continue;
        Nest.drawShadow(ctx, cx, Math.max(80 + off.dy, bot), { lift: Math.max(0, 80 + off.dy - bot) });
      } else if (isFishName(name)) {
        if (bot < 58) continue;
        if (Nest.room?.theme === 'tent' && (inNestFrame || cx < 32)) continue;
        Nest.drawShadow(ctx, cx, Math.max(81 + off.dy, bot), { lift: Math.max(0, 81 + off.dy - bot) });
      }
    }
  }

  function draw(ctx, bg = null) {
    if (phase !== 'play' || !clip) return false;
    const fr = clip.frames[clip.frame];
    if (ghostMode) {
      for (const o of fr) {
        const cy = clipYFor(clip.data, clip.frame, o[0]);
        if (cy !== null) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, 120, cy);
          ctx.clip();
          drawGhostEntry(ctx, o, bg);
          ctx.restore();
        } else {
          drawGhostEntry(ctx, o, bg);
        }
      }
      return true;
    }
    const off = clip.off;
    for (const o of fr) {
      if (o[0] === 'shadow') continue;
      const cy = clipYFor(clip.data, clip.frame, o[0]);
      const hatDy = Nest.hats?.emoLift?.(fr, o, clip.frame, clip.frames) || 0;
      if (cy !== null) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, 120, cy + off.dy);
        ctx.clip();
        drawEntry(ctx, o, off, hatDy, bg);
        ctx.restore();
      } else {
        drawEntry(ctx, o, off, hatDy, bg);
      }
    }
    return true;
  }

  function collectLayers(layers, ctx, bg = null) {
    if (phase === 'play' && clip) {
      layers.push({ y: 79.7, draw: () => draw(ctx, bg) });
    }
    if (leftoverGoldMail && Nest.room?.theme === 'tent') {
      layers.push({ y: 85, draw: () => drawScaled(ctx, 'mail_gold', 30, 80, 7, 5, false) });
    }
    for (const v of ghostVanishes) {
      layers.push({ y: v.y + v.h + 0.2, draw: () => drawGhostVanish(ctx, v) });
    }
  }

  const hidesCreatures = () => {
    if (phase !== 'play' || !clip) return false;
    return !ghostMode || GHOST_MASK_CLIPS.has(clip.name);
  };
  const isGhostMaskActive = () => ghostMode && phase === 'play' && !!clip && GHOST_MASK_CLIPS.has(clip.name);
  const blocksNightWake = () => ghostMode && phase === 'play' && !!clip && GHOST_WAKE_BLOCK_CLIPS.has(clip.name);

  const desk = window.desk;
  if (desk && desk.getVersion) {
    desk.getVersion().then((v) => {
      checkBootDone(v);
      bootReady = true;
    }).catch(() => {
      bootReady = true;
    });
  } else {
    const verEl = document.getElementById('mVer');
    checkBootDone(verEl ? verEl.textContent : '');
    bootReady = true;
  }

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

  window.addEventListener('beforeunload', () => {
    restoreFishHatForDone();
    restoreGhostWakeHats();
  });

  Nest.updateLetter = {
    start,
    startDone,
    openLetter,
    hitLetter,
    cancel,
    onRoomLeave,
    onRoomEnter,
    isActive: () => phase !== 'idle',
    isPlaying: () => phase === 'play',
    isPrepping: () => phase === 'prep',
    hidesCreatures,
    isGhostMaskActive,
    blocksNightWake,
    phase: () => phase,
    update,
    applyBgLight,
    drawShadow,
    draw,
    collectLayers,
    demo: {
      checkBootDone,
      advanceDoneNote,
      clearDone() {
        queuedDoneVer = '';
        if (activeKind === 'done') abortActive({ animate: false, requeue: false });
      },
      triggerGhostWake(who) {
        if (!ghostMode || phase !== 'play' || !clip) return false;
        if (clip.name !== 'pink_wait' && clip.name !== 'gold_wait') return false;
        if (!Nest.room.isCrowOuterActive() || Nest.room.isBedFightSleepActive()) return false;
        return startGhostWake(who === 'fish' ? 'fish' : 'crow');
      },
      resetGhostNight() {
        ghostWakeNight = null;
        ghostWakeRolled = false;
        ghostWaitT = 0;
        leftoverGoldMail = false;
        ghostVanishes.length = 0;
        retryAt = 0;
      },
      setFrame(idx) {
        if (!clip) return;
        clip.frame = clamp(idx, 0, clip.frames.length - 1);
        clip.t = clip.frame / clip.fps;
        if (ghostMode) {
          if (GHOST_MASK_CLIPS.has(clip.name)) syncGhostCreaturesToFrame(clip.frames[clip.frame]);
        } else {
          syncCreaturesToFrame(clip.frames[clip.frame], clip.off);
        }
      },
      state: () => ({
        phase,
        activeKind,
        ghostMode,
        version,
        queuedNewVer,
        queuedDoneVer,
        bootReady,
        clip: clip ? { name: clip.name, frame: clip.frame, off: clip.off } : null,
        prep: prep ? { kind: prep.kind, ghost: !!prep.ghost, crowDone: prep.crowDone, fishDone: prep.fishDone } : null,
        canClick: canClickLetter(),
        hidesCreatures: hidesCreatures(),
        blocksNightWake: blocksNightWake(),
        ghostPendingClick,
        ghostMorningExit,
        ghostWaitT,
        ghostWakeRolled,
        ghostWakeNight,
        ghostFishClickGoal,
        leftoverGoldMail,
        ghostVanishCount: ghostVanishes.length,
        doneLines: doneLines.slice(),
        doneLineIdx,
        doneNoteOpen,
        stowedGramo,
        stowedProps: stowedProps.slice(),
      }),
    },
  };
})();
