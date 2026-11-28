// 主循环：画布 120x90 原尺寸，CSS 放大到窗口
(() => {
  const params = new URLSearchParams(location.search);
  // 地址里带 ?hour=20 可以假装是几点，预览用
  Nest.hour = () => (params.has('hour') ? +params.get('hour') : new Date().getHours());
  Nest.clock = 0;                                   // 程序开着多少秒
  Nest.creatures = [Nest.crow, Nest.fish];

  const ctx = document.getElementById('room').getContext('2d');
  ctx.imageSmoothingEnabled = false;
  // 房间先画到这张后台画布上，窝的前沿要从它上面抠
  const bg = document.createElement('canvas');
  bg.width = 120; bg.height = 90;
  const bgctx = bg.getContext('2d');

  function update(dt) {
    Nest.clock += dt;
    Nest.room.update(dt);
    for (const c of Nest.creatures) c.update(dt);
    Nest.fx.update(dt);
  }

  function render() {
    Nest.room.draw(bgctx);
    ctx.drawImage(bg, 0, 0);
    // 窝里的先画，盖上窝的前沿；其余的按站得靠前的后画，拎在手里的最后画
    const nest = Nest.creatures.filter((c) => c.inNest());
    const rest = Nest.creatures.filter((c) => !c.inNest()).sort((a, b) =>
      (a.state === 'held') - (b.state === 'held') || a.floor - b.floor);
    for (const c of nest) c.draw(ctx);
    if (nest.length) Nest.room.drawBasketFront(ctx, bg);
    for (const c of rest) c.draw(ctx);
    Nest.fx.draw(ctx);
  }

  Nest.loadAll().then(() => {
    // ?preview：不自己跑，由外面一帧一帧推，用来出预览视频
    if (params.has('preview')) {
      window.__step = (dt) => { update(dt); render(); };
      window.__ready = true;
      return;
    }
    update(0);           // 先定好现在几点、该用哪张房间图，再画第一帧
    render();
    if (window.desk) window.desk.ready();
    let last = performance.now();
    requestAnimationFrame(function frame(now) {
      update(Math.min(0.1, (now - last) / 1000));
      last = now;
      render();
      requestAnimationFrame(frame);
    });
  });
})();
