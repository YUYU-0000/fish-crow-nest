// 亮片的物理与互动，平常藏在窝里，叼出后遇打断会自然掉落。
(() => {
  const { rnd, chance, clamp } = Nest;
  const P = () => Nest.place;
  const hasPlace = (...k) => Nest.hasPlace(...k);
  const seq = Nest.acts.seq;
  const B = () => Nest.BOWL;
  const floorY = () => P().shineFloorY;
  const hideSpot = () => P().nest?.hideSpot || null;
  const bowlSpot = () => P().bowl?.spot || null;

  const SAVE_KEY = 'nest.shine';
  const roomKey = (theme = Nest.room?.theme || 'home') => (theme === 'home' ? SAVE_KEY : `${SAVE_KEY}.${theme}`);
  const floorMinX = () => Math.max(14, P().surf.floor.x0);
  const initHide = hideSpot() || { x: 98, y: 54 };
  Nest.shine = { id: 'shine', x: initHide.x, y: initHide.y, state: 'hidden', vx: 0, vy: 0, hop: 0 };
  const S = () => Nest.shine;

  function save(theme = Nest.room?.theme || 'home') {
    const s = S();
    if (!s) return;
    const pl = Nest.placeOf(theme);
    const fl = pl.surf.floor;
    let st = s.state;
    let sx = Math.round(s.x), sy = Math.round(s.y);
    if (st === 'rim') {
      const hs = pl.nest?.hideSpot;
      st = hs ? 'hidden' : 'floor';
      sx = hs ? hs.x : clamp(sx, Math.max(14, fl.x0), 106);
      sy = hs ? hs.y : pl.shineFloorY;
    } else if (!['hidden', 'floor', 'bowl'].includes(st)) {
      st = 'floor';
      sx = clamp(sx, Math.max(14, fl.x0), 106);
      sy = pl.shineFloorY;
    }
    Nest.store.set(roomKey(theme), { state: st, x: sx, y: sy });
  }

  function loadRoom(theme = Nest.room?.theme || 'home') {
    clearCarry(S());
    const pl = Nest.placeOf(theme);
    const hs = pl.nest?.hideSpot || { x: 98, y: 54 };
    const saved = Nest.store.get(roomKey(theme), null);
    if (saved && typeof saved === 'object' && ['hidden', 'floor', 'bowl'].includes(saved.state)) {
      if (saved.state === 'bowl' && !pl.bowl) {
        Nest.shine = { id: 'shine', x: hs.x, y: hs.y, state: 'hidden', vx: 0, vy: 0, hop: 0 };
        return;
      }
      const x = saved.state === 'hidden' ? hs.x : clamp(+saved.x || hs.x, Math.max(14, pl.surf.floor.x0), 106);
      const y = saved.state === 'hidden' ? hs.y : saved.state === 'bowl' ? pl.bowl.spot.y : pl.shineFloorY;
      Nest.shine = { id: 'shine', x, y, state: saved.state, vx: 0, vy: 0, hop: 0 };
      return;
    }
    Nest.shine = { id: 'shine', x: hs.x, y: hs.y, state: 'hidden', vx: 0, vy: 0, hop: 0 };
  }

  loadRoom(Nest.room?.theme || 'home');

  function clearCarry(s) {
    if (!s) return;
    if (Nest.crow && Nest.crow.carrying === s) Nest.crow.carrying = null;
    if (Nest.fish && Nest.fish.carrying === s) Nest.fish.carrying = null;
  }

  function setState(next, extra) {
    const s = S();
    if (!s) return false;
    if (next === 'carried') {
      if (!Nest.crow.canCarry(s)) return false;
      clearCarry(s);
      Nest.crow.carrying = s;
    } else if (next === 'fishcarry') {
      if (!Nest.fish.canCarry(s)) return false;
      clearCarry(s);
      Nest.fish.carrying = s;
    } else {
      clearCarry(s);
    }
    s.state = next;
    if (extra) Object.assign(s, extra);
    if (['hidden', 'floor', 'bowl'].includes(next)) save();
    return true;
  }

  const spawn = () => {
    clearCarry(S());
    Nest.shine = { id: 'shine', x: Math.round(rnd(Math.max(30, floorMinX()), 80)), y: floorY(), state: 'floor', vx: 0, vy: 0, hop: 0 };
  };
  const onFloorAt = (x) => setState('floor', { x: clamp(Math.round(x), floorMinX(), 106), y: floorY(), vx: 0, vy: 0, hop: 0 });
  const dropFall = (s) => setState('falling', {
    x: clamp(s.x, 10, 108),
    y: Math.min(floorY() - 2, s.y),
    vx: rnd(-18, 18),
    vy: -18,
    hop: 0,
  });

  const beakAt = (c) => {
    const b = c.beakPos(c === Nest.crow ? 11 : 6);
    return { x: b.x - (c.face < 0 ? 1 : 0), y: b.y };
  };
  const toMouth = (c) => Object.assign(S(), beakAt(c));
  const busy = () => S() && ['held', 'falling', 'sinking'].includes(S().state);
  const carry = (t, dt, c) => toMouth(c);
  const sit = (sec) => (c) => c.sitDown(sec);

  const api = {};

  api.update = (dt) => {
    const s = S();
    if (!s) return;
    if (s.state === 'carried') {
      if (!['walk', 'hop', 'jump', 'act', 'idle'].includes(Nest.crow.state) || Nest.crow.carrying !== s) dropFall(s);
      else toMouth(Nest.crow);
    } else if (s.state === 'fishcarry') {
      if (!['walk', 'hop', 'jump', 'act', 'idle', 'sit'].includes(Nest.fish.state) || Nest.fish.carrying !== s) dropFall(s);
      else toMouth(Nest.fish);
    } else if (s.state === 'held') {
      s.x = Nest.hand.x - 1; s.y = Nest.hand.y - 1;
    }
    if (s.hop) { s.hop -= dt; if (s.hop <= 0) { s.hop = 0; s.y = floorY(); } }
    if (s.state === 'falling') fall(s, dt);
    if (s.state === 'sinking') {
      const bs = bowlSpot();
      if (!bs) return onFloorAt(s.x);
      s.t += dt;
      const k = Math.min(1, s.t / 1.2);
      s.x = s.fx + (bs.x - s.fx) * k; s.y = s.fy + (bs.y - s.fy) * k;
      if (k >= 1) setState('bowl');
    }
  };

  function fall(s, dt) {
    const y0 = s.y;
    const bnd = P().bounds;
    const fy = floorY();
    s.vy += 260 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.x < bnd.xMin || s.x > bnd.xMax - 2) { s.x = clamp(s.x, bnd.xMin, bnd.xMax - 2); s.vx = -s.vx * 0.5; }
    if (s.y < bnd.ceil) { s.y = bnd.ceil; s.vy = Math.abs(s.vy) * 0.4; }
    if (s.vy > 0 && Nest.inBowl(s.x, s.y)) {
      Nest.fx.splash(s.x, B().y - B().r + 3, 5);
      setState('sinking', { t: 0, fx: s.x, fy: B().y - 4 });
      return;
    }
    if (s.vy > 0 && Nest.inNestCatch(s.x, y0, s.y)) {
      const hs = hideSpot();
      setState('hidden', { x: hs.x, y: hs.y, vx: 0, vy: 0 });
      Nest.fx.sparkle(hs.x, hs.y - 2, 0.35);
      return;
    }
    if (s.y >= fy) {
      s.y = fy;
      if (s.vy > 40) { s.vy = -s.vy * 0.4; s.vx *= 0.6; }
      else setState('floor', { x: clamp(Math.round(s.x), floorMinX(), 106), vx: 0, vy: 0 });
    }
  }

  // 鼠标点选和拎起。
  const spot = (s) => (s.state === 'hidden' ? (hideSpot() ? { x: hideSpot().x, y: hideSpot().y } : null) : { x: s.x + 1, y: s.y + 1 });
  api.handle = {
    hit(x, y) {
      const s = S();
      if (!s || !['floor', 'hidden', 'bowl', 'rim'].includes(s.state)) return false;
      if (s.state === 'bowl' && !hasPlace('bowl')) return false;
      const p = spot(s);
      return !!p && Math.abs(x - p.x) <= 3 && Math.abs(y - p.y) <= 3;
    },
    center: () => spot(S()) || { x: 0, y: 0 },
    pickUp() {
      const s = S();
      const wasHidden = s.state === 'hidden';
      const hs = hideSpot();
      setState('held', wasHidden && hs ? { x: hs.x - 1, y: hs.y - 1, hop: 0 } : { hop: 0 });
    },
    throwAt(x, yTop, vx, vy) { setState('falling', { x: x - 1, y: yTop, vx, vy }); },
    poke() {
      const s = S(), p = spot(s);
      Nest.fx.sparkle(p.x, p.y, 0.35);
      if (s.state === 'floor') { s.y = floorY() - 3; s.hop = 0.18; }
    },
  };

  api.dropFrom = (c) => {
    const s = S();
    if (!s) return;
    if ((s.state === 'carried' && c === Nest.crow) || (s.state === 'fishcarry' && c === Nest.fish)) {
      dropFall(s);
    }
  };
  Nest.onDrop(api.dropFrom);

  const drawBright = (ctx, s) => Nest.fx.sequin(ctx, s.x, s.y, 4);

  api.floorY = () => {
    const s = S();
    if (!s) return null;
    if (s.state === 'rim') return P().nest ? P().nest.rimSpot.y + 1 : floorY();
    return s.state === 'floor' ? floorY() : null;
  };
  api.drawCarried = (ctx, who) => {
    const s = S();
    if (!s) return;
    if ((s.state === 'carried' && who === Nest.crow) || (s.state === 'fishcarry' && who === Nest.fish)) {
      drawBright(ctx, s);
    }
  };
  api.draw = (ctx, layer) => {
    const s = S();
    if (!s) return;
    if (s.state === 'bowl' || s.state === 'sinking') {
      if (layer !== 'back') return;
      const x = Math.round(s.x), y = Math.round(s.y);
      ctx.fillStyle = '#D7D591'; ctx.fillRect(x, y, 2, 2);
      if (Math.floor(Nest.clock * 1.5) % 3 === 0) { ctx.fillStyle = '#E6F3E8'; ctx.fillRect(x + 2, y - 1, 1, 1); }
      return;
    }
    if (s.state === 'hidden') return;
    if (s.state === 'floor' || s.state === 'rim') {
      if (layer === 'floor') drawBright(ctx, s);
      return;
    }
    if (layer === 'front' && ['held', 'falling'].includes(s.state)) {
      drawBright(ctx, s);
    }
  };

  // 乌鸦捡起来藏进窝或者翻出来看。
  function pickUp(c, then) {
    if (busy() || !c.canCarry(S()) || !S() || S().state !== 'floor') return c.idle();
    const sx = Math.round(S().x);
    let side = sx > c.x ? -1 : 1;
    if (sx + 9 * side < c.xMin || sx + 9 * side > c.xMax) side = -side;
    c.goTo(sx + 9 * side, () => {
      if (!S() || S().state !== 'floor' || !c.canCarry(S())) return c.idle();
      c.face = -side;
      seq(c, [
        { d: 0.12, kick: 1.8 },
        { d: 0.2, img: 'crow_lean_open', dy: 1, kick: -1.4 },
        { d: 0.15, img: 'crow_lean', kick: 1.4, on: () => { if (S().state === 'floor') setState('carried'); }, tick: carry },
        { d: 0.3, img: 'crow_peck', dy: 0, kick: -2.8, tick: carry },
        { d: 0.3, tick: carry },
      ], { floor: true }, (w) => (S().state === 'carried' ? then(w) : w.idle()));
    });
  }

  function tuck(c) {
    if (!hasPlace('nest')) return c.idle();
    const n = c.nest;
    const inside = () => {
      if (!S() || S().state !== 'carried') return sit(2)(c);
      c.face = n.face;
      seq(c, [
        { d: 0.12, img: 'crow_peck', kick: 1.8, tick: carry },
        { d: 0.25, img: 'crow_lean', dy: 1, kick: -1.4, tick: carry },
        { d: 0.15, img: 'crow_lean_open', kick: 1.8, on: () => { const hs = hideSpot(); setState('hidden', { x: hs.x, y: hs.y }); } },
        { d: 0.35, img: 'crow', dy: 0, kick: -2.4 },
        { d: 0.6, img: 'crow_happy' },
      ], { nest: true }, sit(2));
    };
    if (c.inNest()) return inside();
    c.goTo(n.approach, () => c.jumpTo(n.x, n.y, 0.5, n.h, inside, true));
  }
  api.hide = (c) => (hasPlace('nest') ? pickUp(c, tuck) : c.idle());

  function peek(c) {
    if (!hasPlace('nest') || !S() || S().state !== 'hidden' || !c.canCarry(S())) return hasPlace('nest') ? sit(1.5)(c) : c.idle();
    const f = c.face = c.nest.face;
    const look = (t, dt, w) => { w.face = Math.floor(t / 0.35) % 2 ? -f : f; toMouth(w); };
    seq(c, [
      { d: 0.12, kick: 1.8 },
      { d: 0.25, img: 'crow_lean_open', dy: 1, kick: -1.4 },
      { d: 0.15, img: 'crow_lean', kick: 1.4, on: () => { if (S().state === 'hidden') setState('carried'); }, tick: carry },
      { d: 0.5, img: 'crow_peck_sparkle', dy: -1, kick: -3.5, tick: carry },
      { d: 1.4, tick: look },
      { d: 0.12, face: f, kick: 1.8, tick: carry },
      { d: 0.25, img: 'crow_lean', dy: 1, kick: -1.4, tick: carry },
      { d: 0.15, img: 'crow_lean_open', kick: 1.8, on: () => { const hs = hideSpot(); setState('hidden', { x: hs.x, y: hs.y }); } },
      { d: 0.35, img: 'crow_happy', dy: 0, kick: -2.4 },
    ], { nest: true }, sit(1.5));
  }

  // 小鱼在地上拱着玩，乌鸦闲着会走去叼走。
  api.nudge = (f) => {
    const s = S();
    if (!s || s.state !== 'floor') return f.idle();
    const dir = s.x < 60 ? 1 : -1;
    f.goTo(s.x - dir * 9, () => {
      if (!S() || S().state !== 'floor') return f.idle();
      f.face = dir;
      const shove = [];
      const n = 4 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        shove.push(
          { d: 0.14, img: 'fish_push', kick: 1.4 },
          { d: 0.16, dx: dir, kick: -1.4, on: () => { if (S().state === 'floor') { S().x += dir * 3; S().y = floorY() - 1; } } },
          { d: 0.22, dx: 0, on: () => { if (S().state === 'floor') { S().y = floorY(); f.x += dir * 3; } } },
        );
      }
      seq(f, [...shove, { d: 0.8, img: 'fish_happy', kick: 1.8 }], { floor: true }, (w) => {
        if (S() && S().state === 'floor') S().x = clamp(S().x, floorMinX(), 106);
        const c = Nest.crow;
        if (!hasPlace('nest') || !c.isFree() || !S() || S().state !== 'floor' || !chance(0.6)) return w.idle();
        api.hide(c);
        const cAlive = c.guard(() => true);
        let seen = false;
        w.play({
          dur: 12, pose: { floor: true },
          step(t, dt, x) {
            if (!seen && S() && S().state === 'carried') {
              seen = true;
              x.pose.img = 'fish_stunned';
              x.sq = 0.2; x.sqv = 0;
              Nest.fx.exclaim(x.x - 1, x.y - 18);
              x.act.dur = t + 1.4;
              return;
            }
            if (!seen && (!cAlive() || c.state === 'idle' || !S() || (S().state !== 'floor' && S().state !== 'carried'))) {
              x.act.dur = 0;
            }
          },
          done: (x) => x.idle(),
        });
      });
    });
  };

  // 小鱼偷翻亮片，一半捉弄后拱还，一半被抓包后乌鸦装作送她。
  api.sneak = (f) => {
    if (!hasPlace('nest')) return f.idle();
    const c = Nest.crow;
    if (!S() || S().state !== 'hidden' || !f.canCarry(S())) return sit(2)(f);
    if (c.isFree() && !Nest.life.sleepy(c) && Nest.actsMore?.hideCaught && chance(0.5)) {
      return Nest.actsMore.hideCaught(c, f);
    }
    f.face = f.nest.face;
    seq(f, [
      { d: 0.4, img: 'fish_sly' },
      { d: 0.12, kick: 1.8 },
      { d: 0.25, dx: 1, dy: 1, kick: -1.4, on: () => { if (S().state === 'hidden') setState('fishcarry'); }, tick: carry },
      { d: 0.35, dx: 0, dy: -1, kick: -2.8, tick: carry },
      { d: 1.2, img: 'fish_delight', dy: 0, tick: carry },
    ], { nest: true }, (w) => {
      if (!S() || S().state !== 'fishcarry') return sit(2)(w);
      if (!c.isFree()) return putBack(w);
      w.sitDown(20);
      c.intoNest(() => search(c, w));
    });
  };

  function putBack(f) {
    seq(f, [
      { d: 0.12, img: 'fish_sly', kick: 1.8, tick: carry },
      { d: 0.25, dx: 1, dy: 1, kick: -1.4, on: () => { const hs = hideSpot(); setState('hidden', { x: hs.x, y: hs.y }); } },
      { d: 0.4, img: 'fish_happy', dx: 0, dy: 0, kick: -2.4 },
    ], { nest: true }, sit(2));
  }

  function search(c, f) {
    if (!S() || S().state !== 'fishcarry' || f.state !== 'sit') return sit(2)(c);
    c.face = c.nest.face;
    seq(c, [
      { d: 0.12, kick: 1.8 },
      { d: 0.35, img: 'crow_lean', dy: 1, kick: -1.4 },
      { d: 0.3, img: 'crow_puzzled', dy: 0, kick: -2.1, on: (w) => Nest.fx.question(w.x + 2, w.y - 21) },
      { d: 1.4, tick: (t, dt, w) => { w.face = Math.floor(t / 0.35) % 2 ? 1 : -1; } },
      { d: 0.2, face: -1, img: 'crow' },
      { d: 0.8 },
    ], { nest: true }, (w) => {
      if (!S() || S().state !== 'carried') return sit(2)(w);
      Nest.fx.heart(w.x - 6, w.y - 19);
      tuck(w);
    });
    const sv = P().nest.shoveSpot;
    seq(f, [
      { d: 1.6, img: 'fish_sly' },
      { d: 0.4, img: 'fish_happy' },
      { d: 0.12, img: 'fish_push', kick: 1.8 },
      { d: 0.15, dx: 2, kick: -1.4, on: () => { setState('floor', { x: sv.x0, y: sv.y }); } },
      { d: 0.15, on: () => { if (S().state === 'floor') S().x = sv.x1; } },
      { d: 0.15, dx: 0, on: () => { if (S().state === 'floor') setState('carried'); } },
      { d: 0.9, img: 'fish_happy', kick: 1.8 },
    ], { nest: true }, sit(2));
  }

  // 乌鸦把亮片送给小鱼，小鱼叼进鱼缸沉到缸底。
  api.gift = (c) => {
    if (!hasPlace('bowl')) return c.idle();
    const f = Nest.fish;
    if (!c.canCarry(S())) return c.idle();
    const bring = () => {
      if (!S() || S().state !== 'carried') return c.idle();
      if (!f.isFree() && f.state !== 'idle') return tuck(c);
      if (f.state === 'hop' && f.hopLift() > 0) {
        const cGuard = c.guard(() => bring());
        f.goTo(f.x, () => { f.idle(30); cGuard(); });
        return;
      }
      f.idle(30);
      const side = c.x < f.x ? 1 : -1;
      const stand = clamp(f.x - side * 16, c.xMin, c.xMax);
      c.goTo(stand, () => {
        if (!S() || S().state !== 'carried') return c.idle();
        if (f.state !== 'idle') return tuck(c);
        c.face = side; f.face = -side;
        seq(c, [
          { d: 0.3, tick: carry },
          { d: 0.12, kick: 1.8, tick: carry },
          { d: 0.35, img: 'crow_bow', dy: 1, kick: -1.4, on: () => onFloorAt(c.x + side * 8) },
          { d: 2.2, img: 'crow_soft', dy: 0, kick: -2.4 },
        ], { floor: true }, (w) => w.idle());
        const f0 = -side;
        seq(f, [
          { d: 0.6 },
          { d: 0.12, img: 'fish_delight', kick: 1.8 },
          {
            d: 0.6,
            tick: (t, dt, w) => {
              w.face = Math.floor(t * 10) % 2 ? f0 : -f0;
              w.pose.dy = -Math.round(Math.sin(t / 0.6 * Math.PI) * 6);
            },
          },
          {
            d: 0.7, face: f0, dy: 0,
            on: (w) => {
              w.sq = 0.2; w.sqv = 0;
              for (let k = 0; k < 3; k++) {
                Nest.after(k * 0.2, () => Nest.fx.add({ x: w.x + w.face * 9, y: w.y - 6, vx: w.face * 2, vy: -12, life: 1, color: '#CFEFFF' }), w);
              }
            },
          },
          { d: 0.12, img: 'fish_push', kick: 1.8 },
          { d: 0.2, dx: f0, dy: 1, kick: -1.4, on: () => { if (S().state === 'floor') setState('fishcarry'); }, tick: carry },
          { d: 0.3, img: 'fish_delight', dx: 0, dy: 0, tick: carry },
        ], { floor: true }, (w) => {
          if (!S() || S().state !== 'fishcarry') return w.idle();
          const bs = bowlSpot();
          w.goTo(B().enterX, () => w.jumpTo(B().x, B().y + 6, 0.5, 14, () => {
            setState('bowl', { x: bs.x, y: bs.y });
            w.dunk(rnd(5, 10));
          }));
        });
      });
    };
    const s = S();
    if (s && s.state === 'hidden') {
      return c.intoNest(() => {
        if (!S() || S().state !== 'hidden' || !c.canCarry(S())) return c.outOfNest();
        c.face = c.nest.face;
        seq(c, [
          { d: 0.12, kick: 1.8 },
          { d: 0.25, img: 'crow_lean_open', dy: 1, kick: -1.4 },
          { d: 0.3, img: 'crow_peck', dy: 0, kick: -2.4, on: () => { if (S().state === 'hidden') setState('carried'); }, tick: carry },
        ], { nest: true }, (w) => w.jumpTo(w.nest.approach, w.floor, 0.45, 10, bring));
      });
    }
    pickUp(c, bring);
  };

  function sulk(c) {
    if (!hasPlace('bowl')) return c.idle();
    c.annoyedAt = Nest.clock;
    c.onRim(() => {
      c.face = -1;
      seq(c, [
        { d: 0.3, img: 'crow_sulk', on: (w) => Nest.fx.dots(w.x - 4, w.y - 17) },
        { d: rnd(3, 5), tick: (t, dt, w) => { w.pose.dy = Math.floor(t / 1.2) % 3 === 1 && (t % 1.2) < 0.5 ? 1 : 0; } },
      ], {}, (w) => w.offRim());
    });
  }

  api.outOfBowl = (f) => {
    if (f !== Nest.fish || !S() || S().state !== 'bowl' || !f.canCarry(S()) || !chance(0.25)) return false;
    return setState('fishcarry');
  };
  api.landed = (f) => {
    if (f === Nest.fish && S() && S().state === 'fishcarry') onFloorAt(f.x + f.face * 10);
  };

  api.crowPlay = (c) => {
    const s = S();
    if (busy() || !c.canCarry(s)) return hasPlace('nest') ? c.goSit(rnd(3, 5)) : c.idle();
    if (s && s.state === 'bowl') return hasPlace('bowl') ? sulk(c) : c.idle();
    if (s && s.state === 'fishcarry') return hasPlace('nest') ? c.goSit(rnd(3, 5)) : c.idle();
    const f = Nest.fish;
    if (hasPlace('bowl') && f.isFree() && chance(0.3)) return api.gift(c);
    if (hasPlace('nest') && s && s.state === 'hidden') return c.intoNest(() => peek(c));
    if (hasPlace('nest')) return api.hide(c);
    return c.idle();
  };

  api.decide = (c) => {
    const s = S();
    if (!s || !c.canCarry(s)) return false;
    if (hasPlace('nest') && P().nest.stack && s.state === 'hidden' && c === Nest.fish && Nest.crow.isFree() && !Nest.life.sleepy(Nest.crow) &&
      Nest.clock > Nest.meet.coolUntil && chance(0.12) && Nest.actsMore?.stack?.()) {
      return true;
    }
    if (s.state !== 'floor') return false;
    if (hasPlace('nest') && c === Nest.crow && chance(0.8)) { api.hide(c); return true; }
    if (c === Nest.fish && chance(0.4)) { api.nudge(c); return true; }
    return false;
  };

  api.saveRoom = save;
  api.loadRoom = loadRoom;
  api.kit = { S, spawn, setState, onFloorAt, toMouth, carry, sit, busy };
  Nest.shineActs = api;
})();
