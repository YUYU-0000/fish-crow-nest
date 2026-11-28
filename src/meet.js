// 两只碰面的互动，照 art/meet.py、art/meet_rim.py 定稿
// 平时各走各的；走着碰上了小概率来一段，之后冷却一阵：
// 蹭蹭、跟屁虫、贴贴、逗弄、追着玩、打招呼；小鱼在缸里游时，乌鸦偶尔跳上缸沿看她
// （下雨一起看窗等有了天气再加）
(() => {
  const acts = Nest.acts, seq = acts.seq;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const NEAR = 18;            // 隔这么近算碰上
  const CHANCE = 0.3;         // 碰上时来一段的概率
  const COOL = [35, 70];      // 来过一段以后，隔多少秒才会再来
  const RIM_CHANCE = 0.4;     // 小鱼在缸里游时，乌鸦去缸沿看她的概率（每次她下水看一回）

  const meet = { coolUntil: 10, wasNear: false, rimFor: null };
  const free = (c) => ['idle', 'walk', 'hop'].includes(c.state);
  const heart = (x, y) => Nest.fx.heart(x, y);
  const roamPose = { floor: true };

  // 两只都先走到指定位置，到齐了再开演；中途谁被拎走了就散
  function gather(cx, fx, start) {
    const c = Nest.crow, f = Nest.fish;
    let ready = 0;
    const arrive = (who) => () => {
      who.idle(6);
      if (++ready < 2) return;
      if (c.state !== 'idle' || f.state !== 'idle') return;
      start();
    };
    c.goTo(cx, arrive(c));
    f.goTo(fx, arrive(f));
  }
  const done = (c) => c.idle();

  // ---------- 六种 ----------
  const scenes = {
    // 蹭蹭：凑到一块，你蹭我我蹭你，冒爱心
    nuzzle(m, s) {
      const c = Nest.crow, f = Nest.fish;
      gather(m - 7 * s, m + 7 * s, () => {
        c.face = s; f.face = -s;
        const nz = (t) => Math.round(Math.sin(t * 8) * 1.5);
        seq(c, [{ d: 2.2, tick: (t, dt, c) => { c.pose.dx = nz(t); },
          on: () => setTimeout0(0.3, () => heart(m - 1, c.y - 22)) }], roamPose, done);
        seq(f, [{ d: 2.2, tick: (t, dt, f) => { f.pose.dx = -nz(t); f.sq = 0.06 * Math.sin(t * 8); } }], roamPose, done);
      });
    },
    // 跟屁虫：他往前走，她蹦着跟在后面
    follow(m, s) {
      const c = Nest.crow, f = Nest.fish;
      const tx = Math.max(c.xMin, Math.min(c.xMax, c.x + s * rnd(35, 55)));
      c.face = s;
      let going = true;
      c.goTo(tx, () => { going = false; c.idle(); });
      seq(f, [{ d: 12, tick: (t, dt, f) => {
        f.face = c.face;
        f.x = c.x - 17 * c.face;
        f.pose.dy = -Math.round(Math.sin((t % 0.4) / 0.4 * Math.PI) * 5);
        if (!going || !['walk', 'hop'].includes(c.state)) f.act.dur = 0;   // 他停了（或被拎走了），她也停
      } }], roamPose, (f) => { f.pose = null; f.idle(); });
    },
    // 贴贴：凑过去挨着坐下，闭上眼一起呼吸，冒爱心
    snuggle(m, s) {
      const c = Nest.crow, f = Nest.fish;
      gather(m - 7 * s, m + 7 * s, () => {
        c.face = s; f.face = -s;
        const sitDown = (who, dir) => (t, dt, x) => {
          const k = Math.min(1, t / 0.3);
          x.pose.dx = Math.round(dir * k);
          x.sq = 0.1 * k + 0.03 * Math.sin(t * 2.2) * k; x.sqv = 0;
          if (t > 0.5) x.pose.img = who.shutName;
        };
        seq(c, [{ d: 3.5, tick: sitDown(c, s), on: () => setTimeout0(0.7, () => heart(m - 1, c.y - 20)) }], roamPose, done);
        seq(f, [{ d: 3.5, tick: sitDown(f, -s) }], roamPose, done);
      });
    },
    // 逗弄：他啄她一下，她蹦开，再蹦回来，弹一下
    tease(m, s) {
      const c = Nest.crow, f = Nest.fish;
      gather(m - 9 * s, m + 9 * s, () => {
        c.face = s; f.face = -s;
        seq(c, [
          { d: 0.25, img: 'crow_peck', dx: 2 * s },
          { d: 1.6, img: null, dx: 0 },
        ], roamPose, done);
        seq(f, [
          { d: 0.2 },
          { d: 0.5, tick: (t, dt, f) => {
            const k = t / 0.5;
            f.pose.dx = Math.round(8 * k * s); f.pose.dy = -Math.round(Math.sin(k * Math.PI) * 8);
            f.sq = -0.15 * (1 - k); f.sqv = 0;
          } },
          { d: 0.6, tick: (t, dt, f) => {
            const k = t / 0.6;
            f.pose.dx = Math.round(8 * (1 - k) * s); f.pose.dy = -Math.round(Math.sin(k * Math.PI) * 6);
            f.sq = 0.12 * Math.sin(k * Math.PI * 2); f.sqv = 0;
          } },
          { d: 0.8, dx: 0, dy: 0, on: (f) => { f.sq = 0.15; f.sqv = 0; } },
        ], roamPose, done);
      });
    },
    // 追着玩：绕着地毯你追我跑，跑起来有远近
    chase() {
      const c = Nest.crow, f = Nest.fish;
      const CX = 62, CY = 81, RX = 24, RY = 4;
      gather(CX + RX * Math.cos(-0.75), CX + RX, () => {
        const roam = { floor: true, roam: true };
        const run = (lag, period, h) => (t, dt, x) => {
          const a = t * 2.2 - lag;
          x.x = CX + Math.cos(a) * RX;
          x.y = CY + Math.sin(a) * RY;
          x.face = -Math.sin(a) > 0 ? 1 : -1;
          x.pose.dy = -Math.round(Math.sin((t % period) / period * Math.PI) * h);
        };
        const back = (x) => { x.y = x.floor; x.pose = null; x.idle(); };
        seq(f, [{ d: 5.5, tick: run(0, 0.3, 5) }], roam, back);
        seq(c, [{ d: 5.5, tick: run(0.75, 0.31, 4) }], roam, back);
      });
    },
    // 打招呼：面对面一起蹦两下
    greet(m, s) {
      const c = Nest.crow, f = Nest.fish;
      gather(m - 9 * s, m + 9 * s, () => {
        c.face = s; f.face = -s;
        const jump = (t, dt, x) => {
          let h = 0;
          for (const t0 of [0.3, 1.4]) {
            if (t > t0 && t < t0 + 0.5) {
              const k = (t - t0) / 0.5;
              h = Math.sin(k * Math.PI) * 9; x.sq = -0.15 * Math.sin(k * Math.PI); x.sqv = 0;
            }
          }
          for (const t0 of [0.8, 1.9]) if (t >= t0 && t < t0 + dt) { x.sq = 0.3; x.sqv = 0; }   // 落地弹
          x.pose.dy = -Math.round(h);
        };
        seq(c, [{ d: 2.8, tick: jump }], roamPose, done);
        seq(f, [{ d: 2.8, tick: jump }], roamPose, done);
      });
    },
  };

  // ---------- 缸沿看鱼：她在缸里游，他跳上缸沿看，时不时探头 ----------
  function rim() {
    const c = Nest.crow, f = Nest.fish, b = Nest.BOWL;
    const sx = b.x + 5, sy = b.y - b.r + 3;
    c.goTo(44, () => c.jumpTo(sx, sy, 0.5, 12, () => {
      seq(c, [{ d: 60, tick: (t, dt, c) => {
        c.face = f.x > sx ? 1 : -1;
        const peek = Math.floor(t / 1.2) % 3 === 1 && (t % 1.2) < 0.6;    // 隔一阵探头
        c.pose.dy = peek ? 1 : 0;
        c.sq = peek ? 0.1 : 0; c.sqv = 0;
        if (f.state !== 'swim') c.act.dur = 0;                             // 她出缸了就下来
      } }], {}, (c) => c.jumpTo(56, c.floor, 0.5, 10, () => c.idle()));   // 跳远一点，别踩着刚出缸的她
    }));
  }

  // 按程序里的时间晚一点做（跟 reactions.js 一样）
  const later = [];
  function setTimeout0(sec, fn) { later.push({ at: Nest.clock + sec, fn }); }

  meet.update = () => {
    for (let i = later.length - 1; i >= 0; i--) if (Nest.clock >= later[i].at) { later[i].fn(); later.splice(i, 1); }
    const c = Nest.crow, f = Nest.fish;
    if (Nest.life.sleepy(c) || Nest.life.sleepy(f)) return;
    // 她自己下水游了：乌鸦有时候过去看
    if (f.state === 'swim' && meet.rimFor !== f.swimFor) {
      meet.rimFor = f.swimFor;
      if (free(c) && Nest.clock > meet.coolUntil && Math.random() < RIM_CHANCE) {
        meet.coolUntil = Nest.clock + rnd(...COOL);
        return rim();
      }
    }
    // 走着碰上了：刚靠近的那一下才掷一次
    const near = free(c) && free(f) && Math.abs(c.x - f.x) < NEAR;
    if (near && !meet.wasNear && Nest.clock > meet.coolUntil && Math.random() < CHANCE) {
      meet.coolUntil = Nest.clock + rnd(...COOL);
      const s = c.x < f.x ? 1 : -1;                                 // 乌鸦在左边就朝右
      const m = Math.max(30, Math.min(95, (c.x + f.x) / 2));
      const names = Object.keys(scenes);
      scenes[names[Math.floor(Math.random() * names.length)]](m, s);
    }
    meet.wasNear = near;
  };

  meet.scenes = scenes;
  meet.rim = rim;
  Nest.meet = meet;
})();
