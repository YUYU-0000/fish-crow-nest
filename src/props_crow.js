// 乌鸦和小物件的互动，包含摆架子，开盖盖盖，吃零食，喂鱼食，哄小鱼和找盖子。
// 预览可指定 snackJar，afterMeal 和 searchNest。
(() => {
  const { rnd, chance } = Nest;
  const seq = (...a) => Nest.acts.seq(...a);
  const {
    SURF, SHELF_IDS, LID, DESK_Y, items, mind, byId, cx, free, isLid, lidOf, jarOf,
    setOpen, on, overlaps, fitX, push, release, drop, still, sprinkle, save,
  } = Nest.propsKit;

  // 架子摆法与桌上移动。
  const shelfSet = () => on('shelf').filter((p) => SHELF_IDS.includes(p.id));
  const layoutKey = () => shelfSet().map((p) => `${p.id}@${Math.round(p.x)}`).join();
  const shelfItems = () => SHELF_IDS.map(byId);

  function targets(ids) {
    const list = ids.map(byId), s = SURF.shelf;
    const total = list.reduce((n, p) => n + p.w, 0) + 2 * (list.length - 1);
    let x = s.x0 + Math.floor((s.x1 - s.x0 - total) / 2);
    const out = {};
    for (const p of list) { out[p.id] = x; x += p.w + 2; }
    return out;
  }
  const wanted = (extra) => {
    const ids = shelfSet().map((p) => p.id);
    if (extra && !ids.includes(extra)) ids.push(extra);
    return targets(mind.taste.filter((id) => ids.includes(id)));
  };
  const tidyNow = () => { const t = wanted(); return shelfSet().every((p) => p.x === t[p.id]); };

  const atDesk = (c) => Math.abs(c.y - DESK_Y) < 1;
  const atStand = (c) => Math.abs(c.y - SURF.stand.y) < 1;
  const deskSpot = (x) => Math.max(SURF.desk.x0 + 6, Math.min(SURF.desk.x1 - 4, Math.round(x - 9)));
  const deskPose = {};
  const curPose = (c) => (c.y < c.floor - 1 ? deskPose : { floor: true });

  function onDesk(c, x, then) {
    const done = () => { c.face = 1; then(c); };
    if (atDesk(c)) return Math.abs(c.x - x) < 1 ? done() : c.jumpTo(x, DESK_Y, 0.3, 2, done);
    if (atStand(c)) return offStand(c, (w) => onDesk(w, x, then));
    c.goTo(x + (c.x < x ? -8 : 8), () => c.jumpTo(x, DESK_Y, 0.5, 10, done));
  }
  const offDesk = (c, then = (w) => w.idle()) => c.jumpTo(Math.min(c.xMax, c.x + 12), c.floor, 0.45, 6, () => then(c));
  const offStand = (c, then = (w) => w.idle()) => c.jumpTo(SURF.stand.x1 + 14, c.floor, 0.45, 6, () => then(c));
  const backDown = (c) => {
    if (atDesk(c)) return offDesk(c);
    if (atStand(c)) return offStand(c);
    if (c.y < c.floor - 1) return c.jumpTo(Math.min(c.xMax, c.x + 10), c.floor, 0.45, 6, () => c.idle());
    c.idle();
  };
  function onStand(c, x, then) {
    const done = () => { c.face = -1; then(c); };
    if (atStand(c)) return Math.abs(c.x - x) < 1 ? done() : c.jumpTo(x, SURF.stand.y, 0.3, 2, done);
    const up = () => c.jumpTo(x, SURF.stand.y, 0.5, 8, done);
    return atDesk(c) ? offDesk(c, (w) => w.goTo(SURF.stand.x1 + 14, up)) : c.goTo(SURF.stand.x1 + 14, up);
  }

  // 叼起，放下，推过去，以及架子整理。
  const holdingProp = (c, p) => p.on === 'carried' && p.by === c;
  const pickSteps = (p, c) => [
    { d: 0.12, kick: 1.6 },
    {
      d: 0.25, img: 'crow_lean', dy: -1, kick: -1.6,
      on: () => {
        if (!free(p)) return;
        p.on = 'carried'; p.by = c; c.carrying = p; p.lift = 2; still(p);
      },
    },
    { d: 0.3, img: null, dy: 0, kick: 1 },
  ];
  const placeSteps = (c, p, where, x) => [
    { d: 0.12, kick: 1.4 },
    {
      d: 0.3, img: 'crow_lean', dy: -1, kick: -1.2,
      on: () => {
        if (!holdingProp(c, p)) return;
        release(p); still(p);
        p.on = where; p.y = SURF[where].y; p.x = fitX(p, where, x); p.hop = 0.2; save();
      },
    },
    { d: 0.2, img: null, dy: 0 },
    { d: 0.35, dx: -1, kick: -1 },
    { d: 0.15, dx: 0 },
  ];
  const nudgeSteps = (p, x) => [
    { d: 0.12, kick: 1.2 },
    { d: 0.3, img: 'crow_lean', dy: -1, kick: -1.2, on: () => { if (p.on === 'shelf') push(p, x - p.x); } },
    { d: 0.4, img: null, dy: 0 },
  ];

  function grab(c, p, then) {
    const pick = (w) => {
      if (!free(p)) return then(w);
      seq(w, pickSteps(p, w), curPose(w), then);
    };
    if (!free(p)) return then(c);
    if (p.on === 'floor') {
      const side = cx(p) - 9 >= c.xMin ? -1 : 1;
      const walk = (w) => w.goTo(cx(p) + side * 9, () => { w.face = -side; pick(w); });
      return atDesk(c) ? offDesk(c, walk) : atStand(c) ? offStand(c, walk) : walk(c);
    }
    if (p.on === 'stand') return onStand(c, Math.min(c.xMax, cx(p) + 9), pick);
    onDesk(c, p.on === 'shelf' ? deskSpot(cx(p)) : Math.max(SURF.desk.x0 + 6, cx(p) - 9), pick);
  }

  function deliver(c, p, then) {
    if (!holdingProp(c, p)) return then(c);
    if (p.id === 'fishfood') {
      const s = SURF.stand;
      return onStand(c, s.x1 + 6, (w) => seq(w, placeSteps(w, p, 'stand', s.x1 - p.w - 1), deskPose, (x) => offStand(x, then)));
    }
    const x = wanted(p.id)[p.id];
    if (x === undefined) return then(c);
    onDesk(c, deskSpot(x + p.w / 2), (w) => seq(w, placeSteps(w, p, 'shelf', x), deskPose, then));
  }
  const fetchHome = (c, p, then) => {
    c.claim(p);
    grab(c, p, (w) => deliver(w, p, then));
  };

  function inspect(c) {
    c.claim(...shelfItems());
    const ok = tidyNow();
    onDesk(c, deskSpot(SURF.shelf.x0 + 10), (w) => seq(w, [
      { d: 0.12, kick: 1.2 },
      { d: 1.2, dy: -1, kick: -1, on: (x) => { if (!ok) Nest.fx.dots(x.x + 2, x.y - 20); } },
      { d: 0.3, dy: 0 },
    ], deskPose, (x) => (ok ? pleased(x) : arrange(x))));
  }

  function arrange(c, n = 0) {
    const next = (w) => arrange(w, n + 1);
    if (n > 10) return pleased(c);
    const t = wanted(), list = on('shelf');
    const off = shelfSet().filter((p) => p.x !== t[p.id]);
    const parked = items.find((p) => p.on === 'desk' && p.parkedBy === c);
    if (!off.length) {
      if (parked) { parked.parkedBy = null; return fetchHome(c, parked, next); }
      mind.lastCrowLayout = layoutKey(); save();
      return pleased(c);
    }
    const p = off.find((q) => !overlaps(q, t[q.id], list)) || off[0];
    const x = t[p.id];
    c.claim(p, parked);
    if (!overlaps(p, x, list) && Math.abs(x - p.x) <= 2) {
      return onDesk(c, deskSpot(cx(p) - Math.sign(x - p.x)), (w) => seq(w, [...nudgeSteps(p, x), { d: 0.4 }], deskPose, next));
    }
    grab(c, p, (w) => {
      if (!holdingProp(w, p)) return pleased(w);
      if (!overlaps(p, x, on('shelf'))) return onDesk(w, deskSpot(x + p.w / 2), (q) => seq(q, placeSteps(q, p, 'shelf', x), deskPose, next));
      p.parkedBy = w;
      onDesk(w, deskSpot(60), (q) => { q.face = 1; seq(q, placeSteps(q, p, 'desk', q.x + 9 - p.w / 2), deskPose, next); });
    });
  }

  function pleased(c) {
    seq(c, [
      { d: 0.12, kick: 1.2 },
      {
        d: 0.8, kick: -1.4,
        on: (w) => {
          for (const [dx, dy] of [[-3, -2], [3, -3], [0, -5]]) {
            Nest.fx.add({ x: w.x + 9 + dx, y: SURF.shelf.y - 6 + dy, vy: -3, life: 0.5, color: '#FFF6C8' });
          }
        },
      },
      { d: 0.3 },
    ], deskPose, (w) => offDesk(w));
  }

  // 开盖与盖盖，动作执行时重新核对罐子和盖子的当下位置。
  function openJar(c, jar, then) {
    const lid = lidOf(jar);
    if (jar.open || lid.on !== 'jar' || !free(jar)) return then(c);
    c.claim(jar, lid);
    if (jar.id === 'berry') {
      const peck = { d: 0.22, img: 'crow_lean', dy: -1, kick: 1, on: () => Nest.fx.add({ x: cx(jar), y: jar.y - jar.h, vy: -3, life: 0.3, color: '#C9A04A' }) };
      const up = { d: 0.22, img: null, dy: 0 };
      return seq(c, [
        { d: 0.12, kick: 1.4 }, peck, up, peck, up,
        {
          d: 0.3, img: 'crow_lean', dy: -1, kick: -1.8,
          on: () => {
            if (jar.open || lid.on !== 'jar' || !free(jar)) return;
            const cur = jar.on;
            setOpen(jar, true);
            Object.assign(lid, { on: cur, x: fitX(lid, cur, jar.x + jar.w + 1), y: SURF[cur].y });
            push(lid, 2);
            save();
          },
        },
        { d: 0.4, img: null, dy: 0 },
      ], curPose(c), then);
    }
    lid.x = jar.x; lid.y = jar.y - jar.h;
    seq(c, [
      { d: 0.12, kick: 1.4 },
      {
        d: 0.25, img: 'crow_lean', dy: -1, kick: -1.6,
        on: () => {
          if (jar.open || lid.on !== 'jar' || !free(jar)) return;
          setOpen(jar, true); lid.on = 'carried'; lid.by = c; c.carrying = lid; lid.lift = 1; still(lid);
        },
      },
      { d: 0.3, img: null, dy: 0, kick: 1 },
      { d: 0.2, dx: 1 },
      {
        d: 0.12, kick: 1.4,
      },
      {
        d: 0.3, img: 'crow_lean', dy: -1, kick: -1.2,
        on: () => {
          if (!holdingProp(c, lid)) return;
          const cur = free(jar) ? jar.on : (atDesk(c) ? 'desk' : atStand(c) ? 'stand' : 'floor');
          release(lid); still(lid);
          lid.on = cur; lid.y = SURF[cur].y; lid.x = fitX(lid, cur, jar.x + jar.w + 1); lid.hop = 0.2; save();
        },
      },
      { d: 0.2, img: null, dy: 0 },
      { d: 0.35, dx: -1, kick: -1 },
      { d: 0.15, dx: 0 },
    ], curPose(c), then);
  }

  function closeJar(c, jar, then) {
    const lid = lidOf(jar);
    const holding = holdingProp(c, lid);
    if (!jar.open || lid.on === 'jar') { if (holding) drop(lid); return then(c); }
    c.claim(jar, lid);
    if (!holding && (lid.on === 'nest' || !free(lid) || !free(jar))) {
      return seq(c, [{ d: 0.12, kick: 1.2 }, { d: 1.2, on: (w) => Nest.fx.question(w.x + 3, w.y - 20) }], curPose(c), then);
    }
    const go = (w) => {
      if (!holdingProp(w, lid)) return then(w);
      if (!free(jar) || !jar.open) { drop(lid); return then(w); }
      const spot = jar.on === 'shelf' ? deskSpot(cx(jar)) : jar.on === 'desk' ? Math.max(SURF.desk.x0 + 6, Math.round(cx(jar) - 9)) : null;
      const cap = (q) => seq(q, [
        { d: 0.12, kick: 1.4 },
        {
          d: 0.3, img: 'crow_lean', dy: -1, kick: -1.2,
          on: () => {
            if (!holdingProp(q, lid)) return;
            release(lid); still(lid);
            if (!jar.open || !free(jar)) { Object.assign(lid, { on: 'fall', vx: 0, vy: 0 }); return; }
            lid.on = 'jar'; setOpen(jar, false); jar.hop = 0.2; save();
          },
        },
        { d: 0.25, img: null, dy: 0 },
        ...(jar.id === 'berry' ? [
          { d: 0.2, img: 'crow_lean', dy: -1, kick: 1 }, { d: 0.2, img: null, dy: 0 },
          { d: 0.2, img: 'crow_lean', dy: -1, kick: 1 }, { d: 0.25, img: null, dy: 0 },
        ] : []),
      ], curPose(q), then);
      if (spot !== null) return onDesk(w, spot, cap);
      if (jar.on === 'floor') {
        const walk = (q) => q.goTo(cx(jar) - 9, () => { q.face = 1; cap(q); });
        return atDesk(w) ? offDesk(w, walk) : atStand(w) ? offStand(w, walk) : walk(w);
      }
      return onStand(w, SURF.stand.x1 + 6, cap);
    };
    if (holding) go(c); else grab(c, lid, go);
  }

  // 吃零食，往缸里撒鱼食，以及小鱼哭时过去哄。
  function snack(c) {
    const jars = items.filter((p) => LID[p.id] && free(p));
    if (!jars.length) return false;
    const p = jars.find((q) => q.id === Nest.forced('snackJar', () => null)) || jars[Math.floor(Math.random() * jars.length)];
    c.claim(p, lidOf(p));
    const crumbs = p.id === 'berry' ? '#B5524A' : '#CDA574';
    const peck = {
      d: 0.25, img: 'crow_lean', dy: 1, kick: 1.2,
      on: () => {
        if (!free(p)) return;
        Nest.fx.add({ x: cx(p) + rnd(-1, 1), y: p.y - p.h - 1, vy: -rnd(3, 6), vx: rnd(-6, 6), g: 40, life: 0.5, color: crumbs });
      },
    };
    const up = { d: 0.3, img: null, dy: 0 };
    const afterMeal = (w) => {
      if (!free(p)) return backDown(w);
      const r = Math.random();
      const how = Nest.forced('afterMeal', () => (r < 0.7 ? 'close' : r < 0.85 ? 'forget' : 'leave'));
      if (how === 'close') return closeJar(w, p, (q) => fetchHome(q, p, backDown));
      if (how === 'forget') return fetchHome(w, p, backDown);
      offDesk(w);
    };
    const eat = (w) => seq(w, placeSteps(w, p, 'desk', w.x + 9 - p.w / 2), deskPose, (q) => {
      if (p.on !== 'desk') return backDown(q);
      openJar(q, p, (m) => {
        if (p.on !== 'desk') return backDown(m);
        m.face = 1;
        onDesk(m, Math.max(SURF.desk.x0 + 6, Math.round(cx(p) - 9)), (u) => {
          if (p.on !== 'desk') return backDown(u);
          seq(u, [{ d: 0.3 }, peck, up, peck, up, peck, up, peck, { d: 0.6, img: null, dy: 0, kick: -1.4 }], deskPose, afterMeal);
        });
      });
    });
    grab(c, p, (w) => (holdingProp(w, p) ? onDesk(w, Math.max(SURF.desk.x0 + 6, Math.min(62, Math.round(w.x))), eat) : backDown(w)));
    return true;
  }

  function comfort(c, f) {
    if (!f.crying || !c.isFree()) return;
    const side = f.x + 12 <= c.xMax ? 1 : -1;
    c.goTo(f.x + side * 12, () => {
      if (!f.crying) return c.idle();
      c.face = -side;
      seq(c, [
        { d: 0.6, img: 'crow_tilt' },
        { d: 0.12, img: null, kick: 1.4 },
        {
          d: 1.4, dx: -side * 2, kick: -1.2,
          tick: (t, dt, w) => { w.pose.dx = -side * 2 + Math.round(Math.sin(t * 8)); },
          on: () => {
            Nest.fx.heart(f.x - 2, f.y - 16);
            seq(f, [{ d: 1.6, img: 'fish_happy', kick: 1.2 }], { floor: true }, (w) => { w.crying = false; Nest.propsKit.fishEat(w); });
          },
        },
        { d: 0.4, dx: 0 },
      ], { floor: true }, (w) => {
        const jar = byId('fishfood'), lid = lidOf(jar);
        if (jar.on !== 'floor' || jar.open || lid.on !== 'jar') return w.idle();
        w.claim(jar, lid);
        w.goTo(cx(jar) - side * 9, () => {
          w.face = side;
          seq(w, [
            { d: 0.12, kick: 1.4 },
            {
              d: 0.25, img: 'crow_lean', dy: 1, kick: -1.6,
              on: () => {
                if (jar.on !== 'floor' || jar.open || lid.on !== 'jar') return;
                setOpen(jar, true);
                Object.assign(lid, { on: 'fall', x: jar.x, y: jar.y - jar.h, vx: side * 35, vy: -55 });
                save();
              },
            },
            { d: 0.4, img: null, dy: 0 },
          ], { floor: true }, (q) => q.idle(rnd(2, 4)));
        });
      });
    });
  }

  function crowFeed(c) {
    const jar = byId('fishfood'), s = SURF.stand;
    if (jar.on !== 'stand') return false;
    c.claim(jar, lidOf(jar));
    const tip = {
      d: 0.35, img: 'crow_lean', dy: 1, kick: 1.2,
      on: (w) => { if (holdingProp(w, jar)) sprinkle(w.x - 9, w.y - 8, 3); },
    };
    const toRim = (w) => offStand(w, (q) => q.onRim(() => {
      q.face = -1;
      seq(q, [{ d: 0.4 }, tip, { d: 0.4, img: null, dy: 0 }, tip, { d: 0.6, img: null, dy: 0 }], {}, (m) =>
        m.jumpTo(56, m.floor, 0.5, 10, () => deliver(m, jar, (u) => closeJar(u, jar, backDown))));
    }));
    onStand(c, s.x1 + 6, (w) => openJar(w, jar, (q) => {
      if (!free(jar)) return backDown(q);
      seq(q, pickSteps(jar, q), deskPose, (m) => (holdingProp(m, jar) ? toRim(m) : backDown(m)));
    }));
    return true;
  }

  // 找不见的盖子，有时钻进窝里翻出来。
  function searchLid(c, jar) {
    const lid = lidOf(jar), f = Nest.fish;
    c.claim(jar, lid);
    const look = { d: 1.6, tick: (t, dt, w) => { w.face = Math.floor(t / 0.4) % 2 ? 1 : -1; } };
    seq(c, [
      { d: 0.12, kick: 1.2 },
      look,
      { d: 0.3, img: 'crow_lean', dy: 1 },
      { d: 0.3, img: null, dy: 0 },
      { d: 1.0, on: (w) => Nest.fx.question(w.x + 3, w.y - 20) },
      { d: 1.4, on: (w) => { w.face = f.x > w.x ? 1 : -1; Nest.fx.dots(w.x + 2, w.y - 20); } },
    ], curPose(c), (w) => {
      if (lid.on === 'nest' && Nest.forced('searchNest', () => chance(0.5))) {
        return atDesk(w) ? offDesk(w, (q) => nestFetch(q, lid)) : atStand(w) ? offStand(w, (q) => nestFetch(q, lid)) : nestFetch(w, lid);
      }
      backDown(w);
    });
  }

  function nestFetch(c, lid) {
    c.claim(lid, jarOf(lid));
    c.intoNest(() => seq(c, [
      { d: 0.12, kick: 1.4 },
      {
        d: 0.3, img: 'crow_lean', dy: 1, kick: -1.6,
        on: () => {
          if (lid.on !== 'nest') return;
          Object.assign(lid, { on: 'carried', by: c, lift: 1 });
          c.carrying = lid;
          still(lid);
        },
      },
      { d: 0.4, img: null, dy: 0 },
    ], { nest: true }, (w) => w.outOfNest(() => closeJar(w, jarOf(lid), backDown))));
  }

  // 发呆时决定要不要收拾，盖盖，喂鱼，找盖子或者吃零食。
  function newDay() {
    const d = new Date(Date.now() - 12 * 3600 * 1000).toDateString();
    if (d === mind.tasteDay) return;
    if (mind.tasteDay && chance(0.25)) mind.taste = SHELF_IDS.slice().sort(() => Math.random() - 0.5);
    mind.tasteDay = d;
    save();
  }

  let lookAt = 0;
  Nest.props.crowDecide = (c) => {
    newDay();
    const loose = items.filter((p) => !p.slide && !isLid(p) && (p.on === 'floor' || p.on === 'desk' ||
      (p.on === 'stand' && p.id !== 'fishfood') || (p.on === 'shelf' && p.id === 'fishfood')));
    const lids = items.filter((p) => isLid(p) && free(p) && !p.slide);
    if (lids.length && chance(0.35)) {
      const lid = lids[Math.floor(Math.random() * lids.length)];
      closeJar(c, jarOf(lid), backDown);
      return true;
    }
    if (Nest.fish.state === 'swim' && chance(0.16)) {
      if (chance(0.5) && Nest.actsMore?.feedFishBeg?.(c)) return true;
      if (crowFeed(c)) return true;
    }
    const nested = items.find((p) => p.on === 'nest');
    if (nested && chance(0.3)) { searchLid(c, jarOf(nested)); return true; }
    if (loose.length && chance(0.4)) {
      const p = loose.sort((a, b) => Math.abs(cx(a) - c.x) - Math.abs(cx(b) - c.x))[0];
      fetchHome(c, p, backDown);
      return true;
    }
    if (!tidyNow() && Nest.clock > lookAt && chance(0.3)) {
      if (mind.lastCrowLayout && layoutKey() !== mind.lastCrowLayout && Nest.props.userMoved) {
        Nest.props.userMoved = 0;
        if (++mind.insisted >= 2) {
          const mine = shelfSet().map((p) => p.id);
          mind.taste = mine.concat(SHELF_IDS.filter((id) => !mine.includes(id)));
          mind.insisted = 0; mind.lastCrowLayout = layoutKey(); save();
          lookAt = Nest.clock + rnd(60, 120);
          c.claim(...shelfItems());
          onDesk(c, deskSpot(SURF.shelf.x0 + 10), (w) => seq(w, [
            { d: 1.2, dy: -1, on: (q) => Nest.fx.question(q.x + 3, q.y - 20) },
            { d: 0.3, dy: 0 },
          ], deskPose, arrange));
          return true;
        }
      }
      lookAt = Nest.clock + rnd(90, 240);
      inspect(c);
      return true;
    }
    if (chance(0.04) && snack(c)) return true;
    return false;
  };

  Object.assign(Nest.props.demo, {
    setTaste(t) { mind.taste = t; mind.lastCrowLayout = null; mind.insisted = 0; },
    inspect: () => inspect(Nest.crow),
    fetch: (id) => fetchHome(Nest.crow, byId(id), backDown),
    snack: () => snack(Nest.crow),
    close: (id) => closeJar(Nest.crow, byId(id), backDown),
    nestFetch: () => nestFetch(Nest.crow, items.find((p) => p.on === 'nest')),
    search: (id) => searchLid(Nest.crow, byId(id)),
    feed: () => crowFeed(Nest.crow),
  });
  Nest.propsKit.comfort = comfort;
  Nest.propsKit.crowHelpers = { onDesk, offDesk, onStand, offStand, backDown, grab, deliver, openJar, closeJar, pickSteps, holdingProp, deskPose };
})();
