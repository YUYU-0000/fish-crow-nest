// 屋里爱心互动（送爱心，睡着冒爱心），后续相机和本子共用这套演播。
(() => {
  const { rnd, clamp } = Nest;
  const D = () => Nest.ROOM_SHOW_DATA;
  const isCrowName = (n) => n === 'crow' || n.startsWith('crow_');
  const isFishName = (n) => n === 'fish' || n.startsWith('fish_');
  const isHeartName = (n) => n === 'heart' || n === 'heart_small' || n === 'heart_dot';

  const SLEEP_HEART_MAX = 2;
  const SLEEP_HEART_FIRST = [30, 90];
  const SLEEP_HEART_GAP = [140, 260];

  let clip = null;
  let sleepClip = null;
  let sleepHeartDay = null;
  let sleepHeartCount = 0;
  let sleepHeartTimer = -1;

  const nightKey = () => new Date(Date.now() - 12 * 3600 * 1000).toDateString() + (Nest.fakeDay || '');

  function isAnniversary() {
    const now = new Date();
    return now.getMonth() === 9 && now.getDate() === 15;
  }

  function findInFrame(fr, pred) {
    return (fr || []).find((o) => pred(o[0])) || null;
  }

  function boxClipY(clipName, frameIdx, objName) {
    const list = D()?.boxClips?.[clipName];
    if (!list) return null;
    for (const r of list) {
      if (frameIdx >= r.from && frameIdx <= r.to) {
        if (r.name ? objName === r.name : objName.startsWith(r.prefix)) return r.clipY;
      }
    }
    return null;
  }

  function heartGiftSpotBlocked() {
    if (!Nest.crow || !Nest.fish) return true;
    if (clip || Nest.visitors?.isClipPlaying?.() || Nest.visitors?.isPrepping?.()) return true;
    if (Nest.eggs?.isPlaying?.() || Nest.updateLetter?.isActive?.()) return true;
    for (const c of Nest.creatures) {
      if (c.state === 'held' || c.inBed() || c.inNest() || Nest.life?.sleepy?.(c)) return true;
    }
    if (Nest.visitors?.isBlockedRange?.(50, 62) || Nest.visitors?.isBlockedRange?.(76, 92)) return true;
    const g = Nest.gramo;
    if (g && g.isVisualPlaced?.() && g.item.state === 'rest') {
      const gx0 = g.item.x, gx1 = g.item.x + 20;
      if ((gx1 > 50 && gx0 < 62) || (gx1 > 76 && gx0 < 92)) return true;
    }
    for (const p of Nest.props?.items || []) {
      if (p.on !== 'floor') continue;
      const px0 = p.x, px1 = p.x + p.w;
      if ((px1 > 50 && px0 < 62) || (px1 > 76 && px0 < 92)) return true;
    }
    return false;
  }

  function heartGiftBlocked() {
    if (heartGiftSpotBlocked()) return true;
    for (const c of Nest.creatures) {
      if (!c.isFree()) return true;
    }
    return false;
  }

  function syncCreaturesToFrame(fr) {
    if (!fr) return;
    const cf = findInFrame(fr, isCrowName);
    const ff = findInFrame(fr, isFishName);
    if (cf && Nest.crow && Nest.crow.state !== 'held') {
      Nest.crow.x = cf[1] + cf[3] / 2;
      Nest.crow.y = cf[2] + cf[4];
      Nest.crow.face = cf[5] ? -1 : 1;
      Nest.crow.pose = { roomShow: true, img: cf[0], floor: cf[2] + cf[4] >= 70 };
    }
    if (ff && Nest.fish && Nest.fish.state !== 'held') {
      Nest.fish.x = ff[1] + ff[3] / 2;
      Nest.fish.y = ff[2] + ff[4];
      Nest.fish.face = ff[5] ? 1 : -1;
      Nest.fish.pose = { roomShow: true, img: ff[0], floor: ff[2] + ff[4] >= 70 };
    }
  }

  function releaseCreatures(lastFr, skipWho = null) {
    const cf = findInFrame(lastFr, isCrowName);
    const ff = findInFrame(lastFr, isFishName);
    if (skipWho) { skipWho.pose = null; skipWho.act = null; }
    if (Nest.crow && Nest.crow !== skipWho && Nest.crow.state !== 'held') {
      Nest.crow.setState('idle');
      Nest.crow.pose = null;
      Nest.crow.act = null;
      Nest.crow.x = clamp(cf ? Math.round(cf[1] + cf[3] / 2) : Nest.crow.x, Nest.crow.xMin, Nest.crow.xMax);
      Nest.crow.y = Nest.crow.floor;
      Nest.crow.face = cf ? (cf[5] ? -1 : 1) : Nest.crow.face;
      Nest.crow.sq = Nest.crow.sqv = 0;
      Nest.crow.idle(rnd(1.2, 2.6));
    }
    if (Nest.fish && Nest.fish !== skipWho && Nest.fish.state !== 'held') {
      Nest.fish.setState('idle');
      Nest.fish.pose = null;
      Nest.fish.act = null;
      Nest.fish.x = clamp(ff ? Math.round(ff[1] + ff[3] / 2) : Nest.fish.x, Nest.fish.xMin, Nest.fish.xMax);
      Nest.fish.y = Nest.fish.floor;
      Nest.fish.face = ff ? (ff[5] ? 1 : -1) : Nest.fish.face;
      Nest.fish.sq = Nest.fish.sqv = 0;
      Nest.fish.idle(rnd(1.2, 2.6));
    }
  }

  function startClip(name, opts = null) {
    const cdata = D()?.clips?.[name];
    if (!cdata) return false;
    if (Nest.crow && Nest.crow.state !== 'held') {
      Nest.crow.clearActive(false);
      Nest.crow.play({ dur: 9999, step() {}, pose: { roomShow: true, floor: true } });
    }
    if (Nest.fish && Nest.fish.state !== 'held') {
      Nest.fish.clearActive(false);
      Nest.fish.play({ dur: 9999, step() {}, pose: { roomShow: true, floor: true } });
    }
    clip = {
      name,
      fps: cdata.fps,
      frames: cdata.frames,
      t: 0,
      frame: 0,
      opts: opts || {},
    };
    syncCreaturesToFrame(cdata.frames[0]);
    return true;
  }

  function finishClip() {
    const c = clip;
    if (!c) return;
    const lastFr = c.frames[c.frames.length - 1];
    clip = null;
    releaseCreatures(lastFr);
    if (c.name === 'heart_gift') Nest.spendEnergy?.([Nest.crow, Nest.fish], 1);
  }

  function cancelClip(skipWho = null) {
    if (!clip) return;
    const fr = clip.frames[Math.min(clip.frame, clip.frames.length - 1)];
    clip = null;
    releaseCreatures(fr, skipWho);
  }

  function tryHeartGift(force = false) {
    if (heartGiftBlocked()) return false;
    if (!force && !isAnniversary() && Math.random() >= 0.1) return false;
    const c = Nest.crow, f = Nest.fish;
    Nest.meet.gather(58, 84, (cOk, fOk) => {
      if (!cOk() || !fOk() || heartGiftSpotBlocked()) {
        if (cOk()) c.idle();
        if (fOk()) f.idle();
        return;
      }
      startClip('heart_gift');
    });
    return true;
  }

  function sleepHeartOffset() {
    const cur = Nest.place?.nest?.squeezeHeart;
    const ref = Nest.placeOf('tent')?.nest?.squeezeHeart;
    if (!cur || !ref) return { dx: 0, dy: 0 };
    return { dx: cur.x - ref.x, dy: cur.y - ref.y };
  }

  function startHeartSleep() {
    const cdata = D()?.clips?.heart_sleep;
    if (!cdata) return false;
    const dk = nightKey();
    if (sleepHeartDay !== dk) { sleepHeartDay = dk; sleepHeartCount = 0; }
    sleepHeartCount++;
    sleepClip = { fps: cdata.fps, frames: cdata.frames, t: 0, frame: 0 };
    return true;
  }

  function updateSleepHeart(dt) {
    const bothAsleep = !!Nest.crow?.asleepInNest?.() && !!Nest.fish?.asleepInNest?.() && Nest.hasPlace('nest');
    if (sleepClip) {
      if (!bothAsleep) { sleepClip = null; return; }
      sleepClip.t += dt;
      const target = Math.floor(sleepClip.t * sleepClip.fps);
      if (target >= sleepClip.frames.length) { sleepClip = null; return; }
      sleepClip.frame = target;
      return;
    }
    if (!bothAsleep || clip || Nest.visitors?.isClipPlaying?.()) {
      sleepHeartTimer = -1;
      return;
    }
    const dk = nightKey();
    if (sleepHeartDay !== dk) { sleepHeartDay = dk; sleepHeartCount = 0; }
    if (sleepHeartCount >= SLEEP_HEART_MAX) return;
    if (sleepHeartTimer < 0) {
      sleepHeartTimer = rnd(...(sleepHeartCount === 0 ? SLEEP_HEART_FIRST : SLEEP_HEART_GAP));
    }
    sleepHeartTimer -= dt * (Nest.simScale || 1);
    if (sleepHeartTimer <= 0) {
      sleepHeartTimer = rnd(...SLEEP_HEART_GAP);
      startHeartSleep();
    }
  }

  Nest.onDrop((who, isPickUp) => {
    if (isPickUp && clip) cancelClip(who);
    if (isPickUp && sleepClip) sleepClip = null;
  });

  function update(dt) {
    updateSleepHeart(dt);
    if (!clip) return;
    clip.t += dt;
    const target = Math.floor(clip.t * clip.fps);
    if (target >= clip.frames.length) {
      finishClip();
      return;
    }
    clip.frame = target;
    syncCreaturesToFrame(clip.frames[clip.frame]);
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

  function drawEntry(ctx, o, dy = 0, bg = null) {
    const [name, x, rawY, w, h, flip] = o;
    const alpha = o.length >= 7 && typeof o[6] === 'number' ? o[6] : 1;
    if (alpha <= 0.01) return;
    const y = rawY + dy;
    if (name === 'heart') {
      ctx.save();
      if (alpha < 0.99) ctx.globalAlpha *= alpha;
      Nest.fx.miniHeart(ctx, Math.round(x), Math.round(y));
      ctx.restore();
      return;
    }
    if (name === 'nest_front') {
      if (bg) ctx.drawImage(bg, x, y, w, h, x, y, w, h);
      return;
    }
    if (name === 'shadow') {
      Nest.drawShadow(ctx, x + w / 2, y, { half: Math.max(2, Math.round(w / 2)), alpha: Math.min(1, alpha / 0.294) });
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
    drawScaled(ctx, name, x, y, w, h, flip, alpha);
    if (isCrowName(name) && Nest.crow?.hat) {
      Nest.hats.drawOnBody(ctx, Nest.crow, Math.round(x + w / 2), Math.round(y), !!flip, name);
    } else if (isFishName(name) && Nest.fish?.hat) {
      Nest.hats.drawOnBody(ctx, Nest.fish, Math.round(x + w / 2), Math.round(y), !!flip, name);
    }
  }

  function drawShadow(ctx) {
    if (!clip) return;
    const fr = clip.frames[clip.frame];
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
      }
    }
  }

  function drawClip(ctx, bg = null) {
    if (!clip) return;
    const fr = clip.frames[clip.frame];
    const emoOpts = clip.name === 'heart_gift' ? { skipHeart: true } : null;
    for (const o of fr) {
      const cy = boxClipY(clip.name, clip.frame, o[0]);
      const hatDy = Nest.hats?.emoLift?.(fr, o, clip.frame, clip.frames, null, emoOpts) || 0;
      if (cy !== null) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, 120, cy);
        ctx.clip();
        drawEntry(ctx, o, -hatDy, bg);
        ctx.restore();
      } else {
        drawEntry(ctx, o, -hatDy, bg);
      }
    }
  }

  function collectLayers(layers, ctx, bg = null) {
    if (!clip) return;
    layers.push({ y: 79.6, draw: () => drawClip(ctx, bg) });
  }

  function drawFront(ctx) {
    if (!sleepClip) return;
    const fr = sleepClip.frames[sleepClip.frame];
    const off = sleepHeartOffset();
    for (const o of fr) {
      if (isHeartName(o[0])) {
        if (o[0] === 'heart') Nest.fx.miniHeart(ctx, Math.round(o[1] + off.dx), Math.round(o[2] + off.dy));
        else drawScaled(ctx, o[0], o[1] + off.dx, o[2] + off.dy, o[3], o[4], o[5]);
      }
    }
  }

  function onRoomLeave() {
    sleepClip = null;
    sleepHeartTimer = -1;
    if (clip) cancelClip();
  }

  window.addEventListener('beforeunload', onRoomLeave);

  Nest.roomShows = {
    update,
    drawBack: () => {},
    drawShadow,
    collectLayers,
    drawFront,
    click: () => false,
    isHotspot: () => false,
    isClipPlaying: () => !!clip,
    tryHeartGift,
    onRoomLeave,
    demo: {
      playHeartGift: () => startClip('heart_gift'),
      playHeartSleep: () => startHeartSleep(),
      setFrame(idx) {
        if (!clip) return;
        clip.frame = clamp(idx, 0, clip.frames.length - 1);
        clip.t = clip.frame / clip.fps;
        syncCreaturesToFrame(clip.frames[clip.frame]);
      },
      resetSleepCount() { sleepHeartCount = 0; sleepHeartDay = null; sleepHeartTimer = -1; },
      state: () => ({
        clip: clip ? { name: clip.name, frame: clip.frame } : null,
        sleepClip: sleepClip ? { frame: sleepClip.frame } : null,
        sleepHeartCount,
        isAnniversary: isAnniversary(),
      }),
    },
  };
})();
