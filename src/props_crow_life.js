// 乌鸦日常的小物件吃喂哄找互动，以及发呆时的小物件决策。
// 预览可指定 snackJar，afterMeal 和 searchNest。
(() => {
  const { rnd, chance, clamp } = Nest;
  const P = () => Nest.place;
  const hasPlace = (...k) => Nest.hasPlace(...k);
  const surf = () => P().surf;
  const seq = (...a) => Nest.acts.seq(...a);
  const {
    SHELF_IDS, LID, items, mind, byId, cx, free, isLid, lidOf, jarOf,
    setOpen, still, save, crowHelpers,
  } = Nest.propsKit;
  const {
    shelfSet, layoutKey, shelfItems, tidyNow, atDesk, atStand, deskSpot, deskPose, curPose,
    onDesk, offDesk, onStand, offStand, backDown,
    holdingProp, pickSteps, grab, fetchHome, inspect, arrange, openJar, closeJar, pourFishFood,
  } = crowHelpers;

  const canReach = (p) => p.on === 'floor' || (p.on === 'stand' && hasPlace('stand')) || ((p.on === 'desk' || p.on === 'shelf') && hasPlace('desk'));

  // 吃零食，往缸里撒鱼食，以及小鱼哭时过去哄。
  function snack(c) {
    if (!hasPlace('desk') || !c.canCarry()) return false;
    const jars = items.filter((p) => LID[p.id] && free(p) && canReach(p));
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
      Nest.feed?.eat?.(w, 22);
      if (!free(p)) return backDown(w);
      const r = Math.random();
      const how = Nest.forced('afterMeal', () => (r < 0.7 ? 'close' : r < 0.85 ? 'forget' : 'leave'));
      if (how === 'close') return closeJar(w, p, (q) => fetchHome(q, p, backDown));
      if (how === 'forget') return fetchHome(w, p, backDown);
      offDesk(w);
    };
    const eat = (w) => seq(w, crowHelpers.placeSteps(w, p, 'desk', w.x + 9 - p.w / 2), deskPose, (q) => {
      if (p.on !== 'desk') return backDown(q);
      openJar(q, p, (m) => {
        if (p.on !== 'desk') return backDown(m);
        m.face = 1;
        onDesk(m, Math.max(surf().desk.x0 + 6, Math.round(cx(p) - 9)), (u) => {
          if (p.on !== 'desk') return backDown(u);
          seq(u, [{ d: 0.3 }, peck, up, peck, up, peck, up, peck, { d: 0.6, img: null, dy: 0, kick: -1.4 }], deskPose, afterMeal);
        });
      });
    });
    grab(c, p, (w) => (holdingProp(w, p) ? onDesk(w, clamp(Math.round(w.x), surf().desk.x0 + 6, surf().desk.snackMaxX), eat) : backDown(w)));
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
    if (!hasPlace('bowl', 'stand') || !c.canCarry()) return false;
    const jar = byId('fishfood'), s = surf().stand;
    if (jar.on !== 'stand') return false;
    c.claim(jar, lidOf(jar));
    onStand(c, s.x1 + 6, (w) => openJar(w, jar, (q) => {
      if (!free(jar) || !q.canCarry(jar)) return backDown(q);
      seq(q, pickSteps(jar, q), deskPose, (m) => (holdingProp(m, jar) ? pourFishFood(m, jar, offStand) : backDown(m)));
    }));
    return true;
  }

  function crowFeedFloor(c) {
    if (hasPlace('bowl') || !hasPlace('desk') || !c.canCarry()) return false;
    const jar = byId('fishfood');
    if (!jar || jar.on !== 'desk') return false;
    c.claim(jar, lidOf(jar));
    const spot = Math.max(surf().desk.x0 + 6, Math.round(cx(jar) - 9));
    onDesk(c, spot, (w) => openJar(w, jar, (q) => {
      if (!free(jar) || !q.canCarry(jar)) return backDown(q);
      seq(q, pickSteps(jar, q), deskPose, (m) => {
        if (!holdingProp(m, jar)) return backDown(m);
        offDesk(m, (u) => {
          if (!holdingProp(u, jar)) return u.idle();
          const f = Nest.fish;
          const side = f.x - 14 >= u.xMin ? -1 : 1;
          const tx = clamp(Math.round(f.x + side * 14), u.xMin, u.xMax);
          u.goTo(tx, () => {
            if (!holdingProp(u, jar)) return u.idle();
            u.face = f.x >= u.x ? 1 : -1;
            const pour = (dropIt) => ({
              d: 0.32, img: 'crow_lean', dy: 1, kick: 1.2,
              on: (v) => {
                if (!holdingProp(v, jar)) return;
                if (dropIt) Nest.feed?.dropTreat?.('flake', v.x + v.face * 7, v.y - 7, v.face * 6, -8);
                else {
                  for (let k = 0; k < 2; k++) {
                    Nest.fx.add({ x: v.x + v.face * 7 + rnd(-1, 1), y: v.y - 7, vy: 28, life: 0.25, color: k ? '#F2C46A' : '#E8A04A' });
                  }
                }
              },
            });
            seq(u, [{ d: 0.25 }, pour(true), { d: 0.32, img: null, dy: 0 }, pour(false), { d: 0.35, img: null, dy: 0 }], { floor: true }, (v) =>
              crowHelpers.deliver(v, jar, (k) => closeJar(k, jar, backDown)));
          });
        });
      });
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
      { d: 1.0, on: (w) => Nest.fx.question(w.x + 3, w.y - 21) },
      { d: 1.4, on: (w) => { w.face = f.x > w.x ? 1 : -1; Nest.fx.dots(w.x + 2, w.y - 17); } },
    ], curPose(c), (w) => {
      if (hasPlace('nest') && lid.on === 'nest' && w.canCarry(lid) && Nest.forced('searchNest', () => chance(0.5))) {
        return atDesk(w) ? offDesk(w, (q) => nestFetch(q, lid)) : atStand(w) ? offStand(w, (q) => nestFetch(q, lid)) : nestFetch(w, lid);
      }
      backDown(w);
    });
  }

  function nestFetch(c, lid) {
    if (!hasPlace('nest') || !lid || lid.on !== 'nest' || !c.canCarry(lid)) return c.idle();
    c.claim(lid, jarOf(lid));
    c.intoNest(() => seq(c, [
      { d: 0.12, kick: 1.4 },
      {
        d: 0.3, img: 'crow_lean', dy: 1, kick: -1.6,
        on: () => {
          if (lid.on !== 'nest' || !c.canCarry(lid)) return;
          Object.assign(lid, { on: 'carried', by: c, lift: 1 });
          c.carrying = lid;
          still(lid);
        },
      },
      { d: 0.4, img: null, dy: 0 },
    ], { nest: true }, (w) => w.outOfNest(() => closeJar(w, jarOf(lid), backDown))));
  }

  // 发呆时依次判断是否收拾，盖盖，喂鱼，找盖，收小物或吃零食。
  function newDay() {
    const d = new Date(Date.now() - 12 * 3600 * 1000).toDateString();
    if (d === mind.tasteDay) return;
    if (mind.tasteDay && chance(0.25)) mind.taste = SHELF_IDS.slice().sort(() => Math.random() - 0.5);
    mind.tasteDay = d;
    save();
  }

  let lookAt = 0;
  Nest.props.crowDecide = (c) => {
    if (!c.canCarry()) return false;
    newDay();
    const canDeliver = (p) => {
      const h = P().propsHome?.[p.id];
      if (!h) return false;
      return h[0] === 'stand' ? hasPlace('stand') : h[0] === 'shelf' ? hasPlace('shelf', 'desk') : h[0] === 'desk' ? hasPlace('desk') : false;
    };
    const isLoose = (p) => {
      const h = P().propsHome?.[p.id];
      return !!h && free(p) && p.on !== h[0];
    };
    const loose = items.filter((p) => !p.slide && !isLid(p) && canReach(p) && canDeliver(p) && isLoose(p));
    const lids = items.filter((p) => isLid(p) && free(p) && !p.slide && canReach(p) && canReach(jarOf(p)));
    if (lids.length && chance(0.35)) {
      const lid = lids[Math.floor(Math.random() * lids.length)];
      closeJar(c, jarOf(lid), backDown);
      return true;
    }
    const fishFeedP = Nest.feed?.isHungry?.(Nest.fish) ? 0.42 : Nest.feed?.isFull?.(Nest.fish) ? 0.04 : 0.16;
    if (hasPlace('bowl') && Nest.fish.state === 'swim' && chance(fishFeedP)) {
      if (chance(0.5) && Nest.actsMore?.feedFishBeg?.(c)) return true;
      if (crowFeed(c)) return true;
    }
    if (!hasPlace('bowl') && Nest.fish.onFloor() && !Nest.fish.inBed() && Nest.fish.state !== 'held' && chance(fishFeedP)) {
      if (crowFeedFloor(c)) return true;
    }
    const nested = items.find((p) => p.on === 'nest');
    if (hasPlace('nest') && nested && chance(0.3)) { searchLid(c, jarOf(nested)); return true; }
    if (loose.length && chance(0.4)) {
      const p = loose.sort((a, b) => Math.abs(cx(a) - c.x) - Math.abs(cx(b) - c.x))[0];
      fetchHome(c, p, backDown);
      return true;
    }
    if (hasPlace('nest') && chance(0.35) && Nest.trinkets?.tidy?.(c)) return true;
    if (hasPlace('shelf', 'desk') && !tidyNow() && Nest.clock > lookAt && chance(0.3)) {
      if (mind.lastCrowLayout && layoutKey() !== mind.lastCrowLayout && Nest.props.userMoved) {
        Nest.props.userMoved = 0;
        if (++mind.insisted >= 2) {
          const mine = shelfSet().map((p) => p.id);
          mind.taste = mine.concat(SHELF_IDS.filter((id) => !mine.includes(id)));
          mind.insisted = 0; mind.lastCrowLayout = layoutKey(); save();
          lookAt = Nest.clock + rnd(60, 120);
          c.claim(...shelfItems());
          onDesk(c, deskSpot(surf().shelf.x0 + 10), (w) => seq(w, [
            { d: 1.2, dy: -1, on: (q) => Nest.fx.question(q.x + 3, q.y - 21) },
            { d: 0.3, dy: 0 },
          ], deskPose, arrange));
          return true;
        }
      }
      lookAt = Nest.clock + rnd(90, 240);
      inspect(c);
      return true;
    }
    const snackP = Nest.feed?.isFull?.(c) ? 0 : Nest.feed?.isStarving?.(c) ? 0.4 : Nest.feed?.isHungry?.(c) ? 0.18 : 0.04;
    if (hasPlace('desk') && snackP > 0 && chance(snackP) && snack(c)) return true;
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
    feedFloor: () => crowFeedFloor(Nest.crow),
  });
  Nest.propsKit.comfort = comfort;
})();
