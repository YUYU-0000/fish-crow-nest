(() => {
  const { rnd, chance, clamp } = Nest;
  const P = () => Nest.place;
  const gp = () => P().gramo;
  const seq = (...a) => Nest.acts.seq(...a);

  const SAVE_KEY = 'nest.gramo';
  const W = 22, H = 24;
  const SPOTS = [4, 5, 6, 7, 10, 12, 13, 14];

  const initHome = gp().home;
  const item = {
    id: 'gramo',
    w: W,
    h: H,
    x: initHome.x,
    y: initHome.y,
    vx: 0,
    vy: 0,
    state: 'rest',
    hop: 0,
    bounces: 0,
    ox: 0,
    ovx: 0,
    oy: 0,
    ovy: 0,
    ax: null,
    ay: null,
    avx: 0,
    avy: 0,
    floorY: initHome.y + H,
    dropAnim: null,
    bottom() { return this.y + this.h; },
  };

  let placed = true;
  let visualPlaced = true;
  let letterHidden = false;
  let panelOpen = false;
  let openSnap = null;
  let playing = false;
  let autoPlay = false;
  let playT = 0;
  let noteT = 0;
  let frames = null;
  let beatFrames = null;
  let listenCoolUntil = 25;
  const listeners = new Set();
  const vanishes = [];

  const roomKey = (theme = Nest.room?.theme || 'home') => (theme === 'home' ? SAVE_KEY : `${SAVE_KEY}.${theme}`);

  function clampFloor(g = gp()) {
    item.x = clamp(Math.round(item.x), g.xMin, g.xMax);
    item.y = clamp(Math.round(item.y), g.floorMin - H, g.floorMax - H);
  }

  function still() {
    item.ox = item.ovx = item.oy = item.ovy = 0;
    item.ax = null;
    item.bounces = 0;
  }

  function save(theme = Nest.room?.theme || 'home') {
    Nest.store.set(roomKey(theme), {
      x: Math.round(item.x),
      y: Math.round(item.y),
      placed,
    });
  }

  function saveRoom(theme = Nest.room?.theme || 'home') {
    stopListeners(false);
    vanishes.length = 0;
    letterHidden = false;
    item.dropAnim = null;
    item.state = 'rest';
    still();
    clampFloor(Nest.placeOf(theme).gramo);
    save(theme);
  }

  function loadRoom(theme = Nest.room?.theme || 'home') {
    stopListeners(false);
    vanishes.length = 0;
    letterHidden = false;
    item.dropAnim = null;
    item.state = 'rest';
    still();
    const g = Nest.placeOf(theme).gramo;
    placed = true;
    item.x = g.home.x;
    item.y = g.home.y;
    const raw = Nest.store.get(roomKey(theme), null);
    if (raw && typeof raw === 'object') {
      if (typeof raw.placed === 'boolean') placed = raw.placed;
      if (Number.isFinite(+raw.x) && Number.isFinite(+raw.y)) {
        item.x = +raw.x;
        item.y = +raw.y;
      }
    }
    clampFloor(g);
    item.floorY = item.y + H;
    visualPlaced = placed;
  }

  loadRoom(Nest.room?.theme || 'home');

  function ensureFrames() {
    if (frames) return frames;
    const base = Nest.img.gramophone;
    if (!base) return null;
    frames = [];
    for (let s = 0; s < SPOTS.length; s++) {
      const cv = document.createElement('canvas');
      cv.width = base.width;
      cv.height = base.height;
      const g = cv.getContext('2d');
      g.drawImage(base, 0, 0);
      for (const x of SPOTS) {
        g.fillStyle = '#2a2430';
        g.fillRect(x, 14, 1, 1);
      }
      g.fillStyle = '#4a4250';
      g.fillRect(SPOTS[s], 14, 1, 1);
      frames.push(cv);
    }
    return frames;
  }

  function ensureBeatFrames() {
    if (beatFrames) return beatFrames;
    const base = ensureFrames();
    if (!base) return null;
    beatFrames = base.map((im) => {
      const cv = document.createElement('canvas');
      cv.width = im.width;
      cv.height = im.height;
      const g = cv.getContext('2d');
      g.drawImage(im, 0, 0, W, 10, 0, 1, W, 10);
      g.drawImage(im, 0, 11, W, 13, 0, 11, W, 13);
      return cv;
    });
    return beatFrames;
  }

  function frameInfo(step = 0, beat = false) {
    const list = beat ? ensureBeatFrames() : ensureFrames();
    if (!list) return { im: Nest.img.gramophone, id: 'gramo_0_0' };
    const idx = ((Math.floor(step) % list.length) + list.length) % list.length;
    return { im: list[idx], id: `gramo_${idx}_${beat ? 1 : 0}` };
  }

  function frame(step = 0, beat = false) {
    return frameInfo(step, beat).im;
  }

  const isPlaced = () => placed;
  const isVisualPlaced = () => visualPlaced;
  const isAvailable = () => placed && visualPlaced && item.state === 'rest';

  function setPlaying(on) {
    playing = !!on && visualPlaced;
    if (playing) noteT = 0.2;
    else autoPlay = false;
  }

  function stopListeners(interruptCreatures = true) {
    listeners.clear();
    playing = false;
    autoPlay = false;
    if (!interruptCreatures || !Nest.creatures) return;
    for (const c of Nest.creatures) {
      if (c.busyWith(item)) c.interrupt();
    }
  }

  function applyVisual(on) {
    visualPlaced = on;
    if (!on) {
      if (Nest.hand?.holding === handle) Nest.hand.holding = null;
      stopListeners(true);
      item.state = 'rest';
      item.dropAnim = null;
      still();
      vanishes.push({ x: item.x, y: item.y, t: 0, dur: 0.72 });
      return;
    }
    item.state = 'rest';
    still();
    clampFloor();
    item.dropAnim = { t: 0, dur: 0.60 };
    save();
  }

  function beginPanel() {
    openSnap = placed;
    panelOpen = true;
  }

  function endPanel() {
    if (!panelOpen) return;
    panelOpen = false;
    const was = openSnap;
    openSnap = null;
    if (was !== placed && !letterHidden) applyVisual(placed);
  }

  function setPlaced(on) {
    const next = !!on;
    if (placed === next) return placed;
    placed = next;
    save();
    if (!next) stopListeners(true);
    if (!panelOpen && !letterHidden) applyVisual(next);
    return placed;
  }

  function setLetterHidden(on, animate = true) {
    const next = !!on;
    if (letterHidden === next) return;
    letterHidden = next;
    if (next) {
      if (!visualPlaced) return;
      if (Nest.hand?.holding === handle) Nest.hand.holding = null;
      stopListeners(true);
      visualPlaced = false;
      item.state = 'rest';
      item.dropAnim = null;
      still();
      if (animate) vanishes.push({ x: item.x, y: item.y, t: 0, dur: 0.72 });
      return;
    }
    if (!panelOpen && placed && !visualPlaced) {
      visualPlaced = true;
      item.state = 'rest';
      still();
      clampFloor();
      item.dropAnim = animate ? { t: 0, dur: 0.60 } : null;
    }
  }

  function follow(x, y, dt) {
    if (item.ax === null || dt <= 0) { item.ax = x; item.ay = y; item.avx = item.avy = 0; }
    const vx = (x - item.ax) / Math.max(dt, 1e-3);
    const vy = (y - item.ay) / Math.max(dt, 1e-3);
    const fx = -(vx - item.avx) * 0.62;
    const fy = -(vy - item.avy) * 0.62;
    item.ax = x; item.ay = y; item.avx = vx; item.avy = vy;
    item.ovx += (-140 * item.ox - 9 * item.ovx + fx) * dt;
    item.ox = clamp(item.ox + item.ovx * dt, -2, 2);
    item.ovy += (-140 * item.oy - 9 * item.ovy + fy) * dt;
    item.oy = clamp(item.oy + item.ovy * dt, -1.8, 2.2);
    const g = gp();
    item.x = clamp(x - 10, g.xMin, g.xMax);
    item.y = clamp(y - 12, g.ceil, g.floorMax - H);
  }

  function relax(dt) {
    if (!item.oy && !item.ovy) return;
    item.ovy += (-120 * item.oy - 14 * item.ovy) * dt;
    item.oy = clamp(item.oy + item.ovy * dt, -0.3, 1.4);
    if (Math.abs(item.oy) < 0.03 && Math.abs(item.ovy) < 0.2) item.oy = item.ovy = 0;
  }

  const handle = {
    hit(x, y) {
      if (!visualPlaced || item.state !== 'rest' || Nest.visitors?.hidesGramo?.() || Nest.visitors?.locksGramo?.()) return false;
      return x >= item.x + 1 && x <= item.x + 19 && y >= item.y && y <= item.y + H;
    },
    center() {
      return { x: item.x + 10, y: item.y + 12 };
    },
    pickUp() {
      stopListeners(true);
      item.state = 'held';
      item.hop = 0;
      item.dropAnim = null;
      still();
    },
    throwAt(x, yTop, vx, vy) {
      const g = gp();
      item.x = clamp(item.x + item.ox, g.xMin, g.xMax);
      item.y = clamp(item.y + item.oy, g.ceil, g.floorMax - H);
      still();
      item.state = 'fall';
      item.vx = clamp(vx * 0.45, -75, 75);
      item.vy = clamp(vy * 0.40, -85, 85);
      item.floorY = clamp(Math.round(item.bottom()), g.floorMin, g.floorMax);
    },
    poke() {
      if (playing) {
        playing = false;
        autoPlay = false;
      } else {
        autoPlay = false;
        setPlaying(true);
      }
      item.hop = 0.10;
    },
  };

  function canListen(c) {
    if (!c || !isAvailable()) return false;
    if (!c.isFree() || c.carrying || c.inBed() || c.napping) return false;
    if (Nest.life.sleepy(c) || c.dozy()) return false;
    if (Nest.feed?.isHungry?.(c)) return false;
    if (Nest.eggs?.isPlaying?.() || Nest.updateLetter?.isActive?.()) return false;
    return true;
  }

  function standXFor(c) {
    const rx = item.x + 29;
    const lx = item.x - 9;
    const hasVis = !!Nest.visitors?.stayZone?.();
    const blocked = (x) => hasVis && !!Nest.visitors?.isBlockedX?.(x);
    const okR = rx >= c.xMin && rx <= c.xMax && !blocked(rx);
    const okL = lx >= c.xMin && lx <= c.xMax && !blocked(lx);
    if (okR && okL) return Math.abs(c.x - lx) < Math.abs(c.x - rx) ? lx : rx;
    if (okR) return rx;
    if (okL) return lx;
    if (hasVis) return null;
    return clamp(rx, c.xMin, c.xMax);
  }

  function startListen(c) {
    if (!canListen(c) || listeners.size > 0) return false;
    const tx = standXFor(c);
    if (tx === null) return false;
    listenCoolUntil = Nest.clock + rnd(65, 120);
    c.claim(item);
    c.goTo(tx, () => {
      if (!isAvailable() || c.carrying || c.inBed() || Nest.life.sleepy(c) || c.dozy() || Nest.feed?.isHungry?.(c) || Nest.visitors?.isBlockedX?.(c.x)) {
        return c.idle();
      }
      c.face = (item.x + 10) >= c.x ? 1 : -1;
      listeners.add(c);
      if (!playing) {
        autoPlay = true;
        playT = 0;
        setPlaying(true);
      }
      const moodImg = c === Nest.crow ? 'crow_happy' : 'fish_happy';
      const finish = (w) => {
        listeners.delete(w);
        if (listeners.size === 0 && autoPlay) {
          playing = false;
          autoPlay = false;
        }
      };
      seq(c, [
        {
          d: 8.0,
          img: moodImg,
          tick(t, dt, w) {
            if (!isAvailable() || !playing || Nest.life.sleepy(w) || Nest.feed?.isHungry?.(w)) {
              w.act.dur = 0;
              return;
            }
            w.pose.dy = Math.floor(playT / 0.5) % 2 === 1 ? 1 : 0;
          },
        },
        { d: 0.25, img: null, dy: 0, on: finish },
      ], { floor: true }, (w) => {
        finish(w);
        w.idle();
      });
    });
    return true;
  }

  function decide(c) {
    if (!canListen(c) || listeners.size > 0 || Nest.roomShows?.hasPlacedSnack?.()) return false;
    if (!('gramoListen' in Nest.force) && Nest.clock < listenCoolUntil) return false;
    if (!Nest.roll(0.08, 'gramoListen')) return false;
    return startListen(c);
  }

  Nest.onDrop((who) => {
    if (!listeners.has(who)) return;
    listeners.delete(who);
    if (listeners.size === 0 && autoPlay) {
      playing = false;
      autoPlay = false;
    }
  });

  function dropOffset() {
    const a = item.dropAnim;
    if (!a) return { dy: 0, alpha: 1 };
    const q = a.t;
    let dy = 0;
    if (q < 0.20) dy = -Math.round(10 * (1 - (q / 0.20) ** 2));
    else if (q < 0.38) dy = -Math.round(2 * Math.sin((Math.PI * (q - 0.20)) / 0.18));
    const alpha = Math.min(1, 0.3 + q / 0.12);
    return { dy, alpha };
  }

  function drawDropFx(ctx, drawX, drawY) {
    const a = item.dropAnim;
    if (!a || a.t < 0.20 || a.t >= 0.60) return;
    const u = (a.t - 0.20) / 0.40;
    const dustIm = Nest.img.fx_dust;
    const starIm = Nest.img.fx_star_pale;
    if (dustIm) {
      for (const s of [-1, 1]) {
        const dx = Math.round(drawX + W / 2 - 1 + s * (W / 2 + 1 + 3 * u));
        const dy = Math.round(drawY + H - 2 - Math.round(2 * u));
        Nest.light.drawImage(ctx, 'fx_dust', dustIm, dx, dy, 1 - u * 0.6);
      }
    }
    if (starIm) {
      const sx = Math.round(drawX + W - 1);
      const sy = Math.round(drawY - 3 - Math.round(3 * u));
      ctx.save();
      ctx.globalAlpha = 1 - u * 0.5;
      ctx.drawImage(starIm, sx, sy);
      ctx.restore();
    }
  }

  function update(dt) {
    for (let i = vanishes.length - 1; i >= 0; i--) {
      vanishes[i].t += dt;
      if (vanishes[i].t >= vanishes[i].dur) vanishes.splice(i, 1);
    }
    if (!visualPlaced) return;
    if (item.dropAnim) {
      item.dropAnim.t += dt;
      if (item.dropAnim.t >= item.dropAnim.dur) item.dropAnim = null;
    }
    if (item.hop > 0) item.hop = Math.max(0, item.hop - dt);

    const g = gp();
    if (item.state === 'held') {
      const Hnd = Nest.hand;
      if (!Hnd.holding || Hnd.holding !== handle) {
        item.state = 'fall';
        item.vx = 0;
        item.vy = 6;
        item.floorY = clamp(Math.round(item.bottom()), g.floorMin, g.floorMax);
      } else {
        follow(Hnd.x, Hnd.y, dt);
      }
    } else if (item.state === 'fall') {
      item.vy += 420 * dt;
      item.vx *= Math.max(0, 1 - 0.15 * dt);
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      if (item.x < g.xMin || item.x > g.xMax) {
        item.x = clamp(item.x, g.xMin, g.xMax);
        item.vx = -item.vx * 0.25;
      }
      if (item.y < g.ceil && item.vy < 0) {
        item.y = g.ceil;
        item.vy = -item.vy * 0.2;
      }
      const targetFloor = clamp(item.floorY || (g.home.y + H), g.floorMin, g.floorMax);
      if (item.vy > 0 && item.bottom() >= targetFloor) {
        item.y = targetFloor - H;
        if (item.vy > 55 && item.bounces < 1) {
          item.vy = -item.vy * 0.25;
          item.vx *= 0.4;
          item.bounces++;
          Nest.fx.dust(item.x + 10, targetFloor, 3);
        } else {
          item.vx = item.vy = 0;
          item.state = 'rest';
          item.oy = 1.0;
          item.ovy = 0;
          item.x = Math.round(clamp(item.x, g.xMin, g.xMax));
          item.y = Math.round(item.y);
          Nest.fx.dust(item.x + 10, item.bottom(), 3);
          save();
        }
      }
    } else {
      relax(dt);
    }

    if (playing && item.state === 'rest') {
      playT += dt;
      noteT -= dt;
      if (noteT <= 0) {
        noteT = 1.25;
        const nearLeft = item.x < 10;
        Nest.fx.add({
          x: nearLeft ? item.x + 2 : item.x - 1,
          y: item.y + 3,
          vx: nearLeft ? 1.5 : -3.2,
          vy: -5.8,
          sway: 0.10,
          life: 1.9,
          img: 'fx_note',
        });
      }
    }
  }

  function drawShadow(ctx) {
    if (!visualPlaced || item.state === 'held') return;
    const g = gp();
    const gy = item.state === 'rest'
      ? item.bottom()
      : clamp(Math.max(item.bottom(), item.floorY || (g.home.y + H)), g.floorMin, g.floorMax);
    const lift = Math.max(0, gy - item.bottom());
    const dr = dropOffset();
    Nest.drawShadow(ctx, item.x + 10, gy, { lift, half: 7, alpha: dr.alpha });
  }

  function drawBody(ctx) {
    const beat = playing && Math.floor(playT / 0.5) % 2 === 1;
    const info = frameInfo(playing ? Math.floor(playT * 4) : 0, beat);
    const dr = dropOffset();
    const rx = Math.round(item.x + item.ox);
    const ry = Math.round(item.y + item.oy - (item.hop > 0.04 ? 1 : 0) + dr.dy);
    Nest.light.drawImage(ctx, info.id, info.im, rx, ry, dr.alpha);
    drawDropFx(ctx, Math.round(item.x), Math.round(item.y));
  }

  function drawVanish(ctx, v) {
    const im = Nest.img.gramophone;
    if (im && v.t < 0.25) {
      const rise = Math.round((v.t / 0.20) * 3);
      const alpha = Math.max(0, 1 - v.t / 0.25);
      Nest.light.drawImage(ctx, 'gramo_vanish', im, Math.round(v.x), Math.round(v.y - rise), alpha);
    }
    const offsets = [[-2, 0], [3, -3], [8, -1]];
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

  function collectLayers(layers, ctx) {
    if (visualPlaced && item.state === 'rest' && !Nest.visitors?.hidesGramo?.()) {
      layers.push({ y: item.bottom(), draw: () => drawBody(ctx) });
    }
    for (const v of vanishes) {
      layers.push({ y: v.y + H + 0.2, draw: () => drawVanish(ctx, v) });
    }
  }

  function drawFront(ctx) {
    if (visualPlaced && item.state !== 'rest') drawBody(ctx);
  }

  Nest.gramo = {
    item,
    handle,
    frame,
    isPlaced,
    isVisualPlaced,
    isAvailable,
    isPlaying: () => playing,
    isListening: (c) => (c ? listeners.has(c) : listeners.size > 0),
    setPlaying,
    setPlaced,
    setLetterHidden,
    hasVanish: () => vanishes.length > 0,
    beginPanel,
    endPanel,
    decide,
    update,
    drawShadow,
    collectLayers,
    drawFront,
    save,
    saveRoom,
    loadRoom,
    demo: {
      listen: (who) => startListen(who || Nest.crow),
      stop: () => stopListeners(true),
    },
  };
})();
