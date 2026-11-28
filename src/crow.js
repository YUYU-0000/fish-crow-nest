// 乌鸦：走一段、停一会儿
// 慢走 = 第一版旋转摇摆（art/NOTES.md）：lean 序列 [-2,-1,0,1,2,1,0,-1]，每单位 3.5 度，
// 转好的图在 crow_walk.png 里：一行 5 个倾斜（-2..2），三行脚（双脚/左/右）；脚轮换，抬脚帧身子 +1px
(() => {
  const LEAN = [-2, -1, 0, 1, 2, 1, 0, -1];
  const FEET = [0, 1, 1, 0, 0, 2, 2, 0];
  const LIFT = [0, 1, 1, 0, 0, 1, 1, 0];
  const CW = 20, CH = 15;          // 图集一格
  const FEET_ROW = 13;             // 格子里脚在第几行
  const STEP = 0.11;               // 每帧秒数
  const SPEED = 12;                // 像素/秒
  const X_MIN = 12, X_MAX = 108;

  const rnd = (a, b) => a + Math.random() * (b - a);
  const crow = { x: 40, face: 1, walking: false, wait: 1.5, tx: 40, t: 0 };

  crow.update = (dt) => {
    if (!crow.walking) {
      crow.wait -= dt;
      if (crow.wait > 0) return;
      do { crow.tx = rnd(X_MIN, X_MAX); } while (Math.abs(crow.tx - crow.x) < 15);
      crow.face = crow.tx > crow.x ? 1 : -1;
      crow.walking = true;
      crow.t = 0;
      return;
    }
    crow.t += dt;
    crow.x += crow.face * SPEED * dt;
    if ((crow.x - crow.tx) * crow.face >= 0) {
      crow.x = crow.tx;
      crow.walking = false;
      crow.wait = rnd(1.5, 5);
    }
  };

  crow.draw = (ctx) => {
    const k = crow.walking ? Math.floor(crow.t / STEP) % 8 : 3;
    const lift = crow.walking ? LIFT[k] : 0;
    const x = Math.round(crow.x);
    const top = Nest.FLOOR - FEET_ROW - 1 - lift;

    ctx.fillStyle = 'rgba(0,0,0,0.28)';          // 脚下小影子
    ctx.fillRect(x - 5, Nest.FLOOR, 10, 1);

    ctx.save();
    if (crow.face < 0) {                          // 原图朝右，朝左就翻过来
      ctx.translate(x * 2, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(Nest.img.crow_walk, (LEAN[k] + 2) * CW, FEET[k] * CH, CW, CH, x - CW / 2, top, CW, CH);
    ctx.restore();
  };

  Nest.crow = crow;
})();
