// 主循环：画布 120x90 原尺寸，CSS 放大到窗口
(() => {
  const params = new URLSearchParams(location.search);
  // 现在是一天里的第几分钟。预览用：?hour=20 假装从 20 点开始，?warp=10 让时间 10 倍快
  Nest.minutes = () => {
    if (!params.has('hour')) { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
    return (+params.get('hour') * 60 + Nest.clock * (+params.get('warp') || 0)) % 1440;
  };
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
    Nest.hand.update();
    Nest.room.update(dt);
    Nest.ambient.update(dt);                          // 屋里自己会动的小东西
    for (const c of Nest.creatures) c.update(dt);
    Nest.alert.update(dt);                            // 半夜醒着的清醒值慢慢往下掉，白天换新今晚的小本子
    Nest.life.update(dt);                             // 白天被丢的分慢慢消
    Nest.shineActs.update(dt);                        // 亮片跟着嘴或鼠标走，掉下来、沉下去
    Nest.props.update(dt);                            // 罐子和绿植：叼着、拿着、往下掉
    Nest.runTimers();                                 // 到点该做的小事（吐泡泡、冒爱心之类）
    Nest.meet.update(dt);                             // 两只走着碰上了
    Nest.fx.update(dt);
    Nest.log.watch(dt);                               // 哪只一分钟没挪地方就记下来（右键"记录"里看）
  }

  function render() {
    Nest.room.draw(bgctx);
    ctx.drawImage(bg, 0, 0);
    Nest.ambient.draw(ctx, bg);
    Nest.props.draw(ctx, 'back');                     // 架上、桌上、地上的罐子和绿植
    Nest.shineActs.draw(ctx, 'back');                 // 沉在缸底的亮片
    // 窝里的先画，盖上窝的前沿；其余的按站得靠前的后画，拎在手里的最后画
    const nest = Nest.creatures.filter((c) => c.inNest());
    const rest = Nest.creatures.filter((c) => !c.inNest()).sort((a, b) =>
      (a.state === 'held') - (b.state === 'held') || a.groundY() - b.groundY());
    for (const c of nest) c.draw(ctx);
    Nest.drawNestProps(ctx);                          // 被拽动的垫子
    if (nest.length || Nest.blanket) Nest.room.drawBasketFront(ctx, bg);
    for (const c of rest) c.draw(ctx);
    Nest.props.draw(ctx, 'front');                    // 叼着的、拿在手上的、正在掉的
    Nest.shineActs.draw(ctx, 'front');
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
    // 哪一帧出错了：记下来（右键"记录"里看），下一帧照常跑，不让整个画面停住
    requestAnimationFrame(function frame(now) {
      try {
        update(Math.min(0.1, (now - last) / 1000));
        render();
      } catch (e) {
        Nest.log.error(e);
      }
      last = now;
      requestAnimationFrame(frame);
    });
  });
})();
