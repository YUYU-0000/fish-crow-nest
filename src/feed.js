// 饱食度数值，摇罐掉出的浆果与花生碎屑，以及乌鸦吃食与扭头不吃互动。
(() => {
  const { rnd, chance, clamp } = Nest;
  const P = () => Nest.place;
  const hasPlace = (...k) => Nest.hasPlace(...k);
  const seq = (...a) => Nest.acts.seq(...a);

  const SAVE_KEY = 'nest.feed';
  const DEFAULT_VAL = { crow: 85, fish: 82 };
  const LINES = { full: 85, hungry: 45, starve: 30 };
  const FLOOR = 25;
  const AWAKE_DROP = { crow: 1 / 120, fish: 1 / 210 };
  const SLEEP_DROP = 1 / 600;
  const OFFLINE_MAX_LOSS = 15;
  const OFFLINE_CAP = 12 * 3600;
  const SAVE_EVERY = 30;

  const GRAV = 260;
  const MAX_TREATS = 6;
  const TREAT_TTL = 120;
  const CRUMB_COLS = ['#CDA574', '#A9824F'];
  const BERRY_CRUMB = ['#B5524A', '#F2B8B0'];
  const FLAKE_COLS = ['#E8A04A', '#F2C46A'];

  const state = { crow: DEFAULT_VAL.crow, fish: DEFAULT_VAL.fish };
  const listeners = [];
  let saveTimer = 0;

  function notify() {
    for (const fn of listeners) {
      try { fn(); } catch {}
    }
  }

  function save() {
    Nest.store.set(SAVE_KEY, {
      crow: Math.round(state.crow * 10) / 10,
      fish: Math.round(state.fish * 10) / 10,
      at: Date.now(),
    });
  }

  (function load() {
    const raw = Nest.store.get(SAVE_KEY, null);
    if (!raw || typeof raw !== 'object') {
      save();
      return;
    }
    const elapsed = clamp(((Date.now() - (raw.at || Date.now())) / 1000) || 0, 0, OFFLINE_CAP);
    const offlineLoss = Math.min(OFFLINE_MAX_LOSS, elapsed * SLEEP_DROP);
    for (const name of ['crow', 'fish']) {
      const base = typeof raw[name] === 'number' && Number.isFinite(raw[name]) ? raw[name] : DEFAULT_VAL[name];
      const next = Math.max(FLOOR, base - offlineLoss);
      state[name] = clamp(next, FLOOR, 100);
    }
    save();
  })();

  window.addEventListener('beforeunload', save);

  const keyOf = (c) => (typeof c === 'string' ? c : c && c.name);
  const creatureOf = (c) => (typeof c === 'string' ? Nest[c] : c);
  const value = (c) => Math.round(clamp(state[keyOf(c)] ?? 80, FLOOR, 100));
  const isFull = (c) => (state[keyOf(c)] ?? 80) >= LINES.full;
  const isHungry = (c) => (state[keyOf(c)] ?? 80) < LINES.hungry;
  const isStarving = (c) => (state[keyOf(c)] ?? 80) < LINES.starve;

  function eat(c, amt) {
    const k = keyOf(c);
    if (!(k in state)) return;
    state[k] = clamp(state[k] + amt, FLOOR, 100);
    const who = creatureOf(c);
    if (who) who.ateAt = Nest.clock;
    save();
    notify();
  }

  function spend(c, amt = 1) {
    const k = keyOf(c);
    const n = Number(amt) || 0;
    if (!(k in state) || n <= 0) return;
    const prev = Math.round(state[k]);
    state[k] = clamp(state[k] - n, FLOOR, 100);
    save();
    if (Math.round(state[k]) !== prev) notify();
  }

  function set(c, val) {
    const k = keyOf(c);
    if (!(k in state)) return;
    state[k] = clamp(Number(val) || 0, FLOOR, 100);
    save();
    notify();
  }

  // 地上或桌上的单颗浆果与花生碎屑，台面边界复用小物件模块。
  const treats = [];
  let nextId = 1;
  let lastSnubAt = -999;
  let grabbed = null;

  const deskSurf = () => P().surf.desk;
  const floorSurf = () => P().surf.floor;
  const floorY = () => floorSurf().y;
  const onSurface = (t) => t.on === 'floor' || t.on === 'desk';

  function makeDots(cols = CRUMB_COLS) {
    const pts = [[0, 0, 0], [2, 0, 1], [4, 0, 0], [6, -1, 1], [5, 0, 0]];
    return pts.map(([dx, dy, ci]) => ({
      dx: dx + (chance(0.3) ? (chance(0.5) ? 1 : -1) : 0),
      dy,
      col: cols[ci],
    }));
  }

  function trimOldTreats() {
    while (treats.length >= MAX_TREATS) {
      const idx = treats.findIndex((t) => onSurface(t) && t !== grabbed && !Nest.crow?.busyWith(t) && !Nest.fish?.busyWith(t));
      if (idx < 0) break;
      treats.splice(idx, 1);
    }
  }

  function dropTreat(kind, x, y, vx = 0, vy = -10) {
    trimOldTreats();
    const isBerry = kind === 'berry';
    const isFlake = kind === 'flake';
    const bnd = P().bounds;
    const fl = floorSurf();
    const t = {
      id: `treat_${nextId++}`,
      kind: isBerry ? 'berry' : isFlake ? 'flake' : 'crumb',
      w: isBerry ? 2 : 7,
      h: isBerry ? 3 : 2,
      x: clamp(x, fl.x0, bnd.xMax),
      y: clamp(y, 8, floorY()),
      vx,
      vy,
      on: 'fall',
      by: null,
      age: 0,
      freshAt: Nest.clock,
      snubbedAt: -999,
      hop: 0,
      dots: isBerry ? null : makeDots(isFlake ? FLAKE_COLS : CRUMB_COLS),
    };
    treats.push(t);
    return t;
  }

  function releaseTreat(t) {
    if (t.by && t.by.carrying === t) t.by.carrying = null;
    t.by = null;
  }

  function removeTreat(t) {
    const idx = treats.indexOf(t);
    if (idx >= 0) treats.splice(idx, 1);
    if (grabbed === t) grabbed = null;
    releaseTreat(t);
  }

  function dropCarriedTreat(t) {
    releaseTreat(t);
    Object.assign(t, { on: 'fall', vx: 0, vy: 0 });
  }

  Nest.onDrop((who) => {
    for (const t of treats) {
      if (t.on === 'carried' && t.by === who) dropCarriedTreat(t);
    }
  });

  function stepFall(t, dt) {
    const desk = deskSurf();
    const fl = floorSurf();
    const bnd = P().bounds;
    const fy = fl.y;
    const y0 = t.y;
    t.vy += GRAV * dt;
    t.x += t.vx * dt;
    t.y += t.vy * dt;
    if (t.x < fl.x0 || t.x + t.w > fl.x1) {
      t.x = clamp(t.x, fl.x0, fl.x1 - t.w);
      t.vx = -t.vx * 0.45;
    }
    if (t.vy <= 0) return;
    const cx = t.x + t.w / 2;
    if (Nest.inBowl(cx, t.y - 1)) {
      Nest.fx.splash(cx, Nest.BOWL.y - Nest.BOWL.r + 3, 5);
      t.vx = cx < Nest.BOWL.x ? -35 : 35;
      t.vy = -50;
      t.y = Nest.BOWL.y - Nest.BOWL.r;
      return;
    }
    if (t.kind !== 'flake' && desk && y0 <= desk.y && t.y >= desk.y && cx >= desk.x0 + 2 && cx <= desk.x1 - 2) {
      t.y = desk.y;
      t.x = clamp(Math.round(t.x), desk.x0 + 2, desk.x1 - t.w - 2);
      t.vx = t.vy = 0;
      t.on = 'desk';
      t.hop = 0.14;
      t.freshAt = Nest.clock;
      return;
    }
    if (t.y < fy) return;
    t.y = fy;
    if (t.kind === 'berry' && t.vy > 55) {
      t.vy = -t.vy * 0.3;
      t.vx *= 0.5;
      return;
    }
    t.x = clamp(Math.round(t.x), Math.max(bnd.xMin, fl.x0), Math.min(bnd.xMax, fl.x1) - t.w);
    t.vx = t.vy = 0;
    t.on = 'floor';
    t.hop = 0.12;
    t.freshAt = Nest.clock;
  }

  // 乌鸦走到桌边或地面靠近吃的，吃饱扭头不吃，饿时叼浆果或啄花生碎屑。
  function approachTreat(c, t, standOff, onReady, nearKeep = 0) {
    const ch = Nest.propsKit.crowHelpers;
    const tcx = t.x + t.w / 2;
    c.claim(t);
    if (t.on === 'desk') {
      if (!hasPlace('desk')) return finishTreat(c);
      const spot = Math.max(deskSurf().x0 + 6, Math.round(tcx - standOff));
      ch.onDesk(c, spot, onReady);
      return;
    }
    const walkFloor = (w) => {
      const side = tcx - standOff >= w.xMin ? -1 : 1;
      const dest = nearKeep && Math.abs(tcx - w.x) <= nearKeep
        ? w.x
        : clamp(tcx + side * standOff, w.xMin, w.xMax);
      if (Math.abs(dest - w.x) < 2) onReady(w);
      else w.goTo(dest, () => onReady(w));
    };
    if (ch.atDesk(c)) ch.offDesk(c, walkFloor);
    else if (ch.atStand(c)) ch.offStand(c, walkFloor);
    else walkFloor(c);
  }

  const finishTreat = (w) => Nest.propsKit.crowHelpers.backDown(w);

  function crowSnub(c, t) {
    if (!treats.includes(t) || !onSurface(t)) return finishTreat(c);
    approachTreat(c, t, 10, (w) => {
      if (!treats.includes(t) || !onSurface(t)) return finishTreat(w);
      w.face = t.x + t.w / 2 >= w.x ? 1 : -1;
      t.snubbedAt = Nest.clock;
      lastSnubAt = Nest.clock;
      const pose = w.y < w.floor - 1 ? {} : { floor: true };
      seq(w, [
        { d: 0.35, img: 'crow_lean', dy: 1 },
        { d: 0.15, img: null, dy: 0, kick: 1.2 },
        { d: 1.8, img: 'crow_snub', kick: -1.2, on: (q) => Nest.fx.dots(q.x - q.face * 3, q.y - 17) },
        { d: 0.3, img: null },
      ], pose, (q) => (q.y < q.floor - 1 ? finishTreat(q) : q.idle(rnd(1.2, 2.5))));
    }, 18);
  }

  function crowEatTreat(c, t) {
    if (!treats.includes(t) || !onSurface(t) || !c.canCarry(t)) return false;
    approachTreat(c, t, 9, (w) => {
      if (!treats.includes(t) || !onSurface(t)) return finishTreat(w);
      w.face = t.x + t.w / 2 >= w.x ? 1 : -1;
      const wasHungry = isHungry(w);
      const pose = w.y < w.floor - 1 ? {} : { floor: true };

      if (t.kind === 'berry') {
        let ate = false;
        seq(w, [
          { d: 0.14, kick: 1.4 },
          {
            d: 0.24, img: 'crow_lean', dy: 1, kick: -1.4,
            on: (q) => {
              if (!treats.includes(t) || !onSurface(t) || !q.canCarry(t)) return;
              t.on = 'carried';
              t.by = q;
              q.carrying = t;
            },
          },
          { d: 0.65, img: 'crow_peck', dy: 0, kick: 1.2 },
          {
            d: 0.24, img: 'crow_lean', dy: 1, kick: -1.4,
            on: (q) => {
              if (t.by !== q) return;
              const bx = q.x + q.face * 8, by = q.y - 7;
              for (let k = 0; k < 3; k++) {
                Nest.fx.add({ x: bx + rnd(-1, 1), y: by, vx: rnd(-6, 6), vy: -rnd(4, 8), g: 45, life: 0.45, color: BERRY_CRUMB[k % 2] });
              }
              removeTreat(t);
              eat(q, 18);
              ate = true;
            },
          },
          {
            d: 0.75, img: 'crow_happy', dy: 0, kick: -1.4,
            on: (q) => {
              if (!ate) { q.act.dur = 0; return; }
              if (wasHungry) Nest.fx.heart(q.x + q.face * 2, q.y - 19);
            },
          },
          { d: 0.2, img: null },
        ], pose, finishTreat);
        return;
      }

      const peck = (idx) => ({
        d: 0.24, img: 'crow_lean', dy: 1, kick: 1.2,
        on: () => {
          if (!treats.includes(t)) return;
          if (t.dots && t.dots.length > 1) t.dots.pop();
          Nest.fx.add({
            x: t.x + rnd(0, t.w),
            y: t.y - 1,
            vx: rnd(-6, 6),
            vy: -rnd(4, 7),
            g: 42,
            life: 0.42,
            color: CRUMB_COLS[idx % 2],
          });
        },
      });
      const up = { d: 0.24, img: null, dy: 0 };
      let ate = false;
      seq(w, [
        { d: 0.14, kick: 1.2 },
        peck(0), up, peck(1), up, peck(2),
        {
          d: 0.2, img: null, dy: 0,
          on: (q) => {
            if (!treats.includes(t)) return;
            removeTreat(t);
            eat(q, 14);
            ate = true;
          },
        },
        {
          d: 0.7, img: 'crow_happy', kick: -1.4,
          on: (q) => {
            if (!ate) { q.act.dur = 0; return; }
            if (wasHungry) Nest.fx.heart(q.x + q.face * 2, q.y - 19);
          },
        },
        { d: 0.2, img: null },
      ], pose, finishTreat);
    });
    return true;
  }

  function findTreatForCrow(c, freshOnly = false) {
    const full = isFull(c);
    if (full && Nest.clock - lastSnubAt < 5) return null;
    const pool = treats.filter((t) => {
      if (t.kind === 'flake' || !onSurface(t)) return false;
      if (t.on === 'desk' && !hasPlace('desk')) return false;
      if (freshOnly && Nest.clock - t.freshAt > 4) return false;
      if (full) {
        if (t.snubbedAt > 0 || Nest.clock - t.freshAt > 10) return false;
        return t.on === 'floor' ? Math.abs(t.x - c.x) <= 46 : Math.abs(t.x - c.x) <= 32;
      }
      return true;
    });
    if (!pool.length) return null;
    pool.sort((a, b) => Math.abs(a.x - c.x) - Math.abs(b.x - c.x));
    return pool[0];
  }

  function crowReact(c, t) {
    if (!c || !t || !c.isFree() || Nest.life.sleepy(c)) return false;
    if (isFull(c)) {
      crowSnub(c, t);
      return true;
    }
    return crowEatTreat(c, t);
  }

  function findFlakeForFish(f, freshOnly = false) {
    if (isFull(f)) return null;
    const pool = treats.filter((t) => {
      if (t.kind !== 'flake' || t.on !== 'floor') return false;
      if (freshOnly && Nest.clock - t.freshAt > 4) return false;
      return true;
    });
    if (!pool.length) return null;
    pool.sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x));
    return pool[0];
  }

  function fishEatFlake(f, t) {
    if (!treats.includes(t) || t.on !== 'floor') return false;
    const tcx = t.x + t.w / 2;
    const side = tcx - 8 >= f.xMin ? -1 : 1;
    const dest = clamp(tcx + side * 8, f.xMin, f.xMax);
    f.claim(t);
    const eatNow = (w) => {
      if (!treats.includes(t) || t.on !== 'floor') return w.idle();
      w.face = tcx >= w.x ? 1 : -1;
      const wasHungry = isHungry(w);
      const peck = (idx) => ({
        d: 0.24, img: 'fish_push', dy: 1, kick: 1.2,
        on: () => {
          if (!treats.includes(t)) return;
          if (t.dots && t.dots.length > 1) t.dots.pop();
          Nest.fx.add({
            x: t.x + rnd(0, t.w),
            y: t.y - 1,
            vx: rnd(-5, 5),
            vy: -rnd(4, 6),
            g: 40,
            life: 0.4,
            color: FLAKE_COLS[idx % 2],
          });
        },
      });
      const up = { d: 0.22, img: null, dy: 0 };
      let ate = false;
      seq(w, [
        { d: 0.14, kick: 1.2 },
        peck(0), up, peck(1), up, peck(2),
        {
          d: 0.2, img: null, dy: 0,
          on: (q) => {
            if (!treats.includes(t)) return;
            removeTreat(t);
            eat(q, 20);
            ate = true;
          },
        },
        {
          d: 0.7, img: 'fish_happy', kick: -1.4,
          on: (q) => {
            if (!ate) { q.act.dur = 0; return; }
            if (wasHungry) Nest.fx.heart(q.x - 1, q.y - 16);
          },
        },
        { d: 0.2, img: null },
      ], { floor: true }, (q) => q.idle());
    };
    if (Math.abs(dest - f.x) < 2) eatNow(f);
    else f.goTo(dest, () => eatNow(f));
    return true;
  }

  // 发呆时的饿值决策，乌鸦优先处理掉出的吃的，小鱼饿了会跳缸等喂或委屈讨食。
  function decide(c) {
    if (c === Nest.crow) {
      const t = findTreatForCrow(c, false);
      return t ? crowReact(c, t) : false;
    }
    if (c === Nest.fish && !hasPlace('bowl') && !Nest.life.sleepy(c) && c.isFree()) {
      const fl = findFlakeForFish(c, false);
      if (fl) return fishEatFlake(c, fl);
    }
    if (c === Nest.fish && isHungry(c) && !Nest.life.sleepy(c) && c.isFree() && chance(0.22)) {
      if (hasPlace('bowl') && chance(0.55)) {
        const b = Nest.BOWL;
        c.goTo(b.enterX, () => c.jumpTo(b.x, b.y + 6, 0.5, 14, () => c.dunk(rnd(7, 12))));
      } else {
        seq(c, [
          { d: 1.5, img: 'fish_hungry', kick: -1.1, on: (w) => Nest.fx.bubble(w.x + w.face * 5, w.y - 9) },
          { d: 0.25, img: null },
        ], { floor: true }, (w) => w.idle(rnd(1, 2.5)));
      }
      return true;
    }
    return false;
  }

  function update(dt) {
    const simDt = dt * (Nest.simScale || 1);
    let changed = false;
    for (const c of Nest.creatures) {
      const rate = c.inBed() ? SLEEP_DROP : AWAKE_DROP[c.name];
      const prev = Math.round(state[c.name]);
      state[c.name] = clamp(state[c.name] - rate * simDt, FLOOR, 100);
      if (Math.round(state[c.name]) !== prev) changed = true;
    }
    if (changed) notify();
    saveTimer += dt;
    if (saveTimer >= SAVE_EVERY) {
      saveTimer = 0;
      save();
    }

    for (let i = treats.length - 1; i >= 0; i--) {
      const t = treats[i];
      if (t.hop) t.hop = Math.max(0, t.hop - dt);
      if (t.on === 'fall') {
        stepFall(t, dt);
      } else if (t.on === 'held') {
        t.x = Math.round(Nest.hand.x - t.w / 2);
        t.y = Math.round(Nest.hand.y + t.h / 2);
      } else if (t.on === 'carried') {
        if (!t.by || t.by.carrying !== t || !['walk', 'hop', 'jump', 'act'].includes(t.by.state)) {
          dropCarriedTreat(t);
        } else {
          const b = t.by.beakPos(10);
          t.x = Math.round(b.x - t.w / 2 - t.by.face);
          t.y = Math.round(b.y + t.h);
        }
      } else {
        t.age += dt;
        if (t.age > TREAT_TTL && t !== grabbed && !Nest.crow?.busyWith(t) && !Nest.fish?.busyWith(t)) treats.splice(i, 1);
      }
    }

    const crow = Nest.crow;
    if (crow && crow.state === 'idle' && crow.isFree() && !Nest.life.sleepy(crow)) {
      const fresh = findTreatForCrow(crow, true);
      if (fresh && Nest.clock - fresh.freshAt >= 0.35) crowReact(crow, fresh);
    }
    const fish = Nest.fish;
    if (!hasPlace('bowl') && fish && fish.state === 'idle' && fish.isFree() && !Nest.life.sleepy(fish)) {
      const fresh = findFlakeForFish(fish, true);
      if (fresh && Nest.clock - fresh.freshAt >= 0.35) fishEatFlake(fish, fresh);
    }
  }

  function drawOne(ctx, t) {
    const x = Math.round(t.x);
    const y = Math.round(t.y - t.h - (t.hop > 0.05 ? 1 : 0));
    if (t.kind === 'berry') {
      const im = Nest.img.berry_one;
      if (!im) return;
      if (t.on === 'carried' && t.by && t.by.face < 0) {
        ctx.save();
        ctx.translate(x + im.width, y);
        ctx.scale(-1, 1);
        ctx.drawImage(im, 0, 0);
        ctx.restore();
        return;
      }
      ctx.drawImage(im, x, y);
      return;
    }
    for (const d of t.dots || []) {
      ctx.fillStyle = d.col;
      ctx.fillRect(x + d.dx, Math.round(t.y) - 1 + d.dy, 1, 1);
    }
  }

  function draw(ctx, layer) {
    for (const t of treats) {
      if (layer === 'back' && t.on === 'desk') drawOne(ctx, t);
      else if (layer === 'front' && (t.on === 'fall' || t.on === 'held')) drawOne(ctx, t);
    }
  }

  function drawCarried(ctx, who) {
    for (const t of treats) {
      if (t.on === 'carried' && t.by === who) drawOne(ctx, t);
    }
  }

  // 鼠标拎起地上的单颗浆果递给乌鸦。
  const handle = {
    hit(x, y) {
      grabbed = treats.slice().reverse().find((t) =>
        t.kind === 'berry' && onSurface(t) &&
        Math.abs(x - (t.x + t.w / 2)) <= 5 && Math.abs(y - (t.y - t.h / 2)) <= 5) || null;
      return !!grabbed;
    },
    center: () => (grabbed ? { x: grabbed.x + grabbed.w / 2, y: grabbed.y - grabbed.h / 2 } : { x: 0, y: 0 }),
    pickUp() {
      const t = grabbed;
      if (!t || !treats.includes(t)) { grabbed = null; return; }
      Object.assign(t, { on: 'held', vx: 0, vy: 0, hop: 0, snubbedAt: -999 });
      for (const c of Nest.creatures) {
        if (c.busyWith(t) || c.carrying === t) c.interrupt();
      }
    },
    throwAt(x, yTop, vx, vy) {
      const t = grabbed;
      grabbed = null;
      if (!t || !treats.includes(t)) return;
      Object.assign(t, { on: 'fall', x: x - t.w / 2, y: yTop + t.h, vx: vx * 0.55, vy: vy * 0.55, age: 0, snubbedAt: -999 });
    },
    poke() {
      const t = grabbed;
      grabbed = null;
      if (!t || !treats.includes(t)) return;
      t.hop = 0.16;
      t.freshAt = Nest.clock;
      t.snubbedAt = -999;
    },
  };

  Nest.feed = {
    LINES,
    value,
    isFull,
    isHungry,
    isStarving,
    isEating: (c) => {
      if (!c) return false;
      if (c.state === 'act' && Array.isArray(c.busy)) {
        if (c.busy.some((b) => treats.includes(b) || (b && ['berry', 'nut', 'fishfood'].includes(b.id)))) return true;
      }
      return false;
    },
    eat,
    spend,
    set,
    dropTreat,
    clearTreats: () => { treats.length = 0; grabbed = null; },
    decide,
    update,
    draw,
    drawOne,
    drawCarried,
    floorItems: () => treats.filter((t) => t.on === 'floor'),
    treats,
    handle,
    onChange: (fn) => { if (typeof fn === 'function') listeners.push(fn); },
    demo: {
      set: (name, val) => set(name, val),
      dropBerry: (x, y) => dropTreat('berry', x ?? 58, y ?? 52, rnd(-8, 8), -12),
      dropCrumb: (x, y) => dropTreat('crumb', x ?? 62, y ?? 52, rnd(-8, 8), -10),
      dropFlake: (x, y) => dropTreat('flake', x ?? 64, y ?? 52, rnd(-6, 6), -10),
      clearTreats: () => { treats.length = 0; grabbed = null; },
      snub: () => {
        set('crow', 95);
        const t = dropTreat('berry', clamp(Nest.crow.x + 12, 16, 104), floorY(), 0, 0);
        t.on = 'floor';
        crowSnub(Nest.crow, t);
      },
    },
  };
})();
