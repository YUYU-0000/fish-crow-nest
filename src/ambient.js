// 屋里自己会动的小东西，让房间活一点；都很轻，不抢两只的戏
// 阳光里飘的灰、鱼缸冒泡和水草摆、杯子冒热气、台灯光晕、
// 窗外的云和小鸟（白天）、星星闪和流星（晚上）、窗帘被风吹一下、相框爱心闪一下
// 位置都对着 art/room.py 里画的东西
(() => {
  const { rnd, chance } = Nest;
  const room = () => Nest.room;
  const isNight = () => ['night', 'deep', 'dawn'].includes(room().time);
  const isDay = () => ['morning', 'day', 'dusk'].includes(room().time);

  // ---------- 窗户：哪些格子是看得见的玻璃（不算窗框、窗帘、鱼缸、山） ----------
  function glass(x, y) {
    if (room().curt !== 'open') return false;
    if (x < 10 || x > 39 || y < 10 || y > 28) return false;
    if (x === 24 || x === 25 || y === 24 || y === 25) return false;          // 窗框十字
    const w = y < 22 ? 8 : Math.max(4, 8 - Math.floor((y - 22) / 6));        // 窗帘拉开时两边挡住的宽度
    if (x < 5 + w || x > 44 - w) return false;
    return (x - 25) ** 2 + (y - 39) ** 2 > 11 * 11;                           // 鱼缸挡住的下半截
  }
  const dot = (ctx, x, y, color) => { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const glassDot = (ctx, x, y, color) => { if (glass(Math.round(x), Math.round(y))) dot(ctx, x, y, color); };
  // 从房间图上拷一格过来（颜色跟着天色和灯光，不用自己算）
  const copy = (ctx, bg, sx, sy, dx, dy, w = 1, h = 1) => ctx.drawImage(bg, sx, sy, w, h, dx, dy, w, h);

  // ---------- 1 阳光里的灰：白天、窗帘开着，那道斜光里慢慢飘 ----------
  const motes = [];
  // 光柱：从窗台（44 行）斜斜落到地板上那块亮斑（62 行往下照 room.py 的 sunbeam）
  const beamX = (y) => (y < 62 ? [12 + (y - 44) * 0.1, 38 + (y - 44) * 0.1] : [14 + (y - 62) * 1.1, 40 + (y - 62) * 1.6]);
  const inBeam = (x, y) => { const [a, b] = beamX(y); return x >= a && x <= b; };
  function updateMotes(dt) {
    const on = room().time === 'day' && room().curt === 'open';
    while (on && motes.length < 9) {
      const y = rnd(46, 86), [a, b] = beamX(y);
      motes.push({ x: rnd(a, b), y, vx: rnd(-1, 1.5), vy: rnd(-1.2, 0.6), ph: rnd(0, 6) });
    }
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      m.x += m.vx * dt; m.y += m.vy * dt; m.ph += dt;
      if (!on || !inBeam(m.x, m.y) || m.y < 44 || m.y > 88) motes.splice(i, 1);
    }
  }
  function drawMotes(ctx) {
    for (const m of motes) {
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(m.ph * 2);                     // 一闪一闪
      dot(ctx, m.x, m.y, '#FFF3D0');
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 2 鱼缸：水草那儿冒一串小泡泡，水草轻轻摆 ----------
  const bubbles = [];
  let bubbleWait = rnd(1, 3);
  function updateBowl(dt) {
    bubbleWait -= dt;
    if (bubbleWait <= 0) {
      bubbleWait = rnd(2, 4);
      const n = 2 + Math.floor(Math.random() * 2);
      for (let k = 0; k < n; k++) bubbles.push({ x: 20, y: 43 + k * 2, wob: rnd(0, 6) });
    }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.y -= 6 * dt; b.wob += dt * 4;
      if (b.y < 34) bubbles.splice(i, 1);                                      // 到水面破掉
    }
  }
  function drawBowl(ctx, bg) {
    // 水草顶上两三格左右摆一格：把草挪过去，原位置补上旁边的水
    const sway = Math.round(Math.sin(Nest.clock * 1.3));
    if (sway) {
      for (const [x, y] of [[20, 43], [20, 44], [21, 45]]) {
        copy(ctx, bg, x - sway, y, x, y);                                      // 原位置换成水
        copy(ctx, bg, x, y, x + sway, y);                                      // 草挪过去
      }
    }
    for (const b of bubbles) dot(ctx, b.x + Math.round(Math.sin(b.wob) * 0.6), b.y, '#E6F3F6');
  }

  // ---------- 3 杯子冒热气：早上和傍晚多一点 ----------
  const steam = [];
  let steamWait = 1;
  function updateSteam(dt) {
    steamWait -= dt;
    const often = ['morning', 'dusk'].includes(room().time);
    if (steamWait <= 0) {
      steamWait = often ? rnd(0.8, 1.6) : rnd(2, 4);
      steam.push({ x: 52, y: 38, age: 0, ph: rnd(0, 6) });
    }
    for (let i = steam.length - 1; i >= 0; i--) {
      const s = steam[i];
      s.age += dt; s.y -= 4 * dt;
      if (s.age > 1.6) steam.splice(i, 1);
    }
  }
  function drawSteam(ctx) {
    for (const s of steam) {
      ctx.globalAlpha = 0.5 * (1 - s.age / 1.6);
      dot(ctx, s.x + Math.round(Math.sin(s.ph + s.age * 4) * 0.8), s.y, '#FFFFFF');
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 4 台灯光晕：开着时灯罩下一圈很淡的光，偶尔一闪 ----------
  let flicker = 0;
  function updateLamp(dt) {
    flicker = Math.max(0, flicker - dt);
    if (room().lamp === 'on' && chance(dt / 25)) flicker = 0.15;               // 平均二十几秒闪一下
  }
  function drawLamp(ctx) {
    if (room().lamp !== 'on') return;
    const base = (isNight() ? 0.07 : 0.035) * (flicker ? 1.8 : 1);
    ctx.fillStyle = '#FFE6A0';
    for (let r = 3; r >= 1; r--) {                                             // 三圈，一圈比一圈亮
      ctx.globalAlpha = base;
      for (let y = -r * 4; y <= r * 4; y++) {
        const half = Math.floor(Math.sqrt(Math.max(0, (r * 4) ** 2 - y * y)) * 1.3);
        ctx.fillRect(59 - half, 34 + y, half * 2, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 5 窗外 ----------
  // 每个时间段都有两朵蓬蓬的云一高一低、一快一慢飘过去，颜色跟着天配，分三层（顶上受光、本色、底下暗）；
  // 白天偶尔一只小鸟扇着翅膀飞过；晚上星星一闪一闪，很少有流星；云在星星、月亮、流星前面，小鸟在云前面
  // 房间图里白天、早上本来画着静止的云（room.py），先用同一行的天空颜色抹掉，再画会飘的
  const BAKED = {
    day: [[15, 15], [31, 19]].flatMap(([x, y]) => [
      ...[0, 1, 2, 3, 4, 5].flatMap((dx) => [[x + dx, y], [x + dx, y + 1]]), [x + 1, y - 1], [x + 2, y - 1], [x + 3, y - 1]]),
    morning: [[13, 16], [14, 16], [15, 16], [16, 16], [17, 16], [18, 16], [14, 15], [15, 15], [16, 15]],
  };
  const BIG = ['...###.....', '.######.##.', '###########', '.#########.'];
  const SMALL = ['..###...', '.######.', '########'];
  const clouds = [
    { shape: BIG, x: 12, y: 13, speed: 0.8 },
    { shape: SMALL, x: 30, y: 18, speed: 1.3 },
  ];
  // 每段的云：[顶上受光那行, 本色, 最底下一行]
  const CLOUD_TONES = {
    deep: ['#4A5488', '#262E58', '#1C2246'],
    dawn: ['#E8B8C8', '#8A7AA8', '#6E6290'],
    morning: ['#FFF4EC', '#FBE0D0', '#EEC6B8'],
    day: ['#FFFFFF', '#FFFFFF', '#E3EEF8'],
    dusk: ['#FFE0B0', '#F6C0A8', '#E0A090'],
    night: ['#5A649A', '#2E3868', '#232C58'],
  };
  let bird = null, birdWait = rnd(15, 40);
  let shoot = null, shootWait = rnd(60, 180);
  const STARS = {                                                              // room.py 里画好的星星
    night: [[14, 13], [33, 15], [19, 18], [29, 12], [12, 20], [36, 21], [22, 12], [31, 19]],
    deep: [[14, 13], [33, 15], [19, 18], [29, 12], [12, 20], [36, 21], [22, 12], [31, 19], [11, 15], [27, 17], [37, 12], [17, 22], [34, 25]],
    dawn: [[14, 12], [29, 11]],
  };
  function updateWindow(dt) {
    for (const c of clouds) {
      c.x += c.speed * dt;
      if (c.x > 42) c.x = 10 - c.shape[0].length;                 // 从左边窗框外面慢慢飘进来
    }
    if (isDay()) {
      birdWait -= dt;
      if (!bird && birdWait <= 0) { bird = { x: 8, y: rnd(14, 22), dir: 1 }; birdWait = rnd(20, 60); }
    }
    if (bird) { bird.x += 14 * dt; bird.y += Math.sin(bird.x / 3) * 0.05; if (bird.x > 42) bird = null; }
    if (room().time === 'night' || room().time === 'deep') {
      shootWait -= dt;
      if (!shoot && shootWait <= 0) { shoot = { x: rnd(14, 30), y: 11, age: 0 }; shootWait = rnd(90, 240); Nest.ambient.onShoot?.(); Nest.alert.sawStar(); }
    }
    if (shoot) { shoot.age += dt; shoot.x += 26 * dt; shoot.y += 13 * dt; if (shoot.age > 0.6) shoot = null; }
  }
  function drawWindow(ctx, bg) {
    if (room().curt !== 'open') return;
    const baked = BAKED[room().time];
    if (baked) for (const [x, y] of baked) if (glass(x, y)) copy(ctx, bg, 23, y, x, y);   // 抹掉静止的云：第 23 列这几行是干净的天
    // 星星闪、流星先画，云再挡在它们前面
    const stars = STARS[room().time];
    if (stars) {
      stars.forEach(([x, y], i) => {
        if (Math.sin(Nest.clock * 1.7 + i * 2.3) > 0.85 && glass(x, y)) copy(ctx, bg, x + 1, y, x, y);   // 暗一下：用旁边的夜空盖住
      });
    }
    if (shoot) {
      for (let k = 0; k < 3; k++) {
        ctx.globalAlpha = (1 - shoot.age / 0.6) * (1 - k * 0.3);
        glassDot(ctx, shoot.x - k * 2, shoot.y - k, '#FFF6D8');
      }
      ctx.globalAlpha = 1;
    }
    const tones = CLOUD_TONES[room().time];
    for (const c of clouds) {
      c.shape.forEach((row, dy) => {
        for (let dx = 0; dx < row.length; dx++) {
          if (row[dx] !== '#') continue;
          const lit = dy === 0 || c.shape[dy - 1][dx] !== '#';          // 上面没有云：受光的一格
          glassDot(ctx, c.x + dx, c.y + dy, lit ? tones[0] : dy === c.shape.length - 1 ? tones[2] : tones[1]);
        }
      });
    }
    if (bird) {                                                                // 小鸟在云前面
      const up = Math.floor(Nest.clock * 6) % 2;                               // 扇翅膀：v 和 -
      const shape = up ? [[0, 0], [1, 1], [2, 0]] : [[0, 1], [1, 1], [2, 1]];
      for (const [dx, dy] of shape) glassDot(ctx, bird.x + dx, bird.y + dy, '#3A3040');
    }
  }

  // ---------- 6 窗帘下摆被风吹一下 ----------
  let breeze = 0, breezeWait = rnd(15, 40);
  function updateCurtain(dt) {
    breezeWait -= dt;
    if (breezeWait <= 0) { breeze = 0.8; breezeWait = rnd(15, 40); }
    breeze = Math.max(0, breeze - dt);
  }
  function drawCurtain(ctx, bg) {
    if (!breeze) return;
    const push = Math.round(Math.sin((0.8 - breeze) / 0.8 * Math.PI));        // 往里摆一格再回来
    if (!push) return;
    // 两边下摆最底下几行，整条往窗户中间挪一格
    copy(ctx, bg, 5, 40, 5 + push, 40, 6, 6);
    copy(ctx, bg, 39, 40, 39 - push, 40, 6, 6);
  }

  // ---------- 7 相框里的爱心偶尔亮一下 ----------
  let glint = 0, glintWait = rnd(8, 20);
  function updateFrame(dt) {
    glintWait -= dt;
    if (glintWait <= 0) { glint = 0.35; glintWait = rnd(10, 25); }
    glint = Math.max(0, glint - dt);
  }
  function drawFrame(ctx) {
    if (!glint) return;
    dot(ctx, 100, 18, '#FFFFFF');
    if (glint > 0.15) for (const [x, y] of [[104, 15], [103, 16], [105, 16], [104, 17]]) dot(ctx, x, y, '#FFF6C8');
  }

  Nest.ambient = {
    // 出预览视频用：马上来一只鸟、一颗流星、一阵风、相框闪一下
    demo() {
      bird = { x: 8, y: 18, dir: 1 }; shoot = { x: 16, y: 11, age: 0 };
      breeze = 0.8; glint = 0.35; bubbleWait = 0;
    },
    // 半夜睡不着的那只走到窗边：流星过一会儿就来；onShoot 是流星出来那一下要做的事（wake.js 一起看星星）
    starSoon() { shootWait = Math.min(shootWait, rnd(2, 6)); },
    onShoot: null,
    // 窗帘被扯了一下：下摆晃一晃
    flutter() { breeze = 0.8; },
    update(dt) {
      updateMotes(dt); updateBowl(dt); updateSteam(dt); updateLamp(dt);
      updateWindow(dt); updateCurtain(dt); updateFrame(dt);
    },
    // 画在房间图上、两只后面；bg 是这一帧的房间图（从上面拷颜色）
    draw(ctx, bg) {
      drawWindow(ctx, bg); drawCurtain(ctx, bg); drawFrame(ctx);
      drawLamp(ctx); drawSteam(ctx); drawBowl(ctx, bg); drawMotes(ctx);
    },
  };
})();
