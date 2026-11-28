// 亮片：乌鸦的宝贝，小鱼也会来掺和
// 乌鸦：捡起来叼回窝里藏，隔一阵翻出来举着看；叼到一半被拎走掉了，会回去捡
// 小鱼：地上有亮片就拱着玩（他会来叼走，她愣一下）；趁他不在把藏的翻出来，他回来找不到，她再拱还给他
// 送给她：他偶尔叼着送到她面前，她叼进鱼缸沉在缸底；之后他只能站在缸沿干看着，她出缸时偶尔带出来扔地上
// 鱼鱼也能碰：点一下弹一下闪一闪；按住拖着走，松手掉下去——落地弹两下，进鱼缸沉底，落到窝上算藏好
// 写法同 acts.js：姿势卡拍子一下换到位，压扁弹簧轻轻给一脚
// 给别的文件用的：Nest.shine（亮片本身）；Nest.shineActs 的 update、draw、handle（鼠标）、dropFrom、hide、nudge、sneak、gift、
//   outOfBowl、landed、crowPlay、decide
(() => {
  const { rnd, chance, other } = Nest;
  const seq = Nest.acts.seq;
  const B = () => Nest.BOWL;
  const FLOOR_Y = 76;
  const BOWL_SPOT = { x: 22, y: 47 };          // 沉在缸底的位置

  // state：floor 地上，carried 乌鸦叼着，fishcarry 小鱼叼着，hidden 藏在窝里，bowl 沉在缸底，
  //        held 被鼠标拎着，falling 松手往下掉，sinking 在水里往缸底沉
  Nest.shine = null;
  const S = () => Nest.shine;
  const spawn = () => { Nest.shine = { x: Math.round(rnd(30, 80)), y: FLOOR_Y, state: 'floor' }; };
  const onFloorAt = (x) => Object.assign(S(), { state: 'floor', x: Math.max(14, Math.min(106, Math.round(x))), y: FLOOR_Y });

  // 嘴在哪：乌鸦嘴尖、小鱼嘴巴；跟着蹦跳的高度走
  const beakAt = (c) => {
    const lift = c.state === 'hop' ? c.y - c.box().y1 : 0;
    const p = c.state === 'act' ? c.pose : { dx: 0, dy: 0 };
    if (c === Nest.crow) return { x: c.x + p.dx + c.face * 9 - (c.face < 0 ? 1 : 0), y: c.y + p.dy - lift - 11 };
    return { x: c.x + p.dx + c.face * 8 - (c.face < 0 ? 1 : 0), y: c.y + p.dy - lift - 6 };
  };
  const toMouth = (c) => Object.assign(S(), beakAt(c));
  const busy = () => S() && ['held', 'falling', 'sinking'].includes(S().state);   // 在鼠标手上或正往下掉
  const carry = (t, dt, c) => toMouth(c);
  const sit = (sec) => (c) => c.sitDown(sec);

  const api = {};

  // 每帧：谁叼着就跟着谁的嘴；鼠标拎着就跟着鼠标；掉下来、沉下去按时间算
  api.update = (dt) => {
    const s = S();
    if (!s) return;
    if (s.state === 'carried') toMouth(Nest.crow);
    if (s.state === 'fishcarry') toMouth(Nest.fish);
    if (s.state === 'held') { s.x = Nest.hand.x - 1; s.y = Nest.hand.y - 1; }
    if (s.hop) { s.hop -= dt; if (s.hop <= 0) { s.hop = 0; s.y = FLOOR_Y; } }   // 点一下弹起来又落回去
    if (s.state === 'falling') fall(s, dt);
    if (s.state === 'sinking') {
      s.t += dt;
      const k = Math.min(1, s.t / 1.2);
      s.x = s.fx + (BOWL_SPOT.x - s.fx) * k; s.y = s.fy + (BOWL_SPOT.y - s.fy) * k;
      if (k >= 1) s.state = 'bowl';
    }
  };
  function fall(s, dt) {
    const y0 = s.y;
    s.vy += 260 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.x < 8 || s.x > 110) { s.x = Math.max(8, Math.min(110, s.x)); s.vx = -s.vx * 0.5; }
    if (s.y < 2) { s.y = 2; s.vy = Math.abs(s.vy) * 0.4; }
    if (s.vy > 0 && Nest.inBowl(s.x, s.y)) {                                  // 掉进鱼缸：扑通，慢慢沉底
      Nest.fx.splash(s.x, B().y - B().r + 3, 5);
      Object.assign(s, { state: 'sinking', t: 0, fx: s.x, fy: B().y - 4 });
      return;
    }
    if (s.vy > 0 && Nest.inNestCatch(s.x, y0, s.y)) {                         // 落到窝上：算藏好了
      s.state = 'hidden';
      sparkle(98, 52);
      return;
    }
    if (s.y >= FLOOR_Y) {                                                     // 落地弹两下
      s.y = FLOOR_Y;
      if (s.vy > 40) { s.vy = -s.vy * 0.4; s.vx *= 0.6; }
      else Object.assign(s, { state: 'floor', vx: 0, vy: 0 });
    }
  }
  const sparkle = (x, y) => {
    for (const [dx, dy] of [[-2, -2], [3, -2], [-2, 3], [3, 3], [0, -3]]) Nest.fx.add({ x: x + dx, y: y + dy, vy: -3, life: 0.35, color: '#FFF6C8' });
  };

  // ---------- 鼠标：跟拎鱼和乌鸦同一套（hand.js 用 hit、center、pickUp、throwAt、poke） ----------
  const spot = (s) => (s.state === 'hidden' ? { x: 98, y: 54 } : { x: s.x + 1, y: s.y + 1 });
  api.handle = {
    hit(x, y) {
      const s = S();
      if (!s || !['floor', 'hidden', 'bowl'].includes(s.state)) return false;   // 嘴里叼着的不能抢
      const p = spot(s);
      return Math.abs(x - p.x) <= 3 && Math.abs(y - p.y) <= 3;
    },
    center: () => spot(S()),
    pickUp() {
      const s = S();
      if (s.state === 'hidden') Object.assign(s, { x: 97, y: 53 });             // 从窝里掏出来
      Object.assign(s, { state: 'held', hop: 0 });
    },
    throwAt(x, yTop, vx, vy) { Object.assign(S(), { state: 'falling', x: x - 1, y: yTop, vx, vy }); },
    poke() {
      const s = S(), p = spot(s);
      sparkle(p.x, p.y);
      if (s.state === 'floor') { s.y = FLOOR_Y - 3; s.hop = 0.18; }            // 地上那个弹一下
    },
  };
  // 被拎起来：嘴里的掉地上
  api.dropFrom = (c) => {
    const s = S();
    if (s && ((s.state === 'carried' && c === Nest.crow) || (s.state === 'fishcarry' && c === Nest.fish))) onFloorAt(s.x);
  };

  // 画：缸底那个在两只后面画（隔着水），其余在前面
  api.draw = (ctx, layer) => {
    const s = S();
    if (!s) return;
    const blink = Math.floor(Nest.clock * 4) % 2;
    if (s.state === 'bowl' || s.state === 'sinking') {                  // 在水里：隔着水颜色淡一点
      if (layer !== 'back') return;
      const x = Math.round(s.x), y = Math.round(s.y);
      ctx.fillStyle = '#D7D591'; ctx.fillRect(x, y, 2, 2);
      if (Math.floor(Nest.clock * 1.5) % 3 === 0) { ctx.fillStyle = '#E6F3E8'; ctx.fillRect(x + 2, y - 1, 1, 1); }
      return;
    }
    if (layer !== 'front') return;
    if (s.state === 'hidden') {                         // 藏在窝里：窝边偶尔闪一下
      if (Math.floor(Nest.clock * 2) % 7 === 0) { ctx.fillStyle = '#FFE27A'; ctx.fillRect(98, 54, 1, 1); }
      return;
    }
    const x = Math.round(s.x), y = Math.round(s.y);
    ctx.fillStyle = '#FFE27A'; ctx.fillRect(x, y, 2, 2);
    if (blink) {
      ctx.fillStyle = '#FFF6C8';
      for (const [dx, dy] of [[-1, -1], [2, -1], [-1, 2], [2, 2]]) ctx.fillRect(x + dx, y + dy, 1, 1);
    }
  };

  // ---------- 乌鸦：捡、藏、翻出来看 ----------
  // 走到亮片旁边，低头叼起来一挺身；then 是叼起来以后做什么
  function pickUp(c, then) {
    if (busy()) return c.idle();                                       // 在鼠标手上，不抢
    if (!S() || S().state !== 'floor') spawn();
    const sx = Math.round(S().x);
    let side = sx > c.x ? -1 : 1;                                       // 站在亮片哪一边
    if (sx + 9 * side < c.xMin || sx + 9 * side > c.xMax) side = -side;   // 那边贴墙了就换一边
    c.goTo(sx + 9 * side, () => {
      if (!S() || S().state !== 'floor') return c.idle();              // 走过去的工夫被她叼走了
      c.face = -side;
      seq(c, [
        { d: 0.12, kick: 1.8 },
        { d: 0.2, img: 'crow_lean_open', dy: 1, kick: -1.4 },
        { d: 0.15, img: 'crow_lean', kick: 1.4, on: () => { S().state = 'carried'; }, tick: carry },
        { d: 0.3, img: 'crow_peck', dy: 0, kick: -2.8, tick: carry },   // 叼起来一挺身
        { d: 0.3, tick: carry },
      ], { floor: true }, then);
    });
  }
  // 叼回窝里塞好
  function tuck(c) {
    const n = c.nest;
    const inside = () => {
      c.face = n.face;
      seq(c, [
        { d: 0.12, img: 'crow_peck', kick: 1.8, tick: carry },
        { d: 0.25, img: 'crow_lean', dy: 1, kick: -1.4, tick: carry },
        { d: 0.15, img: 'crow_lean_open', kick: 1.8, on: () => { S().state = 'hidden'; } },   // 塞进去
        { d: 0.35, img: 'crow', dy: 0, kick: -2.4 },
        { d: 0.6, img: 'crow_happy' },
      ], { nest: true }, sit(2));
    };
    if (c.inNest()) return inside();
    c.goTo(n.approach, () => c.jumpTo(n.x, n.y, 0.5, n.h, inside, true));
  }
  api.hide = (c) => pickUp(c, tuck);
  // 在窝里把藏的翻出来，举起来眼睛发亮，左看看右看看，再塞回去
  function peek(c) {
    const f = c.face = c.nest.face;
    const look = (t, dt, c) => { c.face = Math.floor(t / 0.35) % 2 ? -f : f; toMouth(c); };
    seq(c, [
      { d: 0.12, kick: 1.8 },
      { d: 0.25, img: 'crow_lean_open', dy: 1, kick: -1.4 },
      { d: 0.15, img: 'crow_lean', kick: 1.4, on: () => { S().state = 'carried'; }, tick: carry },
      { d: 0.5, img: 'crow_peck_sparkle', dy: -1, kick: -3.5, tick: carry },
      { d: 1.4, tick: look },
      { d: 0.12, face: f, kick: 1.8, tick: carry },
      { d: 0.25, img: 'crow_lean', dy: 1, kick: -1.4, tick: carry },
      { d: 0.15, img: 'crow_lean_open', kick: 1.8, on: () => { S().state = 'hidden'; } },
      { d: 0.35, img: 'crow_happy', dy: 0, kick: -2.4 },
    ], { nest: true }, sit(1.5));
  }

  // ---------- 小鱼：拱着玩 ----------
  // 她拱着亮片往前走几下；他要是闲着，会过来从她面前叼走，她愣一下
  api.nudge = (f) => {
    const s = S();
    const dir = s.x < 60 ? 1 : -1;                                     // 往屋子中间拱
    f.goTo(s.x - dir * 9, () => {
      if (!S() || S().state !== 'floor') return f.idle();
      f.face = dir;
      const shove = [];
      const n = 4 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        shove.push(
          { d: 0.14, img: 'fish_push', kick: 1.4 },
          { d: 0.16, dx: dir, kick: -1.4, on: () => { S().x += dir * 3; S().y = FLOOR_Y - 1; } },
          { d: 0.22, dx: 0, on: () => { S().y = FLOOR_Y; f.x += dir * 3; } },
        );
      }
      seq(f, [...shove, { d: 0.8, img: 'fish_happy', kick: 1.8 }], { floor: true }, (f) => {
        S().x = Math.max(14, Math.min(106, S().x));
        const c = Nest.crow;
        if (!c.isFree() || !chance(0.6)) return f.idle();
        // 他过来叼走：她在原地看着，叼起来那一下愣住
        api.hide(c);
        let seen = false;
        f.play({
          dur: 12, pose: { floor: true },
          step(t, dt, f) {
            if (!seen && S() && S().state === 'carried') {
              seen = true;
              f.pose.img = 'fish_stunned';
              f.sq = 0.2; f.sqv = 0;
              Nest.fx.exclaim(f.x - 1, f.y - 18);
              f.act.dur = t + 1.4;
            }
            if (!seen && !c.isFree() && c.state !== 'act') f.act.dur = 0;   // 他被拎走了，不等了
          },
          done: (f) => f.idle(),
        });
      });
    });
  };

  // ---------- 小鱼：偷偷翻出来 ----------
  // 她在窝里，趁他不在把藏的亮片翻出来叼着看；他回来找不到，纳闷，左看右看；她拱还给他，他塞回去
  api.sneak = (f) => {
    f.face = f.nest.face;
    seq(f, [
      { d: 0.4, img: 'fish_sly' },
      { d: 0.12, kick: 1.8 },
      { d: 0.25, dx: 1, dy: 1, kick: -1.4, on: () => { S().state = 'fishcarry'; }, tick: carry },
      { d: 0.35, dx: 0, dy: -1, kick: -2.8, tick: carry },
      { d: 1.2, img: 'fish_delight', dy: 0, tick: carry },
    ], { nest: true }, (f) => {
      const c = Nest.crow;
      if (!c.isFree()) return putBack(f);
      f.sitDown(20);                                                    // 叼着等他
      c.intoNest(() => search(c, f));
    });
  };
  function putBack(f) {
    seq(f, [
      { d: 0.12, img: 'fish_sly', kick: 1.8, tick: carry },
      { d: 0.25, dx: 1, dy: 1, kick: -1.4, on: () => { S().state = 'hidden'; } },
      { d: 0.4, img: 'fish_happy', dx: 0, dy: 0, kick: -2.4 },
    ], { nest: true }, sit(2));
  }
  function search(c, f) {
    if (!S() || S().state !== 'fishcarry' || f.state !== 'sit') return sit(2)(c);
    c.face = c.nest.face;
    seq(c, [
      { d: 0.12, kick: 1.8 },
      { d: 0.35, img: 'crow_lean', dy: 1, kick: -1.4 },                // 低头往藏的地方看
      { d: 0.3, img: 'crow_puzzled', dy: 0, kick: -2.1, on: (c) => Nest.fx.question(c.x + 2, c.y - 21) },
      { d: 1.4, tick: (t, dt, c) => { c.face = Math.floor(t / 0.35) % 2 ? 1 : -1; } },   // 左看右看
      { d: 0.2, face: -1, img: 'crow' },
      { d: 0.8 },                                                       // 等她拱过来
    ], { nest: true }, (c) => {
      if (!S() || S().state !== 'carried') return sit(2)(c);
      Nest.fx.heart(c.x - 6, c.y - 20);
      tuck(c);
    });
    // 她看他找了一会儿，憋不住，拱还给他
    seq(f, [
      { d: 1.6, img: 'fish_sly' },
      { d: 0.4, img: 'fish_happy' },
      { d: 0.12, img: 'fish_push', kick: 1.8 },
      { d: 0.15, dx: 2, kick: -1.4, on: () => { S().state = 'floor'; Object.assign(S(), { x: 101, y: 52 }); } },   // 推到两只中间
      { d: 0.15, on: () => { S().x = 99; } },
      { d: 0.15, dx: 0, on: () => { S().state = 'carried'; } },          // 他接住
      { d: 0.9, img: 'fish_happy', kick: 1.8 },
    ], { nest: true }, sit(2));
  }

  // ---------- 送给她 ----------
  // 他叼着亮片走到她面前，探身放下；她眼睛亮了，原地转一圈吐泡泡，叼起来蹦进鱼缸，亮片沉到缸底
  api.gift = (c) => {
    const f = Nest.fish;
    const bring = () => {
      if (!f.isFree() && f.state !== 'idle') return tuck(c);
      f.idle(30);                                                       // 让她等一下
      const side = c.x < f.x ? 1 : -1;
      const stand = Math.max(c.xMin, Math.min(c.xMax, f.x - side * 16));
      c.goTo(stand, () => {
        if (f.state !== 'idle') return tuck(c);
        c.face = side; f.face = -side;
        seq(c, [
          { d: 0.3, tick: carry },
          { d: 0.12, kick: 1.8, tick: carry },
          { d: 0.35, img: 'crow_bow', dy: 1, kick: -1.4, on: () => onFloorAt(c.x + side * 8) },   // 放下
          { d: 2.2, img: 'crow_soft', dy: 0, kick: -2.4 },
        ], { floor: true }, (c) => c.idle());
        const f0 = -side;
        seq(f, [
          { d: 0.6 },
          { d: 0.12, img: 'fish_delight', kick: 1.8 },
          { d: 0.6, tick: (t, dt, f) => {                               // 原地蹦起来转一圈
            f.face = Math.floor(t * 10) % 2 ? f0 : -f0;
            f.pose.dy = -Math.round(Math.sin(t / 0.6 * Math.PI) * 6);
          } },
          { d: 0.7, face: f0, dy: 0, on: (f) => {
            f.sq = 0.2; f.sqv = 0;
            for (let k = 0; k < 3; k++) Nest.after(k * 0.2, () => Nest.fx.add({ x: f.x + f.face * 9, y: f.y - 6, vx: f.face * 2, vy: -12, life: 1, color: '#CFEFFF' }), f);
          } },
          { d: 0.12, img: 'fish_push', kick: 1.8 },
          { d: 0.2, dx: f0, dy: 1, kick: -1.4, on: () => { S().state = 'fishcarry'; }, tick: carry },
          { d: 0.3, img: 'fish_delight', dx: 0, dy: 0, tick: carry },
        ], { floor: true }, (f) => {
          // 叼着蹦去鱼缸，跳进去，亮片沉到缸底
          f.goTo(44, () => f.jumpTo(B().x, B().y + 6, 0.5, 14, () => {
            Object.assign(S(), { state: 'bowl', x: BOWL_SPOT.x, y: BOWL_SPOT.y });
            f.dunk(rnd(5, 10));
          }));
        });
      });
    };
    const s = S();
    if (s && s.state === 'hidden') {                                   // 先去窝里翻出来
      return c.intoNest(() => {
        c.face = c.nest.face;
        seq(c, [
          { d: 0.12, kick: 1.8 },
          { d: 0.25, img: 'crow_lean_open', dy: 1, kick: -1.4 },
          { d: 0.3, img: 'crow_peck', dy: 0, kick: -2.4, on: () => { S().state = 'carried'; }, tick: carry },
        ], { nest: true }, (c) => c.jumpTo(c.nest.approach, c.floor, 0.45, 10, bring));
      });
    }
    pickUp(c, bring);
  };

  // 亮片在缸底：他站在缸沿上干看着，冒省略号，过一会儿跳下来
  function sulk(c) {
    c.onRim(() => {
      c.face = -1;
      seq(c, [
        { d: 0.3, img: 'crow_sulk', on: (c) => Nest.fx.dots(c.x - 4, c.y - 19) },
        { d: rnd(3, 5), tick: (t, dt, c) => { c.pose.dy = Math.floor(t / 1.2) % 3 === 1 && (t % 1.2) < 0.5 ? 1 : 0; } },
      ], {}, (c) => c.offRim());
    });
  }

  // 她出缸时，亮片在缸底的话，偶尔叼出来，落地以后扔在脚边
  api.outOfBowl = (f) => {
    if (f !== Nest.fish || !S() || S().state !== 'bowl' || !chance(0.25)) return false;
    S().state = 'fishcarry';
    return true;
  };
  api.landed = (f) => {
    if (f === Nest.fish && S() && S().state === 'fishcarry') onFloorAt(f.x + f.face * 10);
  };

  // 乌鸦去窝里玩时挑亮片的哪一出（acts.js 的 nestPlay 叫这个）
  api.crowPlay = (c) => {
    const s = S();
    if (busy()) return c.goSit(rnd(3, 5));
    if (s && s.state === 'bowl') return sulk(c);
    if (s && s.state === 'fishcarry') return c.goSit(rnd(3, 5));
    const f = Nest.fish;
    if (f.isFree() && chance(0.3)) return api.gift(c);
    if (s && s.state === 'hidden') return c.intoNest(() => peek(c));
    return api.hide(c);
  };

  // 发呆时要不要管地上的亮片（life.js 叫这个）：他多半回去捡，她可能先去拱着玩
  api.decide = (c) => {
    const s = S();
    if (!s || s.state !== 'floor') return false;
    if (c === Nest.crow && chance(0.8)) { api.hide(c); return true; }
    if (c === Nest.fish && chance(0.4)) { api.nudge(c); return true; }
    return false;
  };

  Nest.shineActs = api;
})();
