// 新版本来信的逐帧屋里演播，等点信后播完开信动画再打开管理页并出底部提示条。
(() => {
  const { rnd, clamp } = Nest;
  const D = () => Nest.LETTER_DATA;
  const isCrowName = (n) => n === 'crow' || n.startsWith('crow_');
  const isFishName = (n) => n === 'fish' || n.startsWith('fish_');
  const LIT_SPRITES = new Set([
    'mail_pink', 'mail_pink_p', 'mail_pink_o0', 'mail_pink_o1',
    'mail_gold', 'mail_gold_p', 'mail_gold_o0', 'mail_gold_o1',
    'mail_open', 'mail_roll_0', 'mail_roll_1', 'mail_roll_2', 'mail_roll_3', 'mail_roll_4',
    'mail_heart', 'mail_heart_2', 'mail_heart_3', 'mail_heart_4', 'mail_text',
  ]);
  const NOTE_NEW_TEXT = '小窝有新版本啦，点现在更新就行，点这关掉。';

  let phase = 'idle';
  let activeKind = null;
  let version = '';
  let queuedNewVer = '';
  let retryAt = 0;
  let prep = null;
  let clip = null;
  let stowedGramo = false;
  let stowedProps = [];

  function roomOffset() {
    return Nest.room?.theme === 'tent' ? { dx: 0, dy: 0 } : { dx: -3, dy: 0 };
  }

  function findInFrame(fr, pred) {
    return (fr || []).find((o) => pred(o[0])) || null;
  }

  function clipYFor(cdata, frameIdx, name) {
    const list = cdata?.clips;
    if (!list || !list.length) return null;
    for (const r of list) {
      if (frameIdx >= r.from && frameIdx <= r.to && r.name === name) return r.clipY;
    }
    return null;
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

  function releaseCreatures(lastFr, off, skipWho = null) {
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
      Nest.fish.setState('idle');
      Nest.fish.pose = null;
      Nest.fish.act = null;
      Nest.fish.x = clamp(ff ? Math.round(ff[1] + off.dx + ff[3] / 2) : Nest.fish.x, Nest.fish.xMin, Nest.fish.xMax);
      Nest.fish.y = Nest.fish.floor;
      Nest.fish.face = ff ? (ff[5] ? 1 : -1) : Nest.fish.face;
      Nest.fish.sq = Nest.fish.sqv = 0;
      Nest.fish.idle(rnd(1.2, 2.6));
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
    };
    phase = 'play';
    syncCreaturesToFrame(cdata.frames[0], off);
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
    phase = 'prep';
    stowRoomItems(38 + off.dx, 100 + off.dx, true);

    prep = {
      kind: 'new',
      clipName: 'letter_new_in',
      crowTx,
      crowFace,
      fishTx,
      fishFace,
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

  function start(ver, opts = null) {
    const clean = String(ver || '').replace(/^v/i, '').trim();
    if (!clean) return;
    Nest.manageUi?.setPendingUpdate?.(clean);
    if (phase !== 'idle' && activeKind === 'new' && version === clean) return;
    if (opts && opts.immediate) {
      queuedNewVer = '';
      version = clean;
      activeKind = 'new';
      prep = null;
      const off = roomOffset();
      stowRoomItems(38 + off.dx, 100 + off.dx, false);
      startClip('letter_new_in');
      return;
    }
    queuedNewVer = clean;
    if (phase === 'idle' && Nest.clock >= retryAt && canStartNow()) beginNewPrep(clean);
  }

  function canClickNewLetter() {
    return phase === 'play' && activeKind === 'new' && clip?.name === 'letter_new_in' && clip.frame >= (clip.loop ? clip.loop[0] : 220);
  }

  function hitLetter(rx, ry) {
    if (!canClickNewLetter()) return false;
    const off = clip.off;
    const x0 = 62 + off.dx;
    const y0 = 77 + off.dy;
    return rx >= x0 - 4 && rx <= x0 + 11 && ry >= y0 - 4 && ry <= y0 + 8;
  }

  function openLetter() {
    if (!canClickNewLetter()) return false;
    startClip('letter_new_open');
    return true;
  }

  function finishNewOpen() {
    const c = clip;
    const lastFr = c ? c.frames[c.frames.length - 1] : null;
    const off = c ? c.off : roomOffset();
    clip = null;
    phase = 'idle';
    activeKind = null;
    releaseCreatures(lastFr, off);
    restoreRoomItems(true);
    Nest.room.setCabinet(true);
    Nest.ui.applySidebar(true, true, false);
    Nest.manageUi?.openForUpdate?.(version);
    Nest.ui.showNote(NOTE_NEW_TEXT, 0);
  }

  function abortActive({ skipWho = null, animate = true, requeue = false, delay = 0 } = {}) {
    if (phase === 'idle') return;
    const wasKind = activeKind;
    const wasVer = version;
    const wasWaiting = prep !== null || clip?.name === 'letter_new_in';
    const fr = clip ? clip.frames[Math.min(clip.frame, clip.frames.length - 1)] : null;
    const off = clip ? clip.off : roomOffset();
    prep = null;
    clip = null;
    phase = 'idle';
    activeKind = null;
    releaseCreatures(fr, off, skipWho);
    restoreRoomItems(animate);
    if (requeue && wasKind === 'new' && wasWaiting && wasVer) {
      queuedNewVer = wasVer;
      if (delay > 0) retryAt = Nest.clock + delay;
    }
  }

  function cancel() {
    queuedNewVer = '';
    if (activeKind === 'new') abortActive({ animate: true, requeue: false });
  }

  function onRoomLeave() {
    if (phase !== 'idle') abortActive({ animate: false, requeue: true });
  }

  function onRoomEnter() {
    retryAt = Math.max(retryAt, Nest.clock + 0.8);
  }

  Nest.onDrop((who, isPickUp) => {
    if (isPickUp && phase !== 'idle') abortActive({ skipWho: who, animate: true, requeue: true, delay: 8 });
  });

  function update(dt) {
    if (phase !== 'idle' && Nest.visitors?.isPresent?.()) {
      abortActive({ animate: true, requeue: true, delay: 2 });
      return;
    }
    if (phase === 'idle') {
      if (queuedNewVer && Nest.clock >= retryAt && canStartNow()) beginNewPrep(queuedNewVer);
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
        if (clip.name === 'letter_new_open') finishNewOpen();
        else abortActive({ animate: true, requeue: false });
        return;
      } else {
        clip.frame = rawIdx;
      }
      syncCreaturesToFrame(clip.frames[clip.frame], clip.off);
    }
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

  function drawShadow(ctx) {
    if (phase !== 'play' || !clip) return;
    const fr = clip.frames[clip.frame];
    const off = clip.off;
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
        if (Nest.room?.theme === 'tent' && cx < 36) continue;
        Nest.drawShadow(ctx, cx, Math.max(81 + off.dy, bot), { lift: Math.max(0, 81 + off.dy - bot) });
      }
    }
  }

  function draw(ctx, bg = null) {
    if (phase !== 'play' || !clip) return false;
    const fr = clip.frames[clip.frame];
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
    cancel,
    onRoomLeave,
    onRoomEnter,
    isActive: () => phase !== 'idle',
    isPlaying: () => phase === 'play',
    isPrepping: () => phase === 'prep',
    phase: () => phase,
    update,
    drawShadow,
    draw,
    demo: {
      setFrame(idx) {
        if (!clip) return;
        clip.frame = clamp(idx, 0, clip.frames.length - 1);
        clip.t = clip.frame / clip.fps;
        syncCreaturesToFrame(clip.frames[clip.frame], clip.off);
      },
      state: () => ({
        phase,
        activeKind,
        version,
        queuedNewVer,
        clip: clip ? { name: clip.name, frame: clip.frame, off: clip.off } : null,
        prep: prep ? { kind: prep.kind, crowDone: prep.crowDone, fishDone: prep.fishDone } : null,
        canClick: canClickNewLetter(),
        stowedGramo,
        stowedProps: stowedProps.slice(),
      }),
    },
  };
})();
