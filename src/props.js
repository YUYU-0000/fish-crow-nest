// 能拿起来挪的小物件（这个文件管东西本身）：墙上木架的浆果罐、小绿植、花生罐，鱼缸架上的鱼食罐，还有三个罐子的盖
// 样子在 props_art.js（art/props.py 导出），明暗按所在那几格的光算（light.js）
// 这里管：摆在哪、往下掉、被拱着滑、叼着拿着时慢半拍地晃、画、鼠标拖、存到电脑上、往鱼缸里撒鱼食
// 乌鸦怎么收拾、吃、开盖找盖子在 props_crow.js；小鱼怎么玩、撞柜子吃鱼食、被砸哭在 props_fish.js
// 给别的文件用的：Nest.props 上的 update、draw、handle（鼠标）、dropFrom、bump、decide、items、demo；
//   Nest.propsKit 是给 props_crow.js、props_fish.js 互相拿东西的（文件末尾列着）
// 鱼鱼：按住拖起来，拿在手上会跟着甩；松手往下掉，落在哪就停在哪（木架、桌上、鱼缸架、地上），不会自己排整齐；
//       落到地上弹两下；永远摔不坏，绿植掉了撒一点土；盖子丢到开着的罐口上就盖上；
//       拿着鱼食罐在鱼缸上方左右晃能撒鱼食，盖着的晃两下盖子先弹开
// 摆在哪、罐子开没开、乌鸦喜欢怎么摆，存在这台电脑上，下次打开还是那样
(() => {
  const { rnd, chance } = Nest;
  const ART = Nest.PROP_ART;
  const kit = {};                                                       // 给 props_crow.js、props_fish.js 用的东西，最后填好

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
  // 乌鸦心里的事（props_crow.js 用）：taste 他觉得好看的摆法（架上从左到右），tasteDay 哪天定的，
  // insisted 你坚持改了几回，lastCrowLayout 他上回摆好的样子
  const mind = { taste: SHELF_IDS.slice().sort(() => Math.random() - 0.5), tasteDay: null, insisted: 0, lastCrowLayout: null };
  function save() {
    if (!store) return;
    try {
      store.setItem(SAVE_KEY, JSON.stringify({
        items: items.map((p) => ({ id: p.id, on: free(p) || p.on === 'jar' || p.on === 'nest' ? p.on : 'floor', x: Math.round(p.x), open: p.open })),
        ...mind,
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
    if (Array.isArray(s.taste) && s.taste.length === SHELF_IDS.length) mind.taste = s.taste;
    mind.tasteDay = s.tasteDay || null; mind.insisted = s.insisted || 0; mind.lastCrowLayout = s.lastCrowLayout || null;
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
    p.bonk = null;                                                     // 落定了还没砸到她，就不砸了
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
    if (p.bonk && p.bonk.hit.alive()) {                                // 砸到她头上：咚一下弹开（bonk 是 props_fish.js 放的）
      const f = p.bonk.who;
      if (Math.abs(cx(p) - f.x) <= 6 && p.y >= f.y - 10) {
        const hit = p.bonk.hit;
        p.bonk = null;
        p.y = f.y - 11; p.vy = -55; p.vx = 30;
        return hit();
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
      for (let k = 0; k < 4; k++) Nest.after(0.6 + k * 0.6, () => { if (f.state === 'swim') Nest.fx.bubble(f.x + f.face * 6, f.y - 6); }, f);
      Nest.after(2.8, () => { if (f.state === 'swim') Nest.fx.heart(f.x - 1, f.y - 14); }, f);
    } else if (f.isFree() && !Nest.life.sleepy(f)) {
      f.goTo(44, () => f.jumpTo(B().x, B().y + 6, 0.5, 14, () => f.dunk(rnd(5, 8))));
    }
  }
  // 你拿着鱼食罐在鱼缸上方左右晃：每晃一下撒两三片；盖着的晃两下盖子先弹开
  // 手抖不算：刚拎起来那半秒不算；甩一下要来回够 SWING 格、够快才算一下
  const SHAKE_WAIT = 0.5, SWING = 6, SWING_SPEED = 60;
  function shake(p) {
    if (Nest.clock - p.heldAt < SHAKE_WAIT || !overBowl(cx(p), p.y - p.h)) { p.swingFrom = cx(p); p.shakeDir = 0; return; }
    const dir = Math.sign(p.avx);
    if (Math.abs(p.avx) < SWING_SPEED || dir === p.shakeDir) return;   // 太慢，或者还在往同一边甩
    const far = Math.abs(cx(p) - p.swingFrom) >= SWING;
    p.shakeDir = dir; p.swingFrom = cx(p);                             // 掉头了：从这儿算下一下
    if (!far) return;                                                  // 甩的幅度太小，算手抖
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
      } else if (p.slide) {
        if (SURF[p.on]) slide(p, dt);
        else p.slide = 0;                                              // 滑着滑着离开了台面（被拱进窝里、盖到罐上），就不滑了
      }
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

  // ---------- 鼠标（hand.js 用 hit、center、pickUp、throwAt、poke） ----------
  // 能点中的范围至少 HIT_W x HIT_H 格（以东西中心往外扩），小罐子、小绿植、盖子也好抓
  const HIT_W = 7, HIT_H = 9;
  const hitBox = (p) => {
    const px = Math.max(1, (HIT_W - p.w) / 2), py = Math.max(1, (HIT_H - p.h) / 2);
    return { x0: p.x - px, x1: p.x + p.w + px, y0: p.y - p.h - py, y1: p.y + py };
  };
  let grabbed = null;
  api.handle = {
    hit(x, y) {
      grabbed = items.slice().reverse().find((p) => {
        if (p.on === 'nest') return Math.abs(x - NEST_SPOT.x - 2) <= 3 && Math.abs(y - NEST_SPOT.y) <= 3;   // 窝里那块布能掏出来
        const b = hitBox(p);
        return free(p) && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
      }) || null;
      return !!grabbed;
    },
    center: () => (grabbed.on === 'nest' ? { x: NEST_SPOT.x + 2, y: NEST_SPOT.y } : { x: cx(grabbed), y: grabbed.y - grabbed.h / 2 }),
    pickUp() {
      Object.assign(grabbed, { on: 'held', hop: 0, slide: 0, heldAt: Nest.clock });
      still(grabbed);
      for (const c of Nest.creatures) if (c.busy === 'props') c.interrupt();   // 正在弄这些东西的那只：这件事算了
    },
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

  // 小鱼蹦上桌拱灯时，顺带把旁边的东西碰下去（chores.js 叫这个）
  api.bump = (x0, x1, dir) => {
    for (const p of items) {
      if (p.on !== 'desk' || cx(p) < x0 || cx(p) > x1 || !chance(0.6)) continue;
      Object.assign(p, { on: 'fall', vx: dir * rnd(30, 50), vy: -40 });
    }
  };


  // ---------- 给另外两个文件用 ----------
  Object.assign(kit, {
    SURF, SHELF_IDS, LID, FLAKE, NEST_SPOT, DESK_Y, items, mind,
    byId, cx, free, isLid, lidOf, jarOf, setOpen, on, overlaps, fitX, push, release, drop, still, sprinkle, save,
  });
  Nest.propsKit = kit;
  // 发呆时管不管这些东西（life.js 叫这个），安排了就返回 true；两只各自的在 props_crow.js、props_fish.js
  // 安排上了就记一笔它在忙这些东西：你这时候拿走任何一样，它就不弄了（creature.js 的 interrupt）
  api.decide = (c) => {
    c.busy = 'props';
    if (c === Nest.fish ? api.fishDecide(c) : api.crowDecide(c)) return true;
    c.busy = null;
    return false;
  };
  api.items = items;
  api.demo = {                                                         // 出预览视频用（另外两个文件还会往里加）
    move(id, where, x) { const p = byId(id); Object.assign(p, { on: where, x, y: SURF[where].y, slide: 0 }); },
    open(id, where) { const j = byId(id), l = lidOf(j); setOpen(j, true); Object.assign(l, { on: where || 'desk', x: where === 'floor' ? 60 : 72, y: SURF[where || 'desk'].y }); },
    toNest(id) { byId(id).on = 'nest'; },
    sprinkle: (n) => sprinkle(B().x, B().y - B().r - 6, n || 3),
  };
  Nest.props = api;
})();
