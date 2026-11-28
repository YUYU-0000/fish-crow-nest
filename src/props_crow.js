// 乌鸦和架上的东西（props.js 管东西本身）：
// 爱收拾，心里有一套自己觉得好看的摆法（哪样放哪、间距一样两格，隔几天会变）；路过会抬头看架子，
// 不顺眼就跳上桌，一件件叼起来挪到位，差一两格的用嘴推过去，互相占着位置就先搁桌上；地上、桌上有东西多半捡回去；
// 你改了他的摆法，他过一阵再来改；你坚持改两回，他就认了你的顺序
// 偶尔拿一罐下来吃：先开盖（布盖啄松小绳扯下来，木盖叼起来放旁边），往罐口里啄，吃完多半盖好放回去，偶尔忘了盖；
// 罐子开着、盖子不见（被小鱼拖进窝里）：到处找、盯着她、去窝里翻
// 她在缸里游的时候：开了鱼食罐叼到缸沿往水里撒；她被罐子砸哭了：跑过去蹭蹭她，顺手顶开盖子
// 写法照 acts.js：姿势卡拍子一下换到位，压扁弹簧轻轻给一脚；嘴一律不张开
// 出预览视频时可以在 Nest.force 里指定：snackJar（'berry'/'nut'）、afterMeal（'close'/'forget'/'leave'）、searchNest
(() => {
  const { rnd, chance } = Nest;
  const seq = (...a) => Nest.acts.seq(...a);
  const { SURF, SHELF_IDS, LID, DESK_Y, items, mind, byId, cx, free, isLid, lidOf, jarOf, setOpen, on, overlaps, fitX, push, release, drop, still, sprinkle, save } = Nest.propsKit;

  // 架上那几样（罐子和绿植；跑上架的盖子、鱼食罐不算，乌鸦会拿走）
  const shelfSet = () => on('shelf').filter((p) => SHELF_IDS.includes(p.id));
  const layoutKey = () => shelfSet().map((p) => `${p.id}@${Math.round(p.x)}`).join();

  // ---------- 乌鸦心里的摆法：按他喜欢的顺序，间距一样两格，整体在架子中间 ----------
  function targets(ids) {
    const list = ids.map(byId), s = SURF.shelf;
    const total = list.reduce((n, p) => n + p.w, 0) + 2 * (list.length - 1);
    let x = s.x0 + Math.floor((s.x1 - s.x0 - total) / 2);
    const out = {};
    for (const p of list) { out[p.id] = x; x += p.w + 2; }
    return out;
  }
  // 架上现有的东西（加上 extra）按他的喜好该在哪
  const wanted = (extra) => {
    const ids = shelfSet().map((p) => p.id);
    if (extra && !ids.includes(extra)) ids.push(extra);
    return targets(mind.taste.filter((id) => ids.includes(id)));
  };

  const atDesk = (c) => Math.abs(c.y - DESK_Y) < 1;
  // 站在桌上：朝右站，嘴尖在身子前面 9 格，够得着上面架子的东西（东西中间往左 9 格就是他站的位置）
  const deskSpot = (x) => Math.max(SURF.desk.x0 + 6, Math.min(SURF.desk.x1 - 4, Math.round(x - 9)));
  // 跳上桌（已经在桌上就在桌上小蹦过去），站到 x 朝右，then
  function onDesk(c, x, then) {
    const done = () => { c.face = 1; then(c); };
    if (atDesk(c)) return Math.abs(c.x - x) < 1 ? done() : c.jumpTo(x, DESK_Y, 0.3, 2, done);
    c.goTo(x + (c.x < x ? -8 : 8), () => c.jumpTo(x, DESK_Y, 0.5, 10, done));
  }
  const offDesk = (c, then = (c) => c.idle()) => c.jumpTo(Math.min(c.xMax, c.x + 12), c.floor, 0.45, 6, () => then(c));
  const backDown = (c) => (atDesk(c) ? offDesk(c) : c.idle());
  const deskPose = {};

  // 叼起来：探身够一下，叼住，东西先往上提一格再提到位，挺身
  const pickSteps = (p, c) => [
    { d: 0.12, kick: 1.6 },
    { d: 0.25, img: 'crow_lean', dy: -1, kick: -1.6, on: () => {
      p.on = 'carried'; p.by = c; c.carrying = p; p.lift = 2; still(p);
    } },
    { d: 0.3, img: null, dy: 0, kick: 1 },
  ];
  // 放下：探身，东西从嘴下面轻轻落到台面上弹一下，退后半步
  const placeSteps = (p, where, x) => [
    { d: 0.12, kick: 1.4 },
    { d: 0.3, img: 'crow_lean', dy: -1, kick: -1.2, on: () => {
      release(p); still(p);
      p.on = where; p.y = SURF[where].y; p.x = fitX(p, where, x); p.hop = 0.2; save();
    } },
    { d: 0.2, img: null, dy: 0 },
    { d: 0.35, dx: -1, kick: -1 },
    { d: 0.15, dx: 0 },
  ];
  // 差一两格的用嘴推过去：探身碰一下，东西滑到位
  const nudgeSteps = (p, x) => [
    { d: 0.12, kick: 1.2 },
    { d: 0.3, img: 'crow_lean', dy: -1, kick: -1.2, on: () => push(p, x - p.x) },
    { d: 0.4, img: null, dy: 0 },
  ];

  // 走过去把 p 叼起来，then
  function grab(c, p, then) {
    const pick = (c) => seq(c, pickSteps(p, c), p.on === 'floor' ? { floor: true } : deskPose, then);
    if (p.on === 'floor') {
      const side = cx(p) - 9 >= c.xMin ? -1 : 1;
      return c.goTo(cx(p) + side * 9, () => { c.face = -side; pick(c); });
    }
    if (p.on === 'stand') return c.goTo(cx(p) + 12, () => c.jumpTo(Math.min(c.xMax, cx(p) + 9), SURF.stand.y, 0.5, 8, () => { c.face = -1; pick(c); }));
    onDesk(c, p.on === 'shelf' ? deskSpot(cx(p)) : Math.max(SURF.desk.x0 + 6, cx(p) - 9), pick);
  }
  // 把 p 叼回家：架上的东西放到他觉得该放的位置（那儿被占了就放旁边空处，之后再收拾），鱼食罐放回鱼缸架
  const fetchHome = (c, p, then) => grab(c, p, (c) => deliver(c, p, then));
  function deliver(c, p, then) {
    if (p.on !== 'carried' || p.by !== c) return then(c);              // 半路被你拿走了
    if (p.id === 'fishfood') {
      const s = SURF.stand;
      const up = () => c.jumpTo(s.x1 + 6, s.y, 0.5, 8, () => {
        c.face = -1;
        seq(c, placeSteps(p, 'stand', s.x1 - p.w - 1), {}, (c) => c.jumpTo(s.x1 + 14, c.floor, 0.45, 6, () => then(c)));
      });
      return atDesk(c) ? offDesk(c, () => c.goTo(s.x1 + 14, up)) : c.goTo(s.x1 + 14, up);
    }
    const x = wanted(p.id)[p.id];
    onDesk(c, deskSpot(x + p.w / 2), (c) => seq(c, placeSteps(p, 'shelf', x), deskPose, then));
  }

  // 抬头看看架子：顺眼冒小星星；不顺眼冒 … 一件件挪到位
  const tidyNow = () => { const t = wanted(); return shelfSet().every((p) => p.x === t[p.id]); };
  function inspect(c) {
    const ok = tidyNow();
    onDesk(c, deskSpot(SURF.shelf.x0 + 10), (c) => seq(c, [
      { d: 0.12, kick: 1.2 },
      { d: 1.2, dy: -1, kick: -1, on: (c) => { if (!ok) Nest.fx.dots(c.x + 2, c.y - 20); } },
      { d: 0.3, dy: 0 },
    ], deskPose, (c) => (ok ? pleased(c) : arrange(c))));
  }
  // 一次挪一件：先挑要去的位置空着的那件；差一两格的推过去，远的叼起来放过去；
  // 互相占着位置挪不动，就先把一件叼下来放桌上，等别的挪好了再放回去；挪了十来下还没好就算了
  function arrange(c, n = 0) {
    const next = (c) => arrange(c, n + 1);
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
    if (!overlaps(p, x, list) && Math.abs(x - p.x) <= 2) {
      return onDesk(c, deskSpot(cx(p) - Math.sign(x - p.x)), (c) => seq(c, [...nudgeSteps(p, x), { d: 0.4 }], deskPose, next));   // 等它滑停了再看下一件
    }
    grab(c, p, (c) => {
      if (p.on !== 'carried') return pleased(c);
      if (!overlaps(p, x, on('shelf'))) return onDesk(c, deskSpot(x + p.w / 2), (c) => seq(c, placeSteps(p, 'shelf', x), deskPose, next));
      p.parkedBy = c;                                                  // 位置还被占着：先搁桌上
      onDesk(c, deskSpot(60), (c) => { c.face = 1; seq(c, placeSteps(p, 'desk', c.x + 9 - p.w / 2), deskPose, next); });
    });
  }
  // 挺满意：头上冒小星星，跳下桌
  function pleased(c) {
    seq(c, [
      { d: 0.12, kick: 1.2 },
      { d: 0.8, kick: -1.4, on: (c) => {
        for (const [dx, dy] of [[-3, -2], [3, -3], [0, -5]]) Nest.fx.add({ x: c.x + 9 + dx, y: SURF.shelf.y - 6 + dy, vy: -3, life: 0.5, color: '#FFF6C8' });
      } },
      { d: 0.3 },
    ], deskPose, (c) => offDesk(c));
  }

  // ---------- 开盖、盖上 ----------
  // 罐子在他嘴前面（桌上：嘴尖那格；架上：站在桌上抬头够得着），他朝右站着
  // 布盖：啄两下把小绳啄松，叼住一扯，布盖滑下来搭在罐子旁边；木盖：叼起来放旁边
  function openJar(c, jar, then) {
    const lid = lidOf(jar), where = jar.on, beside = jar.x + jar.w + 1;
    if (jar.open || lid.on !== 'jar' || !free(jar)) return then(c);
    if (jar.id === 'berry') {
      const peck = { d: 0.22, img: 'crow_lean', dy: -1, kick: 1, on: () => Nest.fx.add({ x: cx(jar), y: jar.y - jar.h, vy: -3, life: 0.3, color: '#C9A04A' }) };
      const up = { d: 0.22, img: null, dy: 0 };
      return seq(c, [{ d: 0.12, kick: 1.4 }, peck, up, peck, up,
        { d: 0.3, img: 'crow_lean', dy: -1, kick: -1.8, on: () => {                    // 一扯
          setOpen(jar, true);
          Object.assign(lid, { on: where, x: fitX(lid, where, beside), y: SURF[where].y });
          push(lid, 2);
          save();
        } },
        { d: 0.4, img: null, dy: 0 }], deskPose, then);
    }
    lid.x = jar.x; lid.y = jar.y - jar.h;
    seq(c, [
      { d: 0.12, kick: 1.4 },
      { d: 0.25, img: 'crow_lean', dy: -1, kick: -1.6, on: () => {
        setOpen(jar, true); lid.on = 'carried'; lid.by = c; c.carrying = lid; lid.lift = 1; still(lid);
      } },
      { d: 0.3, img: null, dy: 0, kick: 1 },
      { d: 0.2, dx: 1 },
      ...placeSteps(lid, where, beside),
    ], deskPose, then);
  }
  // 盖上：把盖子叼过来盖到罐口上；布盖盖好再啄两下当作系上（已经叼着盖子就直接去盖）
  // 盖子在窝里（被小鱼拖进去了）：他找不到，歪头冒问号
  function closeJar(c, jar, then) {
    const lid = lidOf(jar);
    const holding = lid.on === 'carried' && lid.by === c;
    if (!jar.open || lid.on === 'jar') { if (holding) drop(lid); return then(c); }
    if (!holding && (lid.on === 'nest' || !free(lid) || !free(jar))) {
      return seq(c, [{ d: 0.12, kick: 1.2 }, { d: 1.2, on: (c) => Nest.fx.question(c.x + 3, c.y - 20) }], atDesk(c) ? deskPose : { floor: true }, then);
    }
    const go = (c) => {
      if (lid.on !== 'carried') return then(c);
      const spot = jar.on === 'shelf' ? deskSpot(cx(jar)) : jar.on === 'desk' ? Math.max(SURF.desk.x0 + 6, Math.round(cx(jar) - 9)) : null;
      const cap = (c) => seq(c, [
        { d: 0.12, kick: 1.4 },
        { d: 0.3, img: 'crow_lean', dy: -1, kick: -1.2, on: () => {
          release(lid); still(lid);
          if (!jar.open || !free(jar)) { Object.assign(lid, { on: 'fall', vx: 0, vy: 0 }); return; }   // 罐子被你拿走了
          lid.on = 'jar'; setOpen(jar, false); jar.hop = 0.2; save();
        } },
        { d: 0.25, img: null, dy: 0 },
        ...(jar.id === 'berry' ? [{ d: 0.2, img: 'crow_lean', dy: -1, kick: 1 }, { d: 0.2, img: null, dy: 0 },
          { d: 0.2, img: 'crow_lean', dy: -1, kick: 1 }, { d: 0.25, img: null, dy: 0 }] : []),
      ], c.y < c.floor - 1 ? deskPose : { floor: true }, then);
      if (spot !== null) return onDesk(c, spot, cap);
      if (jar.on === 'floor') return c.goTo(cx(jar) - 9, () => { c.face = 1; cap(c); });
      // 鱼缸架上：站到架子右头朝左（已经在架子上就直接盖）
      const s = SURF.stand;
      if (Math.abs(c.y - s.y) < 1) { c.face = -1; return cap(c); }
      const up = () => c.jumpTo(s.x1 + 6, s.y, 0.5, 8, () => { c.face = -1; cap(c); });
      return atDesk(c) ? offDesk(c, () => c.goTo(s.x1 + 14, up)) : c.goTo(s.x1 + 14, up);
    };
    if (holding) go(c); else grab(c, lid, go);
  }

  // 拿一罐下来吃两口：叼到桌上放下，打开盖，低头往罐口里啄几下掉点碎屑；
  // 吃完多半盖好放回去，偶尔忘了盖（盖子留在桌上，罐子开着），偶尔干脆连罐子都搁在桌上
  function snack(c) {
    const jars = items.filter((p) => LID[p.id] && free(p));
    if (!jars.length) return false;
    const p = jars.find((q) => q.id === Nest.forced('snackJar', () => null)) || jars[Math.floor(Math.random() * jars.length)];
    const crumbs = p.id === 'berry' ? '#B5524A' : '#CDA574';
    const peck = { d: 0.25, img: 'crow_lean', dy: 1, kick: 1.2,
      on: () => Nest.fx.add({ x: cx(p) + rnd(-1, 1), y: p.y - p.h - 1, vy: -rnd(3, 6), vx: rnd(-6, 6), g: 40, life: 0.5, color: crumbs }) };
    const up = { d: 0.3, img: null, dy: 0 };
    const afterMeal = (c) => {
      const r = Math.random();
      const how = Nest.forced('afterMeal', () => (r < 0.7 ? 'close' : r < 0.85 ? 'forget' : 'leave'));
      if (how === 'close') return closeJar(c, p, (c) => fetchHome(c, p, backDown));   // 盖好放回去
      if (how === 'forget') return fetchHome(c, p, backDown);                         // 忘了盖，罐子放回去，盖子留在桌上
      offDesk(c);                                                                     // 都懒得管了
    };
    const eat = (c) => seq(c, placeSteps(p, 'desk', c.x + 9 - p.w / 2), deskPose, (c) => openJar(c, p, (c) => {
      c.face = 1;
      onDesk(c, Math.max(SURF.desk.x0 + 6, Math.round(cx(p) - 9)), (c) =>
        seq(c, [{ d: 0.3 }, peck, up, peck, up, peck, up, peck, { d: 0.6, img: null, dy: 0, kick: -1.4 }], deskPose, afterMeal));
    }));
    grab(c, p, (c) => (p.on === 'carried' ? onDesk(c, Math.max(SURF.desk.x0 + 6, Math.min(62, Math.round(c.x))), eat) : backDown(c)));
    return true;
  }

  // 乌鸦哄她：跑过来歪头看一眼，挨过去蹭蹭，冒爱心；她停下不哭，眯眼；盖子还盖着就顺手用嘴顶开
  function comfort(c, f) {
    if (!f.crying || !c.isFree()) return;
    c.busy = 'props';
    const side = f.x + 12 <= c.xMax ? 1 : -1;
    c.goTo(f.x + side * 12, () => {
      if (!f.crying) return c.idle();
      c.face = -side;
      seq(c, [
        { d: 0.6, img: 'crow_tilt' },
        { d: 0.12, img: null, kick: 1.4 },
        { d: 1.4, dx: -side * 2, kick: -1.2, tick: (t, dt, c) => { c.pose.dx = -side * 2 + Math.round(Math.sin(t * 8)); },
          on: () => {
            Nest.fx.heart(f.x - 2, f.y - 16);
            seq(f, [{ d: 1.6, img: 'fish_happy', kick: 1.2 }], { floor: true }, (f) => { f.crying = false; Nest.propsKit.fishEat(f); });   // 哄好了去吃（props_fish.js）
          } },
        { d: 0.4, dx: 0 },
      ], { floor: true }, (c) => {
        const jar = byId('fishfood'), lid = lidOf(jar);
        if (jar.on !== 'floor' || jar.open || lid.on !== 'jar') return c.idle();
        c.goTo(cx(jar) - side * 9, () => {                               // 顺手用嘴把盖子顶开
          c.face = side;
          seq(c, [
            { d: 0.12, kick: 1.4 },
            { d: 0.25, img: 'crow_lean', dy: 1, kick: -1.6, on: () => {
              if (jar.open || lid.on !== 'jar') return;
              setOpen(jar, true);
              Object.assign(lid, { on: 'fall', x: jar.x, y: jar.y - jar.h, vx: side * 35, vy: -55 });
              save();
            } },
            { d: 0.4, img: null, dy: 0 },
          ], { floor: true }, (c) => c.idle(rnd(2, 4)));
        });
      });
    });
  }

  // ---------- 乌鸦往缸里撒鱼食（她在缸里游的时候） ----------
  // 跳上鱼缸架把盖子叼开放旁边，叼起罐子跳下来，跳上缸沿歪一下罐口撒两回，下来把罐子放回去盖好
  function crowFeed(c) {
    const jar = byId('fishfood'), s = SURF.stand;
    if (jar.on !== 'stand') return false;
    const onStand = (c, then) => c.goTo(s.x1 + 14, () => c.jumpTo(s.x1 + 6, s.y, 0.5, 8, () => { c.face = -1; then(c); }));
    const tip = { d: 0.35, img: 'crow_lean', dy: 1, kick: 1.2, on: (c) => sprinkle(c.x - 9, c.y - 8, 3) };
    const toRim = (c) => c.jumpTo(s.x1 + 14, c.floor, 0.45, 6, () => c.onRim(() => {
      c.face = -1;
      seq(c, [{ d: 0.4 }, tip, { d: 0.4, img: null, dy: 0 }, tip, { d: 0.6, img: null, dy: 0 }], {}, (c) =>
        c.jumpTo(56, c.floor, 0.5, 10, () => fetchHome(c, jar, (c) => closeJar(c, jar, backDown))));
    }));
    onStand(c, (c) => openJar(c, jar, (c) => seq(c, pickSteps(jar, c), {}, (c) => (jar.on === 'carried' ? toRim(c) : backDown(c)))));
    return true;
  }

  // ---------- 盖子不见了 ----------
  // 罐子开着、盖子不在罐子旁边：左看右看，桌上找一圈，低头看看地上，冒问号；转过去盯着她看一会儿冒 …（猜到是她）；
  // 一半时候直接去窝里翻，一半先放着
  function searchLid(c, jar) {
    const lid = lidOf(jar), f = Nest.fish;
    const look = { d: 1.6, tick: (t, dt, c) => { c.face = Math.floor(t / 0.4) % 2 ? 1 : -1; } };
    const where = atDesk(c) ? deskPose : { floor: true };
    seq(c, [
      { d: 0.12, kick: 1.2 },
      look,
      { d: 0.3, img: 'crow_lean', dy: 1 },                                // 低头看看
      { d: 0.3, img: null, dy: 0 },
      { d: 1.0, on: (c) => Nest.fx.question(c.x + 3, c.y - 20) },
      { d: 1.4, on: (c) => { c.face = f.x > c.x ? 1 : -1; Nest.fx.dots(c.x + 2, c.y - 20); } },   // 盯着她
    ], where, (c) => {
      if (lid.on === 'nest' && Nest.forced('searchNest', () => chance(0.5))) return (atDesk(c) ? offDesk(c, (c) => nestFetch(c, lid)) : nestFetch(c, lid));
      backDown(c);
    });
  }

  // 去窝里把她拖进去的布盖翻出来，拿去盖上
  function nestFetch(c, lid) {
    c.intoNest(() => seq(c, [
      { d: 0.12, kick: 1.4 },
      { d: 0.3, img: 'crow_lean', dy: 1, kick: -1.6, on: () => { Object.assign(lid, { on: 'carried', by: c, lift: 1 }); c.carrying = lid; still(lid); } },
      { d: 0.4, img: null, dy: 0 },
    ], { nest: true }, (c) => c.outOfNest(() => closeJar(c, jarOf(lid), backDown))));
  }

  // ---------- 发呆时管不管架上这些东西（props.js 的 decide 叫这个）；安排了就返回 true ----------
  function newDay() {
    const d = new Date(Date.now() - 12 * 3600 * 1000).toDateString();
    if (d === mind.tasteDay) return;
    if (mind.tasteDay && chance(0.25)) mind.taste = SHELF_IDS.slice().sort(() => Math.random() - 0.5);   // 隔几天换个喜好
    mind.tasteDay = d;
    save();
  }
  let lookAt = 0;
  Nest.props.crowDecide = (c) => {
    newDay();
    // 不在家的：地上、桌上的，跑到鱼缸架上的罐子和绿植，跑到木架上的鱼食罐（盖子另算）
    const loose = items.filter((p) => !p.slide && !isLid(p) && (p.on === 'floor' || p.on === 'desk' ||
      (p.on === 'stand' && p.id !== 'fishfood') || (p.on === 'shelf' && p.id === 'fishfood')));
    const lids = items.filter((p) => isLid(p) && free(p) && !p.slide);
    if (lids.length && chance(0.35)) {                                 // 盖子没盖：想起来了，去盖上
      const lid = lids[Math.floor(Math.random() * lids.length)];
      closeJar(c, jarOf(lid), backDown);
      return true;
    }
    if (Nest.fish.state === 'swim' && chance(0.15) && crowFeed(c)) return true;   // 她在缸里游：去给她撒鱼食
    const nested = items.find((p) => p.on === 'nest');
    if (nested && chance(0.3)) { searchLid(c, jarOf(nested)); return true; }   // 罐子开着，盖子不见了：找
    if (loose.length && chance(0.4)) {                                 // 地上、桌上有东西：捡回去
      const p = loose.sort((a, b) => Math.abs(cx(a) - c.x) - Math.abs(cx(b) - c.x))[0];
      fetchHome(c, p, backDown);
      return true;
    }
    if (!tidyNow() && Nest.clock > lookAt && chance(0.3)) {
      // 你在他摆好以后又改了：他再改一次；你坚持改第二回，他就认了你的
      if (mind.lastCrowLayout && layoutKey() !== mind.lastCrowLayout && Nest.props.userMoved) {
        Nest.props.userMoved = 0;
        if (++mind.insisted >= 2) {
          const mine = shelfSet().map((p) => p.id);
          mind.taste = mine.concat(SHELF_IDS.filter((id) => !mine.includes(id)));
          mind.insisted = 0; mind.lastCrowLayout = layoutKey(); save();
          lookAt = Nest.clock + rnd(60, 120);
          onDesk(c, deskSpot(SURF.shelf.x0 + 10), (c) => seq(c, [
            { d: 1.2, dy: -1, on: (c) => Nest.fx.question(c.x + 3, c.y - 20) },
            { d: 0.3, dy: 0 },
          ], deskPose, arrange));                                      // 认了你的顺序，只把间距推匀
          return true;
        }
      }
      lookAt = Nest.clock + rnd(90, 240);                              // 你改完他不马上跟你较劲，过一阵才来
      inspect(c);
      return true;
    }
    if (chance(0.04) && snack(c)) return true;
    return false;
  };

  Object.assign(Nest.props.demo, {                                      // 出预览视频用
    setTaste(t) { mind.taste = t; mind.lastCrowLayout = null; mind.insisted = 0; },
    inspect: () => inspect(Nest.crow),
    fetch: (id) => fetchHome(Nest.crow, byId(id), backDown),
    snack: () => snack(Nest.crow),
    close: (id) => closeJar(Nest.crow, byId(id), backDown),
    nestFetch: () => nestFetch(Nest.crow, items.find((p) => p.on === 'nest')),
    search: (id) => searchLid(Nest.crow, byId(id)),
    feed: () => crowFeed(Nest.crow),
  });
  Nest.propsKit.comfort = comfort;                                      // 小鱼被砸哭时 props_fish.js 叫他来哄
})();
