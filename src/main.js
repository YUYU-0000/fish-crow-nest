// 主循环：画布 120x90 原尺寸，CSS 放大到窗口
(() => {
  const params = new URLSearchParams(location.search);
  Nest.FLOOR = 78;                                  // 脚踩的地板行
  // 地址里带 ?hour=20 可以假装是几点，预览用
  Nest.hour = () => (params.has('hour') ? +params.get('hour') : new Date().getHours());

  const ctx = document.getElementById('room').getContext('2d');
  ctx.imageSmoothingEnabled = false;

  function update(dt) {
    Nest.room.update(dt);
    Nest.crow.update(dt);
  }
  function render() {
    Nest.room.draw(ctx);
    Nest.crow.draw(ctx);
  }

  Nest.loadAll().then(() => {
    // ?preview：不自己跑，由外面一帧一帧推，用来出预览视频
    if (params.has('preview')) {
      window.__step = (dt) => { update(dt); render(); };
      window.__ready = true;
      return;
    }
    let last = performance.now();
    requestAnimationFrame(function frame(now) {
      update(Math.min(0.1, (now - last) / 1000));
      last = now;
      render();
      requestAnimationFrame(frame);
    });
  });
})();
