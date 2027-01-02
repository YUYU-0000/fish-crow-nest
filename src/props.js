// 能拿起来挪的小物件，包含浆果罐，绿植，花生罐，鱼食罐和盖子。
(() => {
  const { rnd, chance, clamp } = Nest;
  const P = () => Nest.place;
  const hasPlace = (...k) => Nest.hasPlace(...k);
  const ART = Nest.PROP_ART;
  const kit = {};

  const surf = () => P().surf;
  const nestSpot = () => P().nest?.propSpot || null;
  const SHELF_IDS = ['berry', 'plant', 'nut'];
  const LID = { berry: 'berry_lid', nut: 'nut_lid', fishfood: 'fishfood_lid' };
  const FLAKE = ['#E8A04A', '#F2C46A'];
  const GRAV = 260;
  const SAVE_KEY = 'nest.props';

  const ALL_IDS = ['berry', 'plant', 'nut', 'fishfood'];
  const make = (id, on, x) => {
    const a = ART[id];
    const sf = surf();
    return {
      id, w: a.rows[0].length, h: a.rows.length, x, y: sf[on] ? sf[on].y : 0, on, open: false, vx: 0, vy: 0,
      slide: 0, hop: 0, lift: 0, by: null, ox: 0, ovx: 0, oy: 0, ovy: 0, ax: null, ay: null, avx: 0, avy: 0,
    };
  };
  const items = [
    ...ALL_IDS.map((id) => {
      const h = P().propsHome[id];
      return h ? make(id, h[0], h[1]) : make(id, 'away', 0);
    }),
    ...Object.values(LID).map((id) => make(id, 'jar', 0)),
  ];
  const byId = (id) => items.find((p) => p.id === id);
  const cx = (p) => p.x + p.w / 2;
  const free = (p) => !p.showHidden && !p.showLocked && ['shelf', 'desk', 'stand', 'floor'].includes(p.on);
  const isLid = (p) => p.id.endsWith('_lid');
  const lidOf = (jar) => byId(LID[jar.id]);
  const jarOf = (lid) => byId(lid.id.replace('_lid', ''));
  const art = (p) => ART[p.open ? `${p.id}_open` : p.id];

  function setOpen(jar, open) {
    jar.open = open;
    jar.h = art(jar).rows.length;
  }

  // 读写摆放和乌鸦喜好。
  const mind = { taste: SHELF_IDS.slice().sort(() => Math.random() - 0.5), tasteDay: null, insisted: 0, lastCrowLayout: null };

  const roomKey = (theme = Nest.room?.theme || 'home') => (theme === 'home' ? SAVE_KEY : `${SAVE_KEY}.${theme}`);

  function save(theme = Nest.room?.theme || 'home') {
    const homeMap = Nest.placeOf(theme).propsHome || {};
    const keep = (p) => (isLid(p) ? !!homeMap[jarOf(p).id] : !!homeMap[p.id]);
    const list = theme === 'home' ? items : items.filter(keep);
    const fl = Nest.placeOf(theme).surf.floor;
    Nest.store.set(roomKey(theme), {
      items: list.map((p) => {
        const onVal = free(p) || p.on === 'jar' || p.on === 'nest' ? p.on : 'floor';
        const px = onVal === 'floor' ? clamp(Math.round(p.x), fl.x0, fl.x1 - p.w) : Math.round(p.x);
        return { id: p.id, on: onVal, x: px, open: p.open };
      }),
      ...mind,
    });
  }

  function loadRoom(theme = Nest.room?.theme || 'home') {
    const pl = Nest.placeOf(theme);
    const sf = pl.surf;
    const homeMap = pl.propsHome || {};
    for (const p of items) {
      p.vx = p.vy = p.slide = p.hop = p.lift = 0;
      p.by = null; p.bonk = null; p.onLand = null; p.parkedBy = null;
      p.showHidden = false; p.showLocked = false;
      p.ox = p.ovx = p.oy = p.ovy = 0; p.ax = null;
      if (isLid(p)) {
        const jar = jarOf(p);
        p.on = homeMap[jar.id] ? 'jar' : 'away';
        p.x = 0; p.y = 0;
      } else if (homeMap[p.id]) {
        const [where, hx] = homeMap[p.id];
        p.on = where; p.x = hx; p.y = sf[where] ? sf[where].y : sf.floor.y;
        setOpen(p, false);
      } else {
        p.on = 'away'; p.x = 0; p.y = 0;
        setOpen(p, false);
      }
    }
    const s = Nest.store.get(roomKey(theme), null);
    if (s) {
      for (const q of s.items || []) {
        const p = byId(q.id);
        if (!p || p.on === 'away') continue;
        if (q.on === 'jar' || q.on === 'nest') { p.on = q.on; continue; }
        if (!sf[q.on]) continue;
        p.on = q.on; p.x = q.x; p.y = sf[q.on].y;
        if (LID[p.id]) setOpen(p, !!q.open);
      }
      if (theme === 'home') {
        if (Array.isArray(s.taste) && s.taste.length === SHELF_IDS.length && SHELF_IDS.every((id) => s.taste.includes(id))) {
          mind.taste = s.taste;
        }
        mind.tasteDay = s.tasteDay || null;
        mind.insisted = s.insisted || 0;
        mind.lastCrowLayout = s.lastCrowLayout || null;
      }
    }
    for (const [jarId, lidId] of Object.entries(LID)) {
      const jar = byId(jarId), lid = byId(lidId);
      if (jar.on === 'away') { lid.on = 'away'; continue; }
      setOpen(jar, lid.on !== 'jar');
    }
  }

  function saveRoom(theme = Nest.room?.theme || 'home') {
    const fl = Nest.placeOf(theme).surf.floor;
    for (const p of items) {
      p.showHidden = false;
      p.showLocked = false;
      if (p.on === 'away') continue;
      if (p.on === 'carried' || p.on === 'held' || p.on === 'fall') {
        release(p);
        p.on = 'floor';
        p.y = fl.y;
        p.x = clamp(Math.round(p.x), fl.x0, fl.x1 - p.w);
        p.vx = p.vy = p.slide = p.hop = p.lift = 0;
        still(p);
      }
    }
    save(theme);
  }

  loadRoom(Nest.room?.theme || 'home');

  // 台面排布，叠住了往最近空位让一让，鱼缸架上顺手避开鱼缸玻璃中间。
  const on = (where) => items.filter((p) => p.on === where).sort((a, b) => a.x - b.x);
  const overlaps = (p, x, list) => list.some((q) => q !== p && x < q.x + q.w + 1 && q.x < x + p.w + 1);
  const inSurfBlock = (p, where, x) => {
    if (where === 'stand') {
      const sp = P().bowl?.span;
      if (sp && x + p.w > sp.x0 && x < sp.x1) return true;
    }
    const bl = surf()[where]?.block;
    return !!bl && x + p.w > bl.x0 && x < bl.x1;
  };
  function fitX(p, where, x) {
    const s = surf()[where], list = on(where).filter((q) => q !== p);
    x = clamp(Math.round(x), s.x0, s.x1 - p.w);
    for (let d = 0; d <= s.x1 - s.x0; d++) {
      for (const t of [x - d, x + d]) {
        if (t >= s.x0 && t <= s.x1 - p.w && !inSurfBlock(p, where, t) && !overlaps(p, t, list)) return t;
      }
    }
    if (!surf()[where].block) return where === 'stand' && P().bowl ? (x < P().bowl.x ? s.x0 : s.x1 - p.w) : x;
    const touches = (t) => list.some((q) => q !== p && t < q.x + q.w && q.x < t + p.w);
    for (let d = 0; d <= s.x1 - s.x0; d++) {
      for (const t of [x - d, x + d]) {
        if (t >= s.x0 && t <= s.x1 - p.w && !inSurfBlock(p, where, t) && !touches(t)) return t;
      }
    }
    for (let d = 0; d <= s.x1 - s.x0; d++) {
      for (const t of [x - d, x + d]) {
        if (t >= s.x0 && t <= s.x1 - p.w && !inSurfBlock(p, where, t)) return t;
      }
    }
    return where === 'stand' && P().bowl ? (x < P().bowl.x ? s.x0 : s.x1 - p.w) : x;
  }

  // 下落，落定和滑动。
  function capIfOnJar(lid) {
    const jar = jarOf(lid);
    if (!jar.open || !free(jar) || Math.abs(cx(lid) - cx(jar)) > 3 || Math.abs(lid.y - (jar.y - jar.h)) > 2) return false;
    lid.on = 'jar'; lid.vx = lid.vy = 0;
    setOpen(jar, false);
    jar.hop = 0.18;
    save();
    return true;
  }

  function settle(p, where, y) {
    const fl = surf().floor;
    p.vx = p.vy = 0;
    p.bonk = null;
    p.on = where; p.y = y;
    p.x = where === 'floor' ? clamp(Math.round(p.x), fl.x0, fl.x1 - p.w) : fitX(p, where, p.x);
    p.hop = 0.15;
    save();
    if (p.onLand) { const fn = p.onLand; p.onLand = null; fn(p); }
  }

  function fall(p, dt) {
    const sf = surf();
    const y0 = p.y;
    p.vy += GRAV * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.x < 4 || p.x + p.w > 116) { p.x = clamp(p.x, 4, 116 - p.w); p.vx = -p.vx * 0.5; }
    if (p.vy <= 0) return;
    if (Nest.inBowl(cx(p), p.y - 2)) {
      Nest.fx.splash(cx(p), Nest.BOWL.y - Nest.BOWL.r + 3, 6);
      p.vx = cx(p) < Nest.BOWL.x ? -40 : 40; p.vy = -60; p.y = Nest.BOWL.y - Nest.BOWL.r;
      return;
    }
    if (isLid(p) && capIfOnJar(p)) return;
    if (p.bonk && p.bonk.hit.alive()) {
      const f = p.bonk.who;
      if (Math.abs(cx(p) - f.x) <= 6 && p.y >= f.y - 10) {
        const hit = p.bonk.hit;
        p.bonk = null;
        p.y = f.y - 11; p.vy = -55; p.vx = 30;
        return hit();
      }
    }
    for (const where of ['shelf', 'desk', 'stand']) {
      const s = sf[where];
      if (s && y0 <= s.y && p.y >= s.y && cx(p) >= s.x0 && cx(p) <= s.x1) return settle(p, where, s.y);
    }
    if (p.y < sf.floor.y) return;
    p.y = sf.floor.y;
    if (p.vy > 50) {
      p.vy = -p.vy * 0.35; p.vx *= 0.5;
      if (p.id === 'plant') {
        for (let k = 0; k < 3; k++) Nest.fx.add({ x: cx(p) + rnd(-2, 2), y: p.y - 1, vy: -rnd(4, 8), life: 0.35, color: '#7A5434' });
      }
      return;
    }
    settle(p, 'floor', sf.floor.y);
  }

  function slide(p, dt) {
    const s = surf()[p.on];
    p.x += p.slide * dt;
    p.slide *= Math.exp(-7 * dt);
    if (p.x < s.x0 || p.x + p.w > s.x1) { p.x = clamp(p.x, s.x0, s.x1 - p.w); p.slide = 0; }
    if (Math.abs(p.slide) < 3) {
      p.slide = 0;
      p.x = p.on === 'floor' ? Math.round(p.x) : fitX(p, p.on, p.x);
      if (p.on === 'floor') Nest.fx.dust(cx(p), p.y, 2);
      save();
    }
  }
  const push = (p, dist) => { p.slide = dist * 7; p.hop = 0.12; };

  // 叼着和拿着时的跟随晃动。
  const release = (p) => { if (p.by) p.by.carrying = null; p.by = null; };
  const drop = (p) => { release(p); Object.assign(p, { on: 'fall', vx: 0, vy: 0, lift: 0 }); };
  const beak = (c) => c.beakPos(8);
  function follow(p, x, y, dt) {
    if (p.ax === null || dt <= 0) { p.ax = x; p.ay = y; p.avx = p.avy = 0; }
    const vx = (x - p.ax) / Math.max(dt, 1e-3), vy = (y - p.ay) / Math.max(dt, 1e-3);
    const fx = -(vx - p.avx) * 0.6, fy = -(vy - p.avy) * 0.6;
    p.ax = x; p.ay = y; p.avx = vx; p.avy = vy;
    p.ovx += (-140 * p.ox - 9 * p.ovx + fx) * dt; p.ox = clamp(p.ox + p.ovx * dt, -2, 2);
    p.ovy += (-140 * p.oy - 9 * p.ovy + fy) * dt; p.oy = clamp(p.oy + p.ovy * dt, -2, 2);
    p.x = Math.round(x - p.w / 2); p.y = Math.round(y) + p.lift;
  }
  const still = (p) => { p.ox = p.ovx = p.oy = p.ovy = 0; p.ax = null; };

  // 撒鱼食和拿着罐子在缸上晃。
  const B = () => Nest.BOWL;
  const overBowl = (x, y) => {
    const b = B();
    return !!b && Math.abs(x - b.x) <= b.r - 2 && y < b.y - b.r + 4;
  };
  function sprinkle(x, y, n, reward = true) {
    if (!hasPlace('bowl')) return;
    const surface = B().y - 6;
    for (let k = 0; k < n; k++) {
      const fx0 = x + rnd(-2, 2);
      const fallDur = Math.max(0.05, (surface - y) / 40);
      Nest.fx.add({ x: fx0, y, vy: 40, life: fallDur, color: FLAKE[k % 2] });
      Nest.after(fallDur, () => Nest.fx.add({ x: fx0, y: surface, vy: 2.5, sway: 0.08, life: 2.6, color: FLAKE[k % 2] }));
    }
    if (!reward) return;
    const f = Nest.fish;
    const inWater = () => f.state === 'swim' || (f.state === 'act' && f.pose?.water);
    const rewardFish = () => {
      if (!inWater()) return;
      if (Nest.clock - (f.flakeFedAt || -99) < 2.5) return;
      f.flakeFedAt = Nest.clock;
      f.ateAt = Nest.clock;
      Nest.feed?.eat?.(f, 20);
      Nest.fx.heart(f.x - 1, f.y - 16);
    };
    if (inWater()) {
      if (f.state === 'swim') f.swimFor = Math.max(f.swimFor, f.t + 4);
      for (let k = 0; k < 4; k++) Nest.after(0.6 + k * 0.6, () => { if (inWater()) Nest.fx.bubble(f.x + f.face * 6, f.y - 6); }, f);
      Nest.after(2.8, rewardFish, f);
    } else if (f.isFree() && !Nest.life.sleepy(f)) {
      f.goTo(B().enterX, () => f.jumpTo(B().x, B().y + 6, 0.5, 14, () => {
        f.dunk(rnd(5, 8));
        Nest.after(2.0, rewardFish, f);
      }));
    }
  }

  const SHAKE_WAIT = 0.5, SWING = 6, SWING_SPEED = 60, SHAKE_CD = 0.22;
  function shake(p) {
    const isFish = p.id === 'fishfood';
    const hasBowl = hasPlace('bowl');
    const readyZone = isFish && hasBowl ? overBowl(cx(p), p.y - p.h) : p.y - p.h < surf().floor.y - 6;
    if (Nest.clock - p.heldAt < SHAKE_WAIT || !readyZone) { p.swingFrom = cx(p); p.shakeDir = 0; return; }
    const dir = Math.sign(p.avx);
    if (Math.abs(p.avx) < SWING_SPEED || dir === p.shakeDir) return;
    const far = Math.abs(cx(p) - p.swingFrom) >= SWING;
    p.shakeDir = dir; p.swingFrom = cx(p);
    if (!far) return;
    if (!p.open) {
      p.shakes = (p.shakes || 0) + 1;
      if (p.shakes < 2) return;
      p.shakes = 0;
      const lid = lidOf(p);
      setOpen(p, true);
      Object.assign(lid, { on: 'fall', x: p.x, y: p.y - p.h, vx: rnd(-30, 30), vy: -70 });
      return save();
    }
    if (Nest.clock - (p.shookAt || -99) < SHAKE_CD) return;
    p.shookAt = Nest.clock;
    if (isFish && hasBowl) sprinkle(cx(p), p.y - p.h, 3);
    else if (isFish) Nest.feed?.dropTreat?.('flake', cx(p) + rnd(-1, 1), p.y - p.h, dir * rnd(8, 16), -12);
    else Nest.feed?.dropTreat?.(p.id === 'berry' ? 'berry' : 'crumb', cx(p) + rnd(-1, 1), p.y - p.h, dir * rnd(8, 16), -12);
  }

  // 每帧更新与绘制。
  const api = {};
  let liftT = 0;
  api.update = (dt) => {
    liftT += dt;
    const step = liftT >= 0.08;
    if (step) liftT = 0;
    for (const p of items) {
      if (p.hop) p.hop = Math.max(0, p.hop - dt);
      if (p.lift && step) p.lift--;
      if (p.on === 'fall') fall(p, dt);
      else if (p.on === 'held') { follow(p, Nest.hand.x, Nest.hand.y + p.h / 2, dt); if (LID[p.id]) shake(p); }
      else if (p.on === 'carried') {
        if (!p.by || p.by.carrying !== p || !['walk', 'hop', 'jump', 'act'].includes(p.by.state)) drop(p);
        else { const b = beak(p.by); follow(p, b.x, b.y, dt); }
      } else if (p.slide) {
        if (surf()[p.on]) slide(p, dt);
        else p.slide = 0;
      }
    }
  };

  const looks = () => Nest.room.looks();
  const isTentFloorFishfood = (p) => p.id === 'fishfood' && !p.open && p.on === 'floor'
    && Nest.room?.theme === 'tent' && !p.showHidden && !!Nest.img.fishfood_up;
  function drawOne(ctx, p) {
    if (p.on === 'jar' || p.on === 'away' || p.showHidden) return;
    const ns = p.on === 'nest' ? nestSpot() : null;
    const x = ns ? ns.x : Math.round(p.x + p.ox);
    const y = ns ? ns.y - p.h : Math.round(p.y + p.oy - p.h - (p.hop > 0.05 ? 1 : 0));
    if (isTentFloorFishfood(p)) {
      Nest.light.drawImage(ctx, 'fishfood_up', Nest.img.fishfood_up, x - 1, y - 1);
      return;
    }
    const key = p.open ? `${p.id}_open` : p.id;
    for (const [look, a] of looks()) {
      ctx.globalAlpha = a;
      ctx.drawImage(Nest.light.sprite(key, art(p), x, y, look), x, y);
    }
    ctx.globalAlpha = 1;
  }
  api.drawShadow = (ctx) => {
    const p = byId('fishfood');
    if (!p || !isTentFloorFishfood(p)) return;
    const sx = Math.round(p.x + p.ox) - 2;
    const sy = Math.round(p.y + p.oy) + 1;
    Nest.drawShadow(ctx, sx + 4, sy, { exact: true, x: sx, w: 8, alpha: 0.231 / 0.294 });
  };
  api.drawOne = drawOne;
  api.floorItems = () => items.filter((p) => p.on === 'floor' && !p.showHidden);
  api.drawCarried = (ctx, who) => {
    for (const p of items) if (p.on === 'carried' && p.by === who) drawOne(ctx, p);
  };
  api.draw = (ctx, layer) => {
    for (const p of items) {
      if (layer === 'back' && ['shelf', 'desk', 'stand'].includes(p.on)) drawOne(ctx, p);
      else if (layer === 'nest' && p.on === 'nest') drawOne(ctx, p);
      else if (layer === 'front' && (['held', 'fall'].includes(p.on) || (p.on === 'carried' && !p.by))) drawOne(ctx, p);
    }
  };

  // 鼠标点中与拿起，只打断正在弄这一样的那只。
  const HIT_W = 7, HIT_H = 9;
  const hitBox = (p) => {
    const px = Math.max(1, (HIT_W - p.w) / 2), py = Math.max(1, (HIT_H - p.h) / 2);
    return { x0: p.x - px, x1: p.x + p.w + px, y0: p.y - p.h - py, y1: p.y + py };
  };
  let grabbed = null;
  api.handle = {
    hit(x, y) {
      grabbed = items.slice().reverse().find((p) => {
        if (p.on === 'nest') {
          const ns = nestSpot();
          return !!ns && Math.abs(x - ns.x - 2) <= 3 && Math.abs(y - ns.y) <= 3;
        }
        const b = hitBox(p);
        return free(p) && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
      }) || null;
      return !!grabbed;
    },
    center: () => (grabbed.on === 'nest' ? { x: nestSpot().x + 2, y: nestSpot().y } : { x: cx(grabbed), y: grabbed.y - grabbed.h / 2 }),
    pickUp() {
      const p = grabbed;
      Object.assign(p, { on: 'held', hop: 0, slide: 0, bonk: null, onLand: null, parkedBy: null, heldAt: Nest.clock });
      still(p);
      for (const c of Nest.creatures) {
        if (c.busyWith(p) || c.carrying === p) c.interrupt();
      }
    },
    throwAt(x, yTop, vx, vy) {
      const p = grabbed;
      Object.assign(p, { on: 'fall', x: x - p.w / 2, y: yTop + p.h, vx: vx * 0.6, vy: vy * 0.6 });
      still(p);
      api.userMoved = Nest.clock;
    },
    poke() {
      const p = grabbed;
      p.hop = 0.18;
      if (p.id === 'plant') Nest.fx.add({ x: cx(p), y: p.y - p.h - 1, vy: -4, life: 0.4, color: '#78A562' });
    },
  };

  api.dropFrom = (c) => {
    for (const p of items) {
      if (p.parkedBy === c) p.parkedBy = null;
      if (p.on === 'carried' && p.by === c) drop(p);
    }
  };
  Nest.onDrop(api.dropFrom);

  api.bump = (x0, x1, dir) => {
    for (const p of items) {
      if (p.on !== 'desk' || cx(p) < x0 || cx(p) > x1 || !chance(0.6)) continue;
      Object.assign(p, { on: 'fall', vx: dir * rnd(30, 50), vy: -40 });
    }
  };

  Object.defineProperties(kit, {
    SURF: { get: () => P().surf, enumerable: true },
    NEST_SPOT: { get: () => P().nest?.propSpot || null, enumerable: true },
    DESK_Y: { get: () => P().surf.desk?.y, enumerable: true },
  });
  Object.assign(kit, {
    SHELF_IDS, LID, FLAKE, items, mind,
    byId, cx, free, isLid, lidOf, jarOf, setOpen, on, overlaps, fitX, push, release, drop, still, sprinkle, save,
  });
  Nest.propsKit = kit;

  api.decide = (c) => (c === Nest.fish ? api.fishDecide(c) : api.crowDecide(c));
  api.setShowState = (id, opts = {}) => {
    const p = byId(id);
    if (!p) return;
    if ('hidden' in opts) p.showHidden = !!opts.hidden;
    if ('locked' in opts) p.showLocked = !!opts.locked;
  };
  api.placeJarOnFloor = (id, x) => {
    const p = byId(id);
    if (!p) return;
    const fl = surf().floor;
    const lid = LID[p.id] ? lidOf(p) : null;
    p.showHidden = false;
    p.showLocked = false;
    release(p);
    still(p);
    p.vx = p.vy = p.slide = p.hop = p.lift = 0;
    p.bonk = null; p.onLand = null; p.parkedBy = null;
    if (lid) {
      release(lid);
      still(lid);
      lid.on = 'jar';
      lid.vx = lid.vy = lid.slide = lid.hop = 0;
    }
    setOpen(p, false);
    p.on = 'floor';
    p.x = clamp(Math.round(x), fl.x0, fl.x1 - p.w);
    p.y = fl.y;
    save();
  };
  api.saveRoom = saveRoom;
  api.loadRoom = loadRoom;
  api.items = items;
  api.demo = {
    move(id, where, x) { const p = byId(id); Object.assign(p, { on: where, x, y: surf()[where].y, slide: 0 }); },
    open(id, where) {
      const j = byId(id), l = lidOf(j);
      setOpen(j, true);
      Object.assign(l, { on: where || 'desk', x: where === 'floor' ? 60 : 72, y: surf()[where || 'desk'].y });
    },
    toNest(id) { byId(id).on = 'nest'; },
    sprinkle: (n) => { const b = B(); if (b) sprinkle(b.x, b.y - b.r - 6, n || 3); },
  };
  Nest.props = api;
})();
