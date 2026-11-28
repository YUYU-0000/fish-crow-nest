// 能拿起来挪的小物件：墙上木架的浆果罐、小绿植、花生罐，鱼缸架上的鱼食罐（样子在 props_art.js，art/props.py 导出）
// 鱼鱼：按住拖起来，拿在手上会跟着甩；松手往下掉，落在哪就停在哪（木架、桌上、鱼缸架、地上），不会自己排整齐；
//       落到地上弹两下；永远摔不坏，绿植掉了撒一点土
// 乌鸦：爱收拾，心里有一套自己觉得好看的摆法（哪样放哪、间距一样，隔几天会变）；路过会抬头看架子，
//       不顺眼就跳上桌，一件件叼起来挪到位，差一两格的用嘴推过去；地上、桌上有东西多半捡回去；
//       偶尔拿一罐下来吃两口，吃完多半放回去，偶尔懒得放。你改了他的摆法，他过一阵再来改；你坚持改两回，他就认了你的
// 小鱼：没有审美只管玩：地上的东西拿脑门一拱，滑出去几格慢慢停；偶尔拱到窝边、鱼缸边；蹦上桌会把桌边的东西碰下去
// 罐子有盖：浆果罐是系着小绳的粉布盖，花生罐是木盖。乌鸦吃之前先打开（啄松小绳扯下布盖、叼起木盖放旁边），
//       吃完多半盖回去，偶尔忘了，过一阵想起来再盖；布盖掉到地上，小鱼可能拱回窝里当小毯子，他找不到会冒问号；
//       你把盖子丢到开着的罐口上，也就盖上了；罐子开着放久了，他路过会发现盖子不见，到处找，找不到就怀疑是她
// 鱼食罐（红盖）：小鱼饿了自己吃：蹦起来撞柜门，罐子晃两下掉到地上（三成砸在她头上，砸扁冒星星，哭一会儿；
//       乌鸦醒着多半跑来蹭蹭她哄好；没砸到就吓一跳往后蹦），她用脑门顶开盖子，往罐口里一下一下地啄；
//       吃完不管，罐子开着、盖子丢在一边，等乌鸦来收拾；她在缸里游的时候，乌鸦会开了罐叼到缸沿，往水里撒鱼食；
//       你把开着的罐子拿到鱼缸上方晃一晃也能撒，盖着的晃两下盖子会先弹开
// 叼着、拿着的东西比嘴和手慢半拍，跟着晃；叼起来先往上提一格再提到位，放下时轻轻落下弹一下
// 摆在哪、乌鸦喜欢怎么摆，存在这台电脑上，下次打开还是那样
// 写法照 acts.js：姿势卡拍子一下换到位，压扁弹簧轻轻给一脚；嘴一律不张开
(() => {
  const { rnd, chance } = Nest;
  // 出预览视频时可以指定走哪条路：Nest.wake.force 里的 snackJar（'berry'/'nut'）、afterMeal（'close'/'forget'/'leave'）、toNest、searchNest、bonk、comfort
  const force = (key, fallback) => (key in Nest.wake.force ? Nest.wake.force[key] : fallback());
  const seq = (...a) => Nest.acts.seq(...a);
  const ART = Nest.PROP_ART;

  // 能放东西的台面：顶面在哪一行、左右到哪
  const SURF = {
    shelf: { y: 31, x0: 69, x1: 89 },
    desk: { y: 43, x0: 47, x1: 83 },
    stand: { y: 49, x0: 11, x1: 39 },
    floor: { y: 79, x0: 6, x1: 114 },
  };
  const SHELF_IDS = ['berry', 'plant', 'nut'];
  const HOME = { berry: ['shelf', 70], plant: ['shelf', 77], nut: ['shelf', 82], fishfood: ['stand', 35] };
  const LID = { berry: 'berry_lid', nut: 'nut_lid', fishfood: 'fishfood_lid' };   // 哪个罐子配哪个盖
  const FLAKE = ['#E8A04A', '#F2C46A'];                                 // 鱼食片
  const NEST_SPOT = { x: 95, y: 58 };                                   // 布盖被小鱼拖进窝里，搭在这儿
  const GRAV = 260;
  const SAVE_KEY = 'nest.props';
  const DESK_Y = SURF.desk.y;

  // 每样：{ id, w, h, x 左边, y 底边, on 在哪（shelf desk stand floor held fall carried；盖子还有 jar 盖在罐上、nest 在窝里）,
  //        open 罐子开着没, vx, vy,
  //        slide 被拱出去还在滑的速度, hop 弹一下还剩多久, lift 刚叼起来还差几格提到位, by 谁叼着,
  //        ox/ovx、oy/ovy 叼着拿着时比嘴和手慢半拍的偏移（弹簧） }
  const make = (id, on, x) => {
    const a = ART[id];
    return { id, w: a.rows[0].length, h: a.rows.length, x, y: SURF[on] ? SURF[on].y : 0, on, open: false, vx: 0, vy: 0,
      slide: 0, hop: 0, lift: 0, by: null, ox: 0, ovx: 0, oy: 0, ovy: 0, ax: null, ay: null, avx: 0, avy: 0 };
  };
  const items = [...Object.keys(HOME).map((id) => make(id, ...HOME[id])), ...Object.values(LID).map((id) => make(id, 'jar', 0))];
  const byId = (id) => items.find((p) => p.id === id);
  const cx = (p) => p.x + p.w / 2;
  const free = (p) => ['shelf', 'desk', 'stand', 'floor'].includes(p.on);
  const isLid = (p) => p.id.endsWith('_lid');
  const lidOf = (jar) => byId(LID[jar.id]);
  const jarOf = (lid) => byId(lid.id.replace('_lid', ''));
  const art = (p) => ART[p.open ? `${p.id}_open` : p.id];
  // 打开、盖上：换成开着的样子（矮一截，底边不动）
  function setOpen(jar, open) {
    jar.open = open;
    jar.h = art(jar).rows.length;
  }

  // ---------- 存起来 ----------
  const store = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  let taste = SHELF_IDS.slice().sort(() => Math.random() - 0.5);     // 乌鸦觉得好看的摆法：架上从左到右
  let tasteDay = null, insisted = 0, lastCrowLayout = null;
  function save() {
    if (!store) return;
    try {
      store.setItem(SAVE_KEY, JSON.stringify({
        items: items.map((p) => ({ id: p.id, on: free(p) || p.on === 'jar' || p.on === 'nest' ? p.on : 'floor', x: Math.round(p.x), open: p.open })),
        taste, tasteDay, insisted, lastCrowLayout,
      }));
    } catch (e) { /* 存不了就算了 */ }
  }
  (function load() {
    let s = null;
    try { s = store && JSON.parse(store.getItem(SAVE_KEY)); } catch (e) { s = null; }
    if (!s) return;
    for (const q of s.items || []) {
      const p = byId(q.id);
      if (!p) continue;
      if (q.on === 'jar' || q.on === 'nest') { p.on = q.on; continue; }
      if (!SURF[q.on]) continue;
      p.on = q.on; p.x = q.x; p.y = SURF[q.on].y;
      if (LID[p.id]) setOpen(p, !!q.open);
    }
    for (const [jar, lid] of Object.entries(LID)) if (byId(lid).on !== 'jar') setOpen(byId(jar), true);   // 盖子不在罐上，罐子就是开着的
    if (Array.isArray(s.taste) && s.taste.length === SHELF_IDS.length) taste = s.taste;
    tasteDay = s.tasteDay || null; insisted = s.insisted || 0; lastCrowLayout = s.lastCrowLayout || null;
  })();

  // ---------- 台面上：落在哪就停哪，叠到别的东西上了往旁边让一让 ----------
  const on = (where) => items.filter((p) => p.on === where).sort((a, b) => a.x - b.x);
  const overlaps = (p, x, list) => list.some((q) => q !== p && x < q.x + q.w + 1 && q.x < x + p.w + 1);
  // 在台面 where 上离 x 最近、放得下 p 的位置
  function fitX(p, where, x) {
    const s = SURF[where], list = on(where).filter((q) => q !== p);
    x = Math.max(s.x0, Math.min(s.x1 - p.w, Math.round(x)));
    for (let d = 0; d <= s.x1 - s.x0; d++) {
      for (const t of [x - d, x + d]) if (t >= s.x0 && t <= s.x1 - p.w && !overlaps(p, t, list)) return t;
    }
    return x;
  }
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
    return targets(taste.filter((id) => ids.includes(id)));
  };

  // ---------- 往下掉、落下 ----------
  // 盖子落到开着的罐口上：盖上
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
    p.vx = p.vy = 0;
    p.on = where; p.y = y;
    p.x = where === 'floor' ? Math.max(SURF.floor.x0, Math.min(SURF.floor.x1 - p.w, Math.round(p.x))) : fitX(p, where, p.x);
    p.hop = 0.15;
    save();
    if (p.onLand) { const fn = p.onLand; p.onLand = null; fn(p); }
  }
  function fall(p, dt) {
    const y0 = p.y;
    p.vy += GRAV * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.x < 4 || p.x + p.w > 116) { p.x = Math.max(4, Math.min(116 - p.w, p.x)); p.vx = -p.vx * 0.5; }
    if (p.vy <= 0) return;
    if (Nest.inBowl(cx(p), p.y - 2)) {                                 // 掉进鱼缸：扑通一声弹出来掉地上
      Nest.fx.splash(cx(p), Nest.BOWL.y - Nest.BOWL.r + 3, 6);
      p.vx = cx(p) < Nest.BOWL.x ? -40 : 40; p.vy = -60; p.y = Nest.BOWL.y - Nest.BOWL.r;
      return;
    }
    if (isLid(p) && capIfOnJar(p)) return;
    if (p.bonk) {                                                      // 砸到她头上：咚一下弹开
      const f = p.bonk;
      if (Math.abs(cx(p) - f.x) <= 6 && p.y >= f.y - 10) {
        p.bonk = null;
        p.y = f.y - 11; p.vy = -55; p.vx = 30;
        return bonked(f);
      }
    }
    for (const where of ['shelf', 'desk', 'stand']) {                  // 穿过台面那一行就落在上面
      const s = SURF[where];
      if (y0 <= s.y && p.y >= s.y && cx(p) >= s.x0 && cx(p) <= s.x1) return settle(p, where, s.y);
    }
    if (p.y < SURF.floor.y) return;
    p.y = SURF.floor.y;
    if (p.vy > 50) {                                                   // 地上弹两下
      p.vy = -p.vy * 0.35; p.vx *= 0.5;
      if (p.id === 'plant') for (let k = 0; k < 3; k++) Nest.fx.add({ x: cx(p) + rnd(-2, 2), y: p.y - 1, vy: -rnd(4, 8), life: 0.35, color: '#7A5434' });
      return;
    }
    settle(p, 'floor', SURF.floor.y);
  }
  // 被拱、被推：顺着滑出去，越滑越慢，停住扬一点灰（只在台面、地上滑）
  function slide(p, dt) {
    const s = SURF[p.on];
    p.x += p.slide * dt;
    p.slide *= Math.exp(-7 * dt);
    if (p.x < s.x0 || p.x + p.w > s.x1) { p.x = Math.max(s.x0, Math.min(s.x1 - p.w, p.x)); p.slide = 0; }
    if (Math.abs(p.slide) < 3) {
      p.slide = 0;
      p.x = p.on === 'floor' ? Math.round(p.x) : fitX(p, p.on, p.x);
      if (p.on === 'floor') Nest.fx.dust(cx(p), p.y, 2);
      save();
    }
  }
  const push = (p, dist) => { p.slide = dist * 7; p.hop = 0.12; };   // 滑出去大约 dist 格

  // ---------- 叼着、拿着：跟着嘴和手走，慢半拍晃一晃 ----------
  // 叼着的那只不去跟另一只碰面玩（creature.js 的 isFree 看 carrying）
  const release = (p) => { if (p.by) p.by.carrying = null; p.by = null; };
  const drop = (p) => { release(p); Object.assign(p, { on: 'fall', vx: 0, vy: 0, lift: 0 }); };
  // 乌鸦嘴尖在身子中间往前 9 格；叼着的东西底边挂在脚底往上 8 格
  const beak = (c) => {
    const ps = c.state === 'act' ? c.pose : { dx: 0, dy: 0 };
    return { x: c.x + ps.dx + c.face * 9, y: c.y + ps.dy - 8 };
  };
  // 跟着 (x, y) 走：手或嘴一加速，东西往反方向晃，弹簧拉回来
  function follow(p, x, y, dt) {
    if (p.ax === null || dt <= 0) { p.ax = x; p.ay = y; p.avx = p.avy = 0; }
    const vx = (x - p.ax) / Math.max(dt, 1e-3), vy = (y - p.ay) / Math.max(dt, 1e-3);
    const fx = -(vx - p.avx) * 0.6, fy = -(vy - p.avy) * 0.6;
    p.ax = x; p.ay = y; p.avx = vx; p.avy = vy;
    p.ovx += (-140 * p.ox - 9 * p.ovx + fx) * dt; p.ox = Math.max(-2, Math.min(2, p.ox + p.ovx * dt));
    p.ovy += (-140 * p.oy - 9 * p.ovy + fy) * dt; p.oy = Math.max(-2, Math.min(2, p.oy + p.ovy * dt));
    p.x = Math.round(x - p.w / 2); p.y = Math.round(y) + p.lift;
  }
  const still = (p) => { p.ox = p.ovx = p.oy = p.ovy = 0; p.ax = null; };

  // ---------- 鱼食 ----------
  const B = () => Nest.BOWL;
  const overBowl = (x, y) => Math.abs(x - B().x) <= B().r - 2 && y < B().y - B().r + 4;
  // 撒几片鱼食：从 (x, y) 掉下去，进了水慢慢往下沉；小鱼在缸里就游过去一口一口吃，冒小泡泡；不在缸里就过来跳进去
  function sprinkle(x, y, n) {
    const surface = B().y - 6;
    for (let k = 0; k < n; k++) {
      const fx0 = x + rnd(-2, 2);
      const fall = Math.max(0.05, (surface - y) / 40);
      Nest.fx.add({ x: fx0, y, vy: 40, life: fall, color: FLAKE[k % 2] });
      Nest.after(fall, () => Nest.fx.add({ x: fx0, y: surface, vy: 2.5, sway: 0.08, life: 2.6, color: FLAKE[k % 2] }));
    }
    const f = Nest.fish;
    if (f.state === 'swim') {
      f.swimFor = Math.max(f.swimFor, f.t + 4);                       // 有吃的，多游一会儿
      for (let k = 0; k < 4; k++) Nest.after(0.6 + k * 0.6, () => { if (f.state === 'swim') Nest.fx.bubble(f.x + f.face * 6, f.y - 6); });
      Nest.after(2.8, () => { if (f.state === 'swim') Nest.fx.heart(f.x - 1, f.y - 14); });
    } else if (f.isFree() && !Nest.life.sleepy(f)) {
      f.goTo(44, () => f.jumpTo(B().x, B().y + 6, 0.5, 14, () => f.dunk(rnd(5, 8))));
    }
  }
  // 你拿着鱼食罐在鱼缸上方左右晃：每晃一下撒两三片；盖着的晃两下盖子先弹开
  function shake(p) {
    const dir = Math.sign(p.avx);
    const turned = Math.abs(p.avx) > 40 && dir && dir !== p.shakeDir;
    if (Math.abs(p.avx) > 40) p.shakeDir = dir;
    if (!turned || !overBowl(cx(p), p.y - p.h)) return;
    if (!p.open) {
      p.shakes = (p.shakes || 0) + 1;
      if (p.shakes < 2) return;
      p.shakes = 0;
      const lid = lidOf(p);
      setOpen(p, true);
      Object.assign(lid, { on: 'fall', x: p.x, y: p.y - p.h, vx: rnd(-30, 30), vy: -70 });
      return save();
    }
    sprinkle(cx(p), p.y - p.h, 3);
  }

  // ---------- 每帧 ----------
  const api = {};
  let liftT = 0;
  api.update = (dt) => {
    liftT += dt;
    const step = liftT >= 0.08;                                        // 提起来一格一格卡拍子
    if (step) liftT = 0;
    for (const p of items) {
      if (p.hop) p.hop = Math.max(0, p.hop - dt);
      if (p.lift && step) p.lift--;
      if (p.on === 'fall') fall(p, dt);
      else if (p.on === 'held') { follow(p, Nest.hand.x, Nest.hand.y + p.h / 2, dt); if (p.id === 'fishfood') shake(p); }
      else if (p.on === 'carried') {
        // 叼着的时候它只会走、蹦、跳、演小段；变成别的（被叫去睡、发呆了）说明这趟被打断了，嘴一松掉下去
        if (!['walk', 'hop', 'jump', 'act'].includes(p.by.state)) drop(p);
        else { const b = beak(p.by); follow(p, b.x, b.y, dt); }
      } else if (p.slide) slide(p, dt);
    }
  };

  // ---------- 画：按所在那几格的光上色；房间正在换天色、开关灯时两种光淡入淡出 ----------
  const looks = () => {
    const r = Nest.room, now = `${r.time}_${r.curt}_${r.lamp}`;
    return r.fade < 1 && r.prev ? [[r.prev.slice(5), 1], [now, r.fade]] : [[now, 1]];
  };
  function drawOne(ctx, p) {
    if (p.on === 'jar') return;                                        // 盖在罐子上的画在罐子的图里
    const x = p.on === 'nest' ? NEST_SPOT.x : Math.round(p.x + p.ox);
    const y = p.on === 'nest' ? NEST_SPOT.y - p.h : Math.round(p.y + p.oy - p.h - (p.hop > 0.05 ? 1 : 0));
    const key = p.open ? `${p.id}_open` : p.id;
    for (const [look, a] of looks()) {
      ctx.globalAlpha = a;
      ctx.drawImage(Nest.light.sprite(key, art(p), x, y, look), x, y);
    }
    ctx.globalAlpha = 1;
  }
  // back：台面上、地上的（画在两只后面）；front：叼着的、手上的、正在掉的
  api.draw = (ctx, layer) => {
    for (const p of items) {
      const front = ['held', 'carried', 'fall'].includes(p.on);
      if (front === (layer === 'front')) drawOne(ctx, p);
    }
  };

  // ---------- 鼠标（hand.js 用 hit、pickUp、throwAt、poke） ----------
  let grabbed = null;
  api.handle = {
    hit(x, y) {
      grabbed = items.slice().reverse().find((p) => {
        if (p.on === 'nest') return Math.abs(x - NEST_SPOT.x - 2) <= 3 && Math.abs(y - NEST_SPOT.y) <= 3;   // 窝里那块布能掏出来
        return free(p) && x >= p.x - 1 && x <= p.x + p.w && y >= p.y - p.h - 1 && y <= p.y;
      }) || null;
      return !!grabbed;
    },
    pickUp() { Object.assign(grabbed, { on: 'held', hop: 0, slide: 0 }); still(grabbed); },
    throwAt(x, yTop, vx, vy) {
      const p = grabbed;
      Object.assign(p, { on: 'fall', x: x - p.w / 2, y: yTop + p.h, vx: vx * 0.6, vy: vy * 0.6 });
      still(p);
      api.userMoved = Nest.clock;
    },
    poke() {                                                          // 点一下：弹一下
      const p = grabbed;
      p.hop = 0.18;
      if (p.id === 'plant') Nest.fx.add({ x: cx(p), y: p.y - p.h - 1, vy: -4, life: 0.4, color: '#78A562' });
    },
  };

  // 被拎起来：嘴里叼着的掉下去
  api.dropFrom = (c) => { for (const p of items) if (p.on === 'carried' && p.by === c) drop(p); };

  // ---------- 乌鸦 ----------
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
      lastCrowLayout = layoutKey(); save();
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
    if (jar.open || lid.on !== 'jar') return then(c);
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
    const p = jars.find((q) => q.id === force('snackJar', () => null)) || jars[Math.floor(Math.random() * jars.length)];
    const crumbs = p.id === 'berry' ? '#B5524A' : '#CDA574';
    const peck = { d: 0.25, img: 'crow_lean', dy: 1, kick: 1.2,
      on: () => Nest.fx.add({ x: cx(p) + rnd(-1, 1), y: p.y - p.h - 1, vy: -rnd(3, 6), vx: rnd(-6, 6), g: 40, life: 0.5, color: crumbs }) };
    const up = { d: 0.3, img: null, dy: 0 };
    const afterMeal = (c) => {
      const r = Math.random();
      const how = force('afterMeal', () => (r < 0.7 ? 'close' : r < 0.85 ? 'forget' : 'leave'));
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

  // ---------- 小鱼 ----------
  // 拿脑门拱地上的东西：拱一下滑出去几格慢慢停，跟上去再拱，两三下；偶尔往窝边、鱼缸边拱
  // 布盖子：一半时候一路拱回窝里，搭在窝里当小毯子
  function fishPlay(f, p) {
    const toNest = p.id === 'berry_lid' && force('toNest', () => chance(0.5));
    const toward = toNest ? 100 : chance(0.3) ? (chance(0.5) ? 92 : 30) : cx(p) + (chance(0.5) ? 20 : -20);
    const dir = Math.sign(toward - cx(p)) || 1;
    const n = 2 + Math.floor(Math.random() * 2);
    const round = (k) => {
      if (p.on !== 'floor') return f.idle();
      if (toNest && cx(p) >= 84) {                                      // 拱到窝边：叼进窝里铺好，冒个爱心
        p.on = 'nest'; save();
        return f.intoNest(() => seq(f, [{ d: 0.3 }, { d: 0.9, img: 'fish_happy', kick: 1.4, on: () => Nest.fx.heart(NEST_SPOT.x, NEST_SPOT.y - 10) }],
          { nest: true }, (f) => f.outOfNest()));
      }
      if (k >= (toNest ? 8 : n)) return seq(f, [{ d: 0.8, img: 'fish_happy' }], { floor: true }, (f) => f.idle());
      f.goTo(Math.max(f.xMin, Math.min(f.xMax, cx(p) - dir * 9)), () => {
        f.face = dir;
        seq(f, [
          { d: 0.25 },
          { d: 0.12, kick: 1.6 },
          { d: 0.3, img: 'fish_push', dx: dir, kick: -1.8, on: () => { if (p.on === 'floor') push(p, dir * (toNest ? rnd(7, 10) : rnd(4, 8))); } },
          { d: 0.5, img: null, dx: 0 },
        ], { floor: true }, () => round(k + 1));
      });
    };
    round(0);
  }

  // 小鱼蹦上桌拱灯时，顺带把旁边的东西碰下去（chores.js 叫这个）
  api.bump = (x0, x1, dir) => {
    for (const p of items) {
      if (p.on !== 'desk' || cx(p) < x0 || cx(p) > x1 || !chance(0.6)) continue;
      Object.assign(p, { on: 'fall', vx: dir * rnd(30, 50), vy: -40 });
    }
  };

  // ---------- 小鱼自己吃鱼食 ----------
  // 罐子在鱼缸架上：跑两步蹦起来一头撞在柜门上，贴着压扁一下弹回地上，柜顶震下一点灰，罐子晃；
  // 第二下才掉，有时撞一回没掉就退后再撞；在地上：直接过去
  // 用脑门顶开盖子（盖子弹出去），低头往罐口里一下一下地啄，吃完冒爱心走开，罐子和盖子都不管
  function fishEat(f, tries = 0) {
    const jar = byId('fishfood'), s = SURF.stand;
    if (jar.on === 'stand') {
      const DX = -6, DY = -15;                                           // 从站的地方蹦到柜门上：往左 6 格、往上 15 格
      const arc = (from, to, lift) => (t, dt, f) => {
        const k = Math.min(1, t / 0.25);
        f.pose.dx = Math.round(from[0] + (to[0] - from[0]) * k);
        f.pose.dy = Math.round(from[1] + (to[1] - from[1]) * k - Math.sin(k * Math.PI) * lift);
      };
      // 罐子掉下来：三成正好砸在她头上，不然掉在她身边吓她一跳（落地以后的事在 bonked、startled）
      const tumble = () => {
        if (jar.on !== 'stand') return;
        const hit = force('bonk', () => chance(0.3));
        Object.assign(jar, { on: 'fall', vx: ((hit ? f.x : f.x - 10) - cx(jar)) / 0.6, vy: -30 });
        if (hit) jar.bonk = f; else jar.onLand = () => startled(f);
      };
      const bump = () => {
        for (const x of [s.x1 - 6, s.x1 - 1]) Nest.fx.add({ x, y: s.y - 1, vy: -rnd(3, 6), life: 0.35, color: '#C9A37A' });   // 柜顶震下的灰
        if (jar.on !== 'stand') return;
        jar.hop = 0.15;
        Nest.after(0.3, () => { jar.hop = 0.15; });                     // 晃两下
        if (tries >= 1 || chance(0.5)) Nest.after(0.6, tumble);
      };
      return f.goTo(s.x1 + 14, () => {
        f.face = -1;
        seq(f, [
          { d: 0.25 },
          { d: 0.12, kick: 1.8 },
          { d: 0.25, tick: arc([0, 0], [DX, DY], 4) },                    // 蹦上去
          { d: 0.15, img: 'fish_push', kick: 2.6, on: bump },             // 一头撞在柜门上，贴着压扁
          { d: 0.25, img: null, tick: arc([DX, DY], [0, 0], 3) },          // 弹回地上
          { d: 0.15, dx: 0, dy: 0, kick: 2 },
          { d: 0.9 },
        ], { floor: true }, (f) => {
          if (jar.on === 'floor') return fishEat(f);
          if (jar.on === 'stand' && tries < 2) return fishEat(f, tries + 1);   // 没掉，再撞一回
          if (jar.on !== 'fall') f.idle();                              // 正在掉：等它落下来（bonked、startled 接着演）
        });
      });
    }
    if (jar.on !== 'floor') return f.idle();
    const side = cx(jar) + 9 <= f.xMax ? 1 : -1;                      // 站在罐子哪边
    f.goTo(cx(jar) + side * 9, () => {
      f.face = -side;
      const lid = lidOf(jar);
      const peck = { d: 0.28, dy: 1, kick: 1.2, on: () => {
        if (!jar.open || jar.on !== 'floor') return;
        Nest.fx.add({ x: cx(jar) + rnd(-1, 1), y: jar.y - jar.h - 1, vy: -rnd(3, 5), vx: rnd(-5, 5), g: 40, life: 0.4, color: FLAKE[0] });
      } };
      const up = { d: 0.3, dy: 0 };
      seq(f, [
        { d: 0.3 },
        ...(jar.open ? [] : [
          { d: 0.12, kick: 1.8 },
          { d: 0.3, img: 'fish_push', dx: -side, kick: -2, on: () => {      // 脑门一顶，盖子弹出去
            if (jar.open || lid.on !== 'jar' || jar.on !== 'floor') return;
            setOpen(jar, true);
            Object.assign(lid, { on: 'fall', x: jar.x, y: jar.y - jar.h, vx: -side * rnd(30, 45), vy: -60 });
            save();
          } },
          { d: 0.4, img: null, dx: 0 },
        ]),
        peck, up, peck, up, peck, up, peck,
        { d: 0.9, img: 'fish_happy', dy: 0, kick: -1.4, on: (f) => Nest.fx.heart(f.x - 2, f.y - 14) },
      ], { floor: true }, (f) => f.idle());
    });
  }

  // 罐子掉在身边：吓一跳往后蹦一下冒 !，然后没事人一样去开罐子
  function startled(f) {
    if (f.state === 'held') return;
    seq(f, [
      { d: 0.12, img: 'fish_stunned', dy: -2, dx: 2, kick: -2.4, on: () => Nest.fx.exclaim(f.x - 2, f.y - 16) },
      { d: 0.3, dy: 0, kick: 2 },
      { d: 0.6, img: null, dx: 0 },
    ], { floor: true }, (f) => fishEat(f));
  }
  // 被砸到：整个身子砸扁，头上转小星星，愣一拍；然后哭：< 或 > 眼淌着泪（fish_cry、fish_cry_back 随机），眼角还一颗颗冒眼泪，一抽一抽的；
  // 乌鸦醒着多半跑过来蹭蹭她，冒爱心，她就不哭了；没人哄就自己哭够了，吸吸鼻子去吃
  function bonked(f) {
    if (f.state === 'held') return;
    f.crying = true;
    const stars = () => {
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1;
        Nest.fx.add({ x: f.x + Math.cos(a) * 5, y: f.y - 14 + Math.sin(a) * 2, vx: -Math.sin(a) * 8, vy: Math.cos(a) * 3 - 2, life: 0.9, color: '#FFE27A' });
      }
    };
    const sob = (t, dt, f) => {
      const beat = t % 0.45 < 0.12;
      f.sq = beat ? 0.12 : 0.02; f.sqv = 0;
      if (Math.random() < 3 * dt) {
        const side = Math.random() < 0.5 ? -1 : 1;
        Nest.fx.add({ x: f.x - 3 + side * 3, y: f.y - 8, vx: side * rnd(6, 12), vy: -rnd(6, 10), g: 60, life: 0.6, color: '#A8DDF0' });
      }
    };
    seq(f, [
      { d: 0.12, img: f.shutName, kick: 3.2, on: stars },              // 咚
      { d: 0.7, img: 'fish_stunned', on: stars },                      // 愣
      { d: 3.5, img: chance(0.5) ? 'fish_cry' : 'fish_cry_back', tick: sob },   // 哭：< 或 > 眼淌着泪，随机
      { d: 0.3, img: null, tick: (t, dt, f) => { f.sq = 0; }, kick: -1.6 },   // 吸吸鼻子
    ], { floor: true }, (f) => { f.crying = false; fishEat(f); });
    const c = Nest.crow;
    if (c.isFree() && !Nest.life.sleepy(c) && force('comfort', () => chance(0.7))) Nest.after(0.8, () => comfort(c, f));
  }
  // 乌鸦哄她：跑过来歪头看一眼，挨过去蹭蹭，冒爱心；她停下不哭，眯眼；盖子还盖着就顺手用嘴顶开
  function comfort(c, f) {
    if (!f.crying || !c.isFree()) return;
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
            seq(f, [{ d: 1.6, img: 'fish_happy', kick: 1.2 }], { floor: true }, (f) => { f.crying = false; fishEat(f); });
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
      if (lid.on === 'nest' && force('searchNest', () => chance(0.5))) return (atDesk(c) ? offDesk(c, (c) => nestFetch(c, lid)) : nestFetch(c, lid));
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

  // ---------- 发呆时管不管这些东西（life.js 叫这个）；安排了就返回 true ----------
  function newDay() {
    const d = new Date(Date.now() - 12 * 3600 * 1000).toDateString();
    if (d === tasteDay) return;
    if (tasteDay && chance(0.25)) taste = SHELF_IDS.slice().sort(() => Math.random() - 0.5);   // 隔几天换个喜好
    tasteDay = d;
    save();
  }
  let lookAt = 0;
  api.decide = (c) => {
    newDay();
    // 不在家的：地上、桌上的，跑到鱼缸架上的罐子和绿植，跑到木架上的鱼食罐（盖子另算）
    const loose = items.filter((p) => !p.slide && !isLid(p) && (p.on === 'floor' || p.on === 'desk' ||
      (p.on === 'stand' && p.id !== 'fishfood') || (p.on === 'shelf' && p.id === 'fishfood')));
    const lids = items.filter((p) => isLid(p) && free(p) && !p.slide);
    if (c === Nest.fish) {
      const food = byId('fishfood');
      if ((food.on === 'stand' || food.on === 'floor') && chance(0.06)) { fishEat(c); return true; }   // 饿了，自己去吃
      const toy = [...loose, ...lids].filter((p) => p.on === 'floor');
      if (toy.length && chance(0.25)) { fishPlay(c, toy[Math.floor(Math.random() * toy.length)]); return true; }
      return false;
    }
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
      if (lastCrowLayout && layoutKey() !== lastCrowLayout && api.userMoved) {
        api.userMoved = 0;
        if (++insisted >= 2) {
          const mine = shelfSet().map((p) => p.id);
          taste = mine.concat(SHELF_IDS.filter((id) => !mine.includes(id)));
          insisted = 0; lastCrowLayout = layoutKey(); save();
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

  api.items = items;
  api.demo = {                                                         // 出预览视频用
    setTaste(t) { taste = t; lastCrowLayout = null; insisted = 0; },
    move(id, where, x) { const p = byId(id); Object.assign(p, { on: where, x, y: SURF[where].y, slide: 0 }); },
    inspect: () => inspect(Nest.crow),
    fetch: (id) => fetchHome(Nest.crow, byId(id), backDown),
    snack: () => snack(Nest.crow),
    open(id, where) { const j = byId(id), l = lidOf(j); setOpen(j, true); Object.assign(l, { on: where || 'desk', x: where === 'floor' ? 60 : 72, y: SURF[where || 'desk'].y }); },
    close: (id) => closeJar(Nest.crow, byId(id), backDown),
    nestFetch: () => nestFetch(Nest.crow, items.find((p) => p.on === 'nest')),
    search: (id) => searchLid(Nest.crow, byId(id)),
    fishEat: () => fishEat(Nest.fish),
    feed: () => crowFeed(Nest.crow),
    sprinkle: (n) => sprinkle(B().x, B().y - B().r - 6, n || 3),
    toNest(id) { byId(id).on = 'nest'; },
    play: (id) => fishPlay(Nest.fish, byId(id)),
  };
  Nest.props = api;
})();
