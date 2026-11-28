// 两只都醒透了：凑一块儿。窗边一起看星星（流星划过两只一起冒 !）、去鱼缸（她游他站缸沿看）、他把亮片翻出来给她看、
// 窝里挤着坐、他给她理毛、地毯上慢慢追着玩；最后多半一只先困了，另一只跟着（life.js 的 fellAsleep）
// 出预览视频时可以在 Nest.force 里指定走哪条路：together, togetherKind
//
// 挂到 Nest.wake 上给别的文件用的：canGather、gather（wake.js 的 decide 叫）
(() => {
  const { rnd, other, pick } = Nest;
  const wake = Nest.wake;
  const { seq, ground, half, drowsy, exclaim, rest } = wake.kit;

  let togetherAt = 0;                                                   // 凑完一回，冷却到这时候
  // c 下床转悠时看一眼：另一只也醒透了在地上闲着，又过了冷却，就可以凑一块儿
  wake.canGather = (c) => {
    const o = other(c);
    return Nest.clock > togetherAt && Nest.alert.drowsy(o) && !half(o) && o.isFree();
  };
  wake.gather = () => {
    togetherAt = Nest.clock + rnd(25, 50);
    const c = Nest.crow, f = Nest.fish, m = Nest.meet;
    Nest.alert.bump(c, 5); Nest.alert.bump(f, 5);                                  // 凑一块儿，都精神一点
    const what = pick([['stars', Nest.room.curt === 'open' ? 3 : 0], ['bowl', 2], ['shine', Nest.shine ? 1 : 0],
      ['squeeze', 2], ['preen', 2], ['chase', 2]], 'togetherKind');
    if (what === 'stars') {
      return m.gather(46, 36, () => {
        c.face = f.face = -1;
        Nest.ambient.starSoon();
        Nest.ambient.onShoot = () => { exclaim(c); exclaim(f); };
        const sec = rnd(9, 14);
        const gaze = (who) => seq(who, [{ d: sec, img: drowsy(who),
          tick: (t, dt, w) => { w.pose.img = t % 3.1 > 2.85 ? w.shutName : drowsy(w); } }], ground, (w) => {
          Nest.ambient.onShoot = null;
          rest(w);
        });
        gaze(c); gaze(f);
      });
    }
    if (what === 'bowl') {
      const b = Nest.BOWL;
      return f.goTo(44, () => f.jumpTo(b.x, b.y + 6, 0.6, 10, () => {
        f.dunk(rnd(8, 12));
        Nest.after(0.8, () => { if (f.state === 'swim' && !c.inNest()) m.rim(); }, c, f);   // 他跟过去跳上缸沿
      }));
    }
    if (what === 'shine') return Nest.shineActs.crowPlay(c);
    if (what === 'squeeze') {
      f.goSit(rnd(12, 16));
      let tries = 0;
      const join = () => {                                               // 等她在窝里坐下了，他再进去挤
        if (f.state === 'sit') return c.intoNest(() => Nest.acts.squeeze(c));
        if (++tries < 15) Nest.after(0.4, join, c, f);
      };
      c.idle(8);
      return join();
    }
    if (what === 'chase') return m.scenes.chase();
    // 理毛：他站到她旁边，探身轻轻啄她头顶三下，她眯眼脸红，冒爱心
    const mid = Math.max(30, Math.min(90, (c.x + f.x) / 2));
    m.gather(mid + 7, mid - 6, () => {
      c.face = -1; f.face = 1;
      seq(c, [
        { d: 0.3 },
        { d: 0.12, kick: 1.4 },
        { d: 0.25, img: 'crow_lean', kick: -1.4 },
        { d: 0.22, dy: 1 }, { d: 0.22, dy: 0 },
        { d: 0.22, dy: 1 }, { d: 0.22, dy: 0 },
        { d: 0.22, dy: 1, on: () => Nest.fx.heart(f.x - 2, f.y - 16) }, { d: 0.3, dy: 0 },
        { d: 0.5, img: null, kick: -1.4 },
      ], ground, rest);
      seq(f, [
        { d: 0.7 },
        { d: 1.6, img: 'fish_happy', kick: 1.2 },
        { d: 0.6, img: null },
      ], ground, rest);
    });
  };
})();
