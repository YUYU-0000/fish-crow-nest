// 乌鸦在小物件台面上的移动，取放，开盖盖盖与整理架子逻辑。
(() => {
  const { clamp } = Nest;
  const P = () => Nest.place;
  const hasPlace = (...k) => Nest.hasPlace(...k);
  const surf = () => P().surf;
  const seq = (...a) => Nest.acts.seq(...a);
  const {
    SHELF_IDS, items, mind, byId, cx, free, lidOf,
    setOpen, on, overlaps, fitX, push, release, drop, still, sprinkle, save,
  } = Nest.propsKit;

  // 架子摆法与桌上移动。
  const shelfSet = () => on('shelf').filter((p) => SHELF_IDS.includes(p.id));
  const layoutKey = () => shelfSet().map((p) => `${p.id}@${Math.round(p.x)}`).join();
  const shelfItems = () => SHELF_IDS.map(byId);

  function targets(ids) {
    const list = ids.map(byId), s = surf().shelf;
    if (!s) return {};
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

  const atDesk = (c) => !!surf().desk && Math.abs(c.y - surf().desk.y) < 1;
  const atStand = (c) => !!surf().stand && Math.abs(c.y - surf().stand.y) < 1;
  const deskSpot = (x) => {
    const d = surf().desk;
    return clamp(Math.round(x - 9), d.x0 + 6, d.x1 - 4);
  };
  const deskPose = {};
  const curPose = (c) => (c.y < c.floor - 1 ? deskPose : { floor: true });

  function onDesk(c, x, then) {
    if (!hasPlace('desk')) return c.idle();
    const dy = surf().desk.y;
    const done = () => { c.face = 1; then(c); };
    if (atDesk(c)) return Math.abs(c.x - x) < 1 ? done() : c.jumpTo(x, dy, 0.3, 2, done);
    if (atStand(c)) return offStand(c, (w) => onDesk(w, x, then));
    c.goTo(clamp(x + (c.x < x ? -8 : 8), c.xMin, c.xMax), () => c.jumpTo(x, dy, 0.5, 10, done));
  }
  const offDesk = (c, then = (w) => w.idle()) => c.jumpTo(Math.min(c.xMax, c.x + 12), c.floor, 0.45, 6, () => then(c));
  const offStand = (c, then = (w) => w.idle()) => {
    const st = surf().stand;
    const b = P().bowl;
    const landX = b && c.x < b.x ? Math.max(c.xMin, c.x) : st ? st.x1 + 14 : clamp(c.x, c.xMin, c.xMax);
    return c.jumpTo(landX, c.floor, 0.45, 6, () => then(c));
  };
  const backDown = (c) => {
    if (atDesk(c)) return offDesk(c);
    if (atStand(c)) return offStand(c);
    if (c.y < c.floor - 1) return c.jumpTo(Math.min(c.xMax, c.x + 10), c.floor, 0.45, 6, () => c.idle());
    c.idle();
  };

  function onStand(c, x, then, face = -1) {
    if (!hasPlace('stand')) return c.idle();
    const st = surf().stand;
    const b = P().bowl;
    const done = () => { c.face = face; then(c); };
    const approach = b && x < b.x ? Math.max(c.xMin, x) : st.x1 + 14;
    if (atStand(c)) return Math.abs(c.x - x) < 1 ? done() : c.jumpTo(x, st.y, 0.3, 2, done);
    const up = () => c.jumpTo(x, st.y, 0.5, 8, done);
    return atDesk(c) ? offDesk(c, (w) => w.goTo(approach, up)) : c.goTo(approach, up);
  }

  // 鱼缸架站位避开鱼缸玻璃，偏左站左边朝右，偏右站右边朝左。
  function standPosFor(c, p) {
    const st = surf().stand;
    const b = P().bowl;
    if (b && cx(p) < b.x) return { x: Math.max(c.xMin, Math.round(cx(p) - 4)), face: 1 };
    return { x: clamp(Math.round(cx(p) + 9), st.x1 + 4, c.xMax), face: -1 };
  }

  // 叼起，放下，推过去，以及架子整理。
  const holdingProp = (c, p) => p.on === 'carried' && p.by === c;
  const pickSteps = (p, c) => [
    { d: 0.12, kick: 1.6 },
    {
      d: 0.25, img: 'crow_lean', dy: -1, kick: -1.6,
      on: () => {
        if (!free(p) || !c.canCarry(p)) return;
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
        p.on = where; p.y = surf()[where].y; p.x = fitX(p, where, x); p.hop = 0.2; save();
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
      if (!free(p) || !w.canCarry(p)) return then(w);
      seq(w, pickSteps(p, w), curPose(w), then);
    };
    if (!free(p) || !c.canCarry(p)) return then(c);
    if (p.on === 'floor') {
      const side = cx(p) - 9 >= c.xMin ? -1 : 1;
      const walk = (w) => w.goTo(cx(p) + side * 9, () => { w.face = -side; pick(w); });
      return atDesk(c) ? offDesk(c, walk) : atStand(c) ? offStand(c, walk) : walk(c);
    }
    if (p.on === 'stand') {
      if (!hasPlace('stand')) return then(c);
      const sp = standPosFor(c, p);
      return onStand(c, sp.x, pick, sp.face);
    }
    if (!hasPlace('desk')) return then(c);
    onDesk(c, p.on === 'shelf' ? deskSpot(cx(p)) : Math.max(surf().desk.x0 + 6, cx(p) - 9), pick);
  }

  function deliver(c, p, then) {
    if (!holdingProp(c, p)) return then(c);
    const home = P().propsHome?.[p.id];
    if (!home) return then(c);
    const [where, hx] = home;
    if (where === 'stand') {
      if (!hasPlace('stand')) return then(c);
      const s = surf().stand;
      return onStand(c, s.x1 + 6, (w) => seq(w, placeSteps(w, p, 'stand', s.x1 - p.w - 1), deskPose, (x) => offStand(x, then)));
    }
    if (where === 'desk') {
      if (!hasPlace('desk')) return then(c);
      const tx = fitX(p, 'desk', hx);
      const spot = Math.max(surf().desk.x0 + 6, Math.round(tx + p.w / 2 - 9));
      return onDesk(c, spot, (w) => seq(w, placeSteps(w, p, 'desk', tx), deskPose, then));
    }
    if (!hasPlace('shelf', 'desk')) return then(c);
    const x = wanted(p.id)[p.id];
    if (x === undefined) return then(c);
    onDesk(c, deskSpot(x + p.w / 2), (w) => seq(w, placeSteps(w, p, 'shelf', x), deskPose, then));
  }
  const fetchHome = (c, p, then) => {
    if (!c.canCarry(p)) return then(c);
    c.claim(p);
    grab(c, p, (w) => deliver(w, p, then));
  };

  function inspect(c) {
    if (!hasPlace('shelf', 'desk')) return c.idle();
    c.claim(...shelfItems());
    const ok = tidyNow();
    onDesk(c, deskSpot(surf().shelf.x0 + 10), (w) => seq(w, [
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
      onDesk(w, deskSpot(surf().desk.parkX), (q) => { q.face = 1; seq(q, placeSteps(q, p, 'desk', q.x + 9 - p.w / 2), deskPose, next); });
    });
  }

  function pleased(c) {
    seq(c, [
      { d: 0.12, kick: 1.2 },
      {
        d: 0.8, kick: -1.4,
        on: (w) => {
          for (const [dx, dy] of [[-3, -2], [3, -3], [0, -5]]) {
            Nest.fx.add({ x: w.x + 9 + dx, y: surf().shelf.y - 6 + dy, vy: -3, life: 0.5, color: '#FFF6C8' });
          }
        },
      },
      { d: 0.3 },
    ], deskPose, (w) => offDesk(w));
  }

  // 开盖与盖盖，动作执行时重新核对罐子和盖子的当下位置。
  function openJar(c, jar, then) {
    const lid = lidOf(jar);
    if (jar.open || lid.on !== 'jar' || !free(jar) || !c.canCarry(lid)) return then(c);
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
            Object.assign(lid, { on: cur, x: fitX(lid, cur, jar.x + jar.w + 1), y: surf()[cur].y });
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
          if (jar.open || lid.on !== 'jar' || !free(jar) || !c.canCarry(lid)) return;
          setOpen(jar, true); lid.on = 'carried'; lid.by = c; c.carrying = lid; lid.lift = 1; still(lid);
        },
      },
      { d: 0.3, img: null, dy: 0, kick: 1 },
      { d: 0.2, dx: 1 },
      { d: 0.12, kick: 1.4 },
      {
        d: 0.3, img: 'crow_lean', dy: -1, kick: -1.2,
        on: () => {
          if (!holdingProp(c, lid)) return;
          const cur = free(jar) ? jar.on : (atDesk(c) ? 'desk' : atStand(c) ? 'stand' : 'floor');
          release(lid); still(lid);
          lid.on = cur; lid.y = surf()[cur].y; lid.x = fitX(lid, cur, jar.x + jar.w + 1); lid.hop = 0.2; save();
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
    if (!holding && !c.canCarry(lid)) return then(c);
    c.claim(jar, lid);
    if (!holding && (lid.on === 'nest' || !free(lid) || !free(jar))) {
      return seq(c, [{ d: 0.12, kick: 1.2 }, { d: 1.2, on: (w) => Nest.fx.question(w.x + 3, w.y - 20) }], curPose(c), then);
    }
    const go = (w) => {
      if (!holdingProp(w, lid)) return then(w);
      if (!free(jar) || !jar.open) { drop(lid); return then(w); }
      const spot = jar.on === 'shelf' ? deskSpot(cx(jar)) : jar.on === 'desk' ? Math.max(surf().desk.x0 + 6, Math.round(cx(jar) - 9)) : null;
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
        const side = cx(jar) - 9 >= w.xMin ? -1 : 1;
        const walk = (q) => q.goTo(cx(jar) + side * 9, () => { q.face = -side; cap(q); });
        return atDesk(w) ? offDesk(w, walk) : atStand(w) ? offStand(w, walk) : walk(w);
      }
      const sp = standPosFor(w, jar);
      return onStand(w, sp.x, cap, sp.face);
    };
    if (holding) go(c); else grab(c, lid, go);
  }

  // 叼着鱼食罐上缸沿撒两下，再送回台面盖好盖子。
  function pourFishFood(c, jar, leaveSurf, onPour = null) {
    if (!hasPlace('bowl')) return backDown(c);
    const tip = {
      d: 0.36, img: 'crow_lean', dy: 1, kick: 1.2,
      on: (w) => {
        if (holdingProp(w, jar)) sprinkle(w.x - 9, w.y - 8, 3, !onPour);
        onPour?.(w);
      },
    };
    leaveSurf(c, (q) => q.onRim(() => {
      q.face = -1;
      seq(q, [{ d: 0.35 }, tip, { d: 0.4, img: null, dy: 0 }, tip, { d: 0.55, img: null, dy: 0 }], {}, (m) =>
        m.jumpTo(P().bowl.offRimX, m.floor, 0.5, 10, () => deliver(m, jar, (u) => closeJar(u, jar, backDown))));
    }));
  }

  Nest.propsKit.crowHelpers = {
    shelfSet, layoutKey, shelfItems, tidyNow, atDesk, atStand, deskSpot, deskPose, curPose,
    onDesk, offDesk, onStand, offStand, backDown,
    holdingProp, pickSteps, placeSteps, grab, deliver, fetchHome, inspect, arrange, openJar, closeJar, pourFishFood,
  };
})();
