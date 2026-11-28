// 主循环：画布 120x90 原尺寸，CSS 放大到窗口
(() => {
  const params = new URLSearchParams(location.search);
  // 地址里带 ?hour=20 可以假装是几点，预览用
  Nest.hour = () => (params.has('hour') ? +params.get('hour') : new Date().getHours());
  Nest.clock = 0;                                   // 程序开着多少秒
  Nest.creatures = [Nest.crow, Nest.fish];
  Nest.dust = [];                                   // 落地扬起的灰

  const ctx = document.getElementById('room').getContext('2d');
  ctx.imageSmoothingEnabled = false;

  function update(dt) {
    Nest.clock += dt;
    Nest.room.update(dt);
    for (const c of Nest.creatures) c.update(dt);
    for (const d of Nest.dust) { d.life -= dt * 1.6; d.y -= dt * d.rise; }
    Nest.dust = Nest.dust.filter((d) => d.life > 0);
  }

  function render() {
    Nest.room.draw(ctx);
    // 站得靠前的后画；拎在手里的最后画
    const order = [...Nest.creatures].sort((a, b) =>
      (a.state === 'held') - (b.state === 'held') || a.floor - b.floor);
    for (const c of order) c.draw(ctx);
    ctx.fillStyle = '#C9A37A';
    for (const d of Nest.dust) ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 1);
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
