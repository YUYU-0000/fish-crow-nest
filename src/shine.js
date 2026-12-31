// 亮片的物理和互动，平常收在窝里凹陷处，需要时叼出来看，送给小鱼或中途被打断都会自然掉落。
(() => {
  const { rnd, chance, clamp } = Nest;
  const seq = Nest.acts.seq;
  const B = () => Nest.BOWL;
  const FLOOR_Y = 76;
  const BOWL_SPOT = { x: 22, y: 47 };

  Nest.shine = { id: 'shine', x: 98, y: 54, state: 'hidden', vx: 0, vy: 0, hop: 0 };
  const S = () => Nest.shine;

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
    return true;
  }

  const spawn = () => {
    clearCarry(S());
    Nest.shine = { id: 'shine', x: Math.round(rnd(30, 80)), y: FLOOR_Y, state: 'floor', vx: 0, vy: 0, hop: 0 };
  };
  const onFloorAt = (x) => setState('floor', { x: clamp(Math.round(x), 14, 106), y: FLOOR_Y, vx: 0, vy: 0, hop: 0 });
  const dropFall = (s) => setState('falling', {
    x: clamp(s.x, 10, 108),
    y: Math.min(FLOOR_Y - 2, s.y),
    vx: rnd(-18, 18),
    vy: -18,
    hop: 0,
  });

  const beakAt = (c) => {
    const lift = c.state === 'hop' ? c.y - c.box().y1 : 0;
    const p = c.state === 'act' ? c.pose : { dx: 0, dy: 0 };
    if (c === Nest.crow) return { x: c.x + p.dx + c.face * 9 - (c.face < 0 ? 1 : 0), y: c.y + p.dy - lift - 11 };
    return { x: c.x + p.dx + c.face * 8 - (c.face < 0 ? 1 : 0), y: c.y + p.dy - lift - 6 };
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
    if (s.hop) { s.hop -= dt; if (s.hop <= 0) { s.hop = 0; s.y = FLOOR_Y; } }
    if (s.state === 'falling') fall(s, dt);
    if (s.state === 'sinking') {
      s.t += dt;
      const k = Math.min(1, s.t / 1.2);
      s.x = s.fx + (BOWL_SPOT.x - s.fx) * k; s.y = s.fy + (BOWL_SPOT.y - s.fy) * k;
      if (k >= 1) setState('bowl');
    }
  };

  function fall(s, dt) {
    const y0 = s.y;
    s.vy += 260 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.x < 8 || s.x > 110) { s.x = clamp(s.x, 8, 110); s.vx = -s.vx * 0.5; }
    if (s.y < 2) { s.y = 2; s.vy = Math.abs(s.vy) * 0.4; }
    if (s.vy > 0 && Nest.inBowl(s.x, s.y)) {
      Nest.fx.splash(s.x, B().y - B().r + 3, 5);
      setState('sinking', { t: 0, fx: s.x, fy: B().y - 4 });
      return;
    }
    if (s.vy > 0 && Nest.inNestCatch(s.x, y0, s.y)) {
      setState('hidden', { x: 98, y: 54, vx: 0, vy: 0 });
      sparkle(98, 52);
      return;
    }
    if (s.y >= FLOOR_Y) {
      s.y = FLOOR_Y;
      if (s.vy > 40) { s.vy = -s.vy * 0.4; s.vx *= 0.6; }
      else setState('floor', { vx: 0, vy: 0 });
    }
  }

  const sparkle = (x, y) => {
    for (const [dx, dy] of [[-2, -2], [3, -2], [-2, 3], [3, 3], [0, -3]]) {
      Nest.fx.add({ x: x + dx, y: y + dy, vy: -3, life: 0.35, color: '#FFF6C8' });
    }
  };

  // 鼠标点选和拎起。
  const spot = (s) => (s.state === 'hidden' ? { x: 98, y: 54 } : { x: s.x + 1, y: s.y + 1 });
  api.handle = {
    hit(x, y) {
      const s = S();
      if (!s || !['floor', 'hidden', 'bowl', 'rim'].includes(s.state)) return false;
      const p = spot(s);
      return Math.abs(x - p.x) <= 3 && Math.abs(y - p.y) <= 3;
    },
    center: () => spot(S()),
    pickUp() {
      const s = S();
      const wasHidden = s.state === 'hidden';
      setState('held', wasHidden ? { x: 97, y: 53, hop: 0 } : { hop: 0 });
    },
    throwAt(x, yTop, vx, vy) { setState('falling', { x: x - 1, y: yTop, vx, vy }); },
    poke() {
      const s = S(), p = spot(s);
      sparkle(p.x, p.y);
      if (s.state === 'floor') { s.y = FLOOR_Y - 3; s.hop = 0.18; }
    },
  };

  api.dropFrom = (c) => {
    const s = S();
    if (!s) return;
    if ((s.state === 'carried' && c === Nest.crow) || (s.state === 'fishcarry' && c === Nest.fish)) {
      dropFall(s);
    }
  };

  function drawBright(ctx, s) {
    const blink = Math.floor(Nest.clock * 4) % 2;
    const x = Math.round(s.x), y = Math.round(s.y);
    ctx.fillStyle = '#FFE27A'; ctx.fillRect(x, y, 2, 2);
    if (blink) {
      ctx.fillStyle = '#FFF6C8';
      for (const [dx, dy] of [[-1, -1], [2, -1], [-1, 2], [2, 2]]) ctx.fillRect(x + dx, y + dy, 1, 1);
    }
  }

  api.floorY = () => {
    const s = S();
    return s && s.state === 'floor' ? FLOOR_Y : null;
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
    if (s.state === 'rim') {
      if (layer === 'back') drawBright(ctx, s);
      return;
    }
    if (s.state === 'hidden') return;
    if (s.state === 'floor') {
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
    const n = c.nest;
    const inside = () => {
      if (!S() || S().state !== 'carried') return sit(2)(c);
      c.face = n.face;
      seq(c, [
        { d: 0.12, img: 'crow_peck', kick: 1.8, tick: carry },
        { d: 0.25, img: 'crow_lean', dy: 1, kick: -1.4, tick: carry },
        { d: 0.15, img: 'crow_lean_open', kick: 1.8, on: () => { setState('hidden', { x: 98, y: 54 }); } },
        { d: 0.35, img: 'crow', dy: 0, kick: -2.4 },
        { d: 0.6, img: 'crow_happy' },
      ], { nest: true }, sit(2));
    };
    if (c.inNest()) return inside();
    c.goTo(n.approach, () => c.jumpTo(n.x, n.y, 0.5, n.h, inside, true));
  }
  api.hide = (c) => pickUp(c, tuck);

  function peek(c) {
    if (!S() || S().state !== 'hidden' || !c.canCarry(S())) return sit(1.5)(c);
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
      { d: 0.15, img: 'crow_lean_open', kick: 1.8, on: () => { setState('hidden', { x: 98, y: 54 }); } },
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
          { d: 0.16, dx: dir, kick: -1.4, on: () => { if (S().state === 'floor') { S().x += dir * 3; S().y = FLOOR_Y - 1; } } },
          { d: 0.22, dx: 0, on: () => { if (S().state === 'floor') { S().y = FLOOR_Y; f.x += dir * 3; } } },
        );
      }
      seq(f, [...shove, { d: 0.8, img: 'fish_happy', kick: 1.8 }], { floor: true }, (w) => {
        if (S() && S().state === 'floor') S().x = clamp(S().x, 14, 106);
        const c = Nest.crow;
        if (!c.isFree() || !S() || S().state !== 'floor' || !chance(0.6)) return w.idle();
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

  // 小鱼偷偷把亮片翻出来，一半捉弄乌鸦找再拱还，一半走被抓包后乌鸦脸红装送她的分支。
  api.sneak = (f) => {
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
      { d: 0.25, dx: 1, dy: 1, kick: -1.4, on: () => { setState('hidden', { x: 98, y: 54 }); } },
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
      Nest.fx.heart(w.x - 6, w.y - 20);
      tuck(w);
    });
    seq(f, [
      { d: 1.6, img: 'fish_sly' },
      { d: 0.4, img: 'fish_happy' },
      { d: 0.12, img: 'fish_push', kick: 1.8 },
      { d: 0.15, dx: 2, kick: -1.4, on: () => { setState('floor', { x: 101, y: 52 }); } },
      { d: 0.15, on: () => { if (S().state === 'floor') S().x = 99; } },
      { d: 0.15, dx: 0, on: () => { if (S().state === 'floor') setState('carried'); } },
      { d: 0.9, img: 'fish_happy', kick: 1.8 },
    ], { nest: true }, sit(2));
  }

  // 乌鸦把亮片送给小鱼，小鱼叼进鱼缸沉到缸底。
  api.gift = (c) => {
    const f = Nest.fish;
    if (!c.canCarry(S())) return c.idle();
    const bring = () => {
      if (!S() || S().state !== 'carried') return c.idle();
      if (!f.isFree() && f.state !== 'idle') return tuck(c);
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
          w.goTo(44, () => w.jumpTo(B().x, B().y + 6, 0.5, 14, () => {
            setState('bowl', { x: BOWL_SPOT.x, y: BOWL_SPOT.y });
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
    c.annoyedAt = Nest.clock;
    c.onRim(() => {
      c.face = -1;
      seq(c, [
        { d: 0.3, img: 'crow_sulk', on: (w) => Nest.fx.dots(w.x - 4, w.y - 19) },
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
    if (busy() || !c.canCarry(s)) return c.goSit(rnd(3, 5));
    if (s && s.state === 'bowl') return sulk(c);
    if (s && s.state === 'fishcarry') return c.goSit(rnd(3, 5));
    const f = Nest.fish;
    if (f.isFree() && chance(0.3)) return api.gift(c);
    if (s && s.state === 'hidden') return c.intoNest(() => peek(c));
    return api.hide(c);
  };

  api.decide = (c) => {
    const s = S();
    if (!s || !c.canCarry(s)) return false;
    if (s.state === 'hidden' && c === Nest.fish && Nest.crow.isFree() && !Nest.life.sleepy(Nest.crow) &&
      Nest.clock > Nest.meet.coolUntil && chance(0.12) && Nest.actsMore?.stack?.()) {
      return true;
    }
    if (s.state !== 'floor') return false;
    if (c === Nest.crow && chance(0.8)) { api.hide(c); return true; }
    if (c === Nest.fish && chance(0.4)) { api.nudge(c); return true; }
    return false;
  };

  api.kit = { S, spawn, setState, onFloorAt, toMouth, carry, sit, busy };
  Nest.shineActs = api;
})();
