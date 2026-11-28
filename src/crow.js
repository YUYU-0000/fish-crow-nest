// 乌鸦：近处慢慢走（第一版旋转摇摆），远处双脚蹦着赶路
// 慢走：lean 序列 [-2,-1,0,1,2,1,0,-1]，每单位 3.5 度，转好的图在 crow_walk.png：
// 一行 5 个倾斜（-2..2），三行脚（双脚/左/右）；脚轮换，抬脚帧身子 +1px
// 半夜困着的时候走得慢，用困眼那张图集 crow_walk_drowsy.png
(() => {
  const LEAN = [-2, -1, 0, 1, 2, 1, 0, -1];
  const FEET = [0, 1, 1, 0, 0, 2, 2, 0];
  const LIFT = [0, 1, 1, 0, 0, 1, 1, 0];
  const CW = 20, CH = 15, FEET_ROW = 13;
  const STEP = 0.11;
  const SPEED = 12;
  const HURRY = 45;          // 超过这么远就赶路

  class Crow extends Nest.Creature {
    // 睡着了偶尔冒 z，隔一阵冒个小爱心
    sleepExtras(dt) {
      if (Math.random() < 0.02 * dt * 32) Nest.fx.z(this.x + 4, this.y - 16);
      this.heartT = (this.heartT || 0) + dt;
      if (this.heartT > 2.5) { this.heartT = 0; Nest.fx.heart(this.x - 8, this.y - 15); }
    }
    chooseGait(dist) { return dist > HURRY ? 'hop' : 'walk'; }
    updateGait(dt) {
      this.t += dt;
      this.x += this.face * SPEED * this.pace() * dt;
      if (this.reached()) { this.x = this.tx; this.arrive(); }
    }
    drawGait(ctx) {
      if (this.state !== 'walk') return this.drawBody(ctx, 0, 1, 1);
      const k = Math.floor(this.t * this.pace() / STEP) % 8;
      const x = Math.round(this.x);
      const top = this.floor - FEET_ROW - 1 - LIFT[k];
      this.blit(ctx, Nest.img[this.dozy() ? 'crow_walk_drowsy' : 'crow_walk'], (LEAN[k] + 2) * CW, FEET[k] * CH, CW, CH,
        x, top, CW / 2, 0, 1, 1, this.face !== this.nativeFace);
    }
  }

  Nest.crow = new Crow({
    name: 'crow', spriteName: 'crow', shutName: 'crow_shut', drowsyName: 'crow_drowsy', nativeFace: 1,
    x: 40, floor: 78, xMin: 12, xMax: 108, restMin: 1.5, restMax: 5,
    hop: { seq: [0, 0, 1, 2, 2, 3, 4, 5, 5], step: 0.085, speed: 30 },
    // 拎起来：挣扎、装死、生气、享受、啄手；挣扎、生气、啄手算活泼
    held: { sheet: 'held_crow', counts: [40, 12, 4, 12, 4], lively: [0, 2, 4] },
    // 被丢进鱼缸：扑腾着跳出来，落地甩水
    bowl: { flail: true, outX: 64 },
    // 窝：走到 approach 再跳进去，睡在 (x, y)，脸朝左
    nest: { approach: 92, x: 108, y: 59, h: 12, face: -1 },
  });
})();
