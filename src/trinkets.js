// 窝里藏着的三样送礼小物，叼出后可掉落可拎起，最后能叼回窝里。
(() => {
  const { rnd, clamp, drawRows } = Nest;
  const P = () => Nest.place;
  const hasPlace = (...k) => Nest.hasPlace(...k);
  const seq = (...a) => Nest.acts.seq(...a);
  const floorPose = { floor: true };
  const nestPose = { nest: true };

  const ART = {
    sequin: { rows: ['.a.', 'aWa', '.a.'], pal: { a: '#F6C45C', W: '#FFFFFF' } },
    pebble: { rows: ['..kk.', '.kghk', 'kggdk', '.kkk.'], pal: { k: '#343038', g: '#C4BEB8', h: '#E8E4DE', d: '#8C8682' } },
    flower: { rows: ['.ppp.', 'ppypp', '.ppp.', '..s..', '.ss..'], pal: { p: '#F496AA', y: '#FFD660', s: '#60A058' } },
  };
  const floorY = () => P().trinketFloorY;
  const floorMinX = (pl = P()) => Math.max(pl.bounds.xMin, pl.surf.floor.x0);
  const SAVE_KEY = 'nest.trinkets';
  const roomKey = (theme = Nest.room?.theme || 'home') => (theme === 'home' ? SAVE_KEY : `${SAVE_KEY}.${theme}`);
  const GRAV = 260;

  const spots = P().nest.trinketSpots;
  const items = [
    { id: 'gift_sequin', kind: 'sequin', state: 'nest', x: spots[0].x, y: spots[0].y, vx: 0, vy: 0, hop: 0, by: null, thanked: false },
    { id: 'gift_pebble', kind: 'pebble', state: 'nest', x: spots[1].x, y: spots[1].y, vx: 0, vy: 0, hop: 0, by: null, thanked: false },
    { id: 'gift_flower', kind: 'flower', state: 'nest', x: spots[2].x, y: spots[2].y, vx: 0, vy: 0, hop: 0, by: null, thanked: false },
  ];
  let active = null;

  function save(theme = Nest.room?.theme || 'home') {
    const pl = Nest.placeOf(theme);
    const minX = floorMinX(pl);
    Nest.store.set(roomKey(theme), items.map((tr) => {
      const st = tr.state === 'nest' || tr.state === 'swallowed' || tr.state === 'visitor' || tr.state === 'lid' ? 'nest' : 'floor';
      const x = st === 'nest' ? Math.round(tr.x) : clamp(Math.round(tr.x), minX, pl.bounds.xMax);
      const y = st === 'nest' ? Math.round(tr.y) : pl.trinketFloorY;
      return { id: tr.id, state: st, x, y };
    }));
  }

  function saveRoom(theme = Nest.room?.theme || 'home') {
    active = null;
    const pl = Nest.placeOf(theme);
    const minX = floorMinX(pl);
    for (const tr of items) {
      if (tr.by && tr.by.carrying === tr) tr.by.carrying = null;
      tr.by = null;
      tr.vx = tr.vy = tr.hop = 0;
      tr.thanked = false;
      if (tr.state === 'swallowed' || tr.state === 'visitor' || tr.state === 'lid') {
        const th = pl.nest?.trinketHome || { x: 99, y: 56 };
        tr.state = 'nest';
        tr.x = th.x;
        tr.y = th.y;
      } else if (tr.state !== 'nest') {
        tr.state = 'floor';
        tr.x = clamp(Math.round(tr.x), minX, pl.bounds.xMax);
        tr.y = pl.trinketFloorY;
      }
    }
    save(theme);
  }

  function loadRoom(theme = Nest.room?.theme || 'home') {
    active = null;
    const pl = Nest.placeOf(theme);
    const sp = pl.nest?.trinketSpots || [{ x: 97, y: 56 }, { x: 99, y: 56 }, { x: 101, y: 56 }];
    const minX = floorMinX(pl);
    items.forEach((tr, i) => {
      if (tr.by && tr.by.carrying === tr) tr.by.carrying = null;
      tr.by = null;
      tr.state = 'nest';
      tr.x = sp[i].x;
      tr.y = sp[i].y;
      tr.vx = tr.vy = tr.hop = 0;
      tr.thanked = false;
    });
    const saved = Nest.store.get(roomKey(theme), null);
    if (!Array.isArray(saved)) return;
    for (const q of saved) {
      const tr = items.find((t) => t.id === q.id);
      if (!tr) continue;
      if (q.state === 'floor') {
        tr.state = 'floor';
        tr.x = clamp(+q.x || minX, minX, pl.bounds.xMax);
        tr.y = pl.trinketFloorY;
      }
    }
  }

  loadRoom(Nest.room?.theme || 'home');

  function take(c, tr) {
    if (!tr || !c.canCarry(tr)) return false;
    if (tr.by && tr.by !== c && tr.by.carrying === tr) tr.by.carrying = null;
    tr.state = 'beak';
    tr.by = c;
    tr.vx = tr.vy = tr.hop = 0;
    c.carrying = tr;
    return true;
  }

  function release(tr, nextState, extra = null) {
    if (!tr) return;
    if (tr.by && tr.by.carrying === tr) tr.by.carrying = null;
    tr.by = null;
    tr.state = nextState;
    if (extra) Object.assign(tr, extra);
    if (nextState === 'nest' || nextState === 'floor') save();
  }

  function drop(tr) {
    if (!tr) return;
    if (active === tr) active = null;
    release(tr, 'fall', {
      x: clamp(tr.x, 10, 110),
      y: Math.min(floorY() - 2, tr.y),
      vx: rnd(-20, 20),
      vy: -22,
      hop: 0,
      thanked: false,
    });
  }

  function update(dt) {
    const bnd = P().bounds;
    const fy = floorY();
    for (const tr of items) {
      if (tr.hop) tr.hop = Math.max(0, tr.hop - dt);
      if (tr.state === 'beak') {
        if (!tr.by || tr.by.carrying !== tr || !['walk', 'hop', 'jump', 'act', 'idle'].includes(tr.by.state)) {
          drop(tr);
        } else {
          const b = tr.by.beakPos(7);
          tr.x = b.x;
          tr.y = b.y;
        }
      } else if (tr.state === 'held') {
        tr.x = Nest.hand.x;
        tr.y = Nest.hand.y + 2;
      } else if (tr.state === 'fall') {
        const y0 = tr.y;
        tr.vy += GRAV * dt;
        tr.x += tr.vx * dt;
        tr.y += tr.vy * dt;
        if (tr.x < bnd.xMin || tr.x > bnd.xMax) {
          tr.x = clamp(tr.x, bnd.xMin, bnd.xMax);
          tr.vx = -tr.vx * 0.5;
        }
        if (tr.y < 3) {
          tr.y = 3;
          tr.vy = Math.abs(tr.vy) * 0.4;
        }
        if (tr.vy > 0 && Nest.inBowl(tr.x, tr.y - 1)) {
          Nest.fx.splash(tr.x, Nest.BOWL.y - Nest.BOWL.r + 3, 4);
          tr.vx = tr.x < Nest.BOWL.x ? -35 : 35;
          tr.vy = -55;
          tr.y = Nest.BOWL.y - Nest.BOWL.r;
          continue;
        }
        if (tr.vy > 0 && Nest.inNestCatch(tr.x, y0, tr.y)) {
          const th = P().nest.trinketHome;
          const hs = P().nest.hideSpot;
          release(tr, 'nest', { x: th.x, y: th.y, vx: 0, vy: 0, hop: 0, thanked: false });
          Nest.fx.sparkle(hs.x, hs.y - 2);
          continue;
        }
        if (tr.y >= fy) {
          tr.y = fy;
          if (tr.vy > 45) {
            tr.vy = -tr.vy * 0.35;
            tr.vx *= 0.55;
          } else {
            release(tr, 'floor', { x: clamp(Math.round(tr.x), floorMinX(), bnd.xMax), vx: 0, vy: 0 });
          }
        }
      }
    }
  }

  function returnToNest(c, tr) {
    if (!hasPlace('nest')) {
      if (active === tr) active = null;
      return c.idle();
    }
    const inside = () => {
      if (tr.state !== 'beak' || tr.by !== c) return c.outOfNest();
      c.face = c.nest.face;
      seq(c, [
        { d: 0.14, img: 'crow_lean', dy: 1, kick: -1.4 },
        {
          d: 0.2, img: 'crow_lean_open', dy: 0, kick: 1.4,
          on: () => {
            if (tr.state === 'beak' && tr.by === c) {
              const th = P().nest.trinketHome;
              release(tr, 'nest', { x: th.x, y: th.y, vx: 0, vy: 0, thanked: false });
            }
            if (active === tr) active = null;
          },
        },
        { d: 0.3, img: 'crow' },
      ], nestPose, (w) => w.outOfNest());
    };
    if (c.inNest()) return inside();
    c.intoNest(inside);
  }

  function tidy(c) {
    if (!hasPlace('nest') || !c.canCarry()) return false;
    const loose = items.filter((tr) => tr.state === 'floor' && tr !== active);
    if (!loose.length) return false;
    const tr = loose.sort((a, b) => Math.abs(a.x - c.x) - Math.abs(b.x - c.x))[0];
    const dir = tr.x >= c.x ? 1 : -1;
    const stand = clamp(tr.x - dir * 8, c.xMin, c.xMax);
    c.claim(tr);
    c.goTo(stand, () => {
      if (tr.state !== 'floor' || tr === active || !c.canCarry(tr)) return c.idle();
      c.face = tr.x >= c.x ? 1 : -1;
      seq(c, [
        { d: 0.12, kick: 1.6 },
        { d: 0.2, img: 'crow_lean_open', dy: 1, kick: -1.4 },
        { d: 0.22, img: 'crow_lean', dy: 0, kick: 1.4, on: () => { if (tr.state === 'floor') take(c, tr); } },
        { d: 0.16, img: 'crow_peck' },
      ], floorPose, (w) => (tr.state === 'beak' && tr.by === w ? returnToNest(w, tr) : w.idle()));
    });
    return true;
  }

  function pickForGift(forceKind = null) {
    const avail = items.filter((t) => (t.state === 'nest' && hasPlace('nest')) || t.state === 'floor');
    if (!avail.length) return null;
    if (forceKind) return avail.find((t) => t.kind === forceKind) || null;
    const inNest = avail.filter((t) => t.state === 'nest');
    const pool = inNest.length ? inNest : avail;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function drawOne(ctx, tr) {
    if (!tr || tr.state === 'nest' || tr.state === 'visitor' || tr.state === 'swallowed') return;
    const a = ART[tr.kind];
    if (!a) return;
    const x0 = Math.round(tr.x - a.rows[0].length / 2);
    const y0 = Math.round(tr.y - a.rows.length - (tr.hop > 0.05 ? 2 : 0));
    const blink = tr.kind === 'sequin' && Math.floor(Nest.clock * 4) % 3 === 0;
    drawRows(ctx, a.rows, blink ? { ...a.pal, a: '#FFE8AA' } : a.pal, x0, y0);
  }

  let grabbed = null;
  const handle = {
    hit(x, y) {
      grabbed = items.slice().reverse().find((tr) =>
        (tr.state === 'floor' || tr.state === 'waiting' || tr.state === 'lid') && Math.abs(x - tr.x) <= 4 && Math.abs(y - (tr.y - 2)) <= 4,
      ) || null;
      return !!grabbed;
    },
    center: () => ({ x: grabbed.x, y: grabbed.y - 2 }),
    pickUp() {
      const tr = grabbed;
      if (active === tr) active = null;
      release(tr, 'held', { hop: 0, thanked: false });
      for (const c of Nest.creatures) {
        if (c.busyWith(tr) || c.carrying === tr) c.interrupt();
      }
    },
    throwAt(x, yTop, vx, vy) {
      release(grabbed, 'fall', { x, y: yTop + 3, vx: vx * 0.65, vy: vy * 0.65, hop: 0 });
    },
    poke() {
      const tr = grabbed;
      tr.hop = 0.2;
      Nest.fx.sparkle(tr.x, tr.y - 2, 0.4);
      if (tr.state === 'waiting') tr.thanked = true;
    },
  };

  Nest.onDrop((who) => {
    for (const tr of items) if (tr.by === who) drop(tr);
    if (who === Nest.crow && active) {
      if (active.state === 'waiting') release(active, 'floor', { thanked: false });
      active = null;
    }
  });

  Nest.trinkets = {
    ART,
    get FLOOR_Y() { return floorY(); },
    items, handle, update, take, release, drop, returnToNest, tidy, pickForGift, drawOne,
    saveRoom, loadRoom,
    getActive: () => active,
    setActive: (tr) => { active = tr; },
    floorItems: () => items.filter((tr) => tr.state === 'floor' || tr.state === 'waiting'),
    drawCarried: (ctx, who) => { for (const tr of items) if (tr.state === 'beak' && tr.by === who) drawOne(ctx, tr); },
    drawFront: (ctx) => { for (const tr of items) if (tr.state === 'held' || tr.state === 'fall') drawOne(ctx, tr); },
  };
})();
