// 乌鸦：近处慢慢走（第一版旋转摇摆），远处双脚蹦着赶路
// 慢走：lean 序列 [-2,-1,0,1,2,1,0,-1]，每单位 3.5 度，转好的图在 crow_walk.png：
// 一行 5 个倾斜（-2..2），三行脚（双脚/左/右）；脚轮换，抬脚帧身子 +1px
(() => {
  const LEAN = [-2, -1, 0, 1, 2, 1, 0, -1];
  const FEET = [0, 1, 1, 0, 0, 2, 2, 0];
  const LIFT = [0, 1, 1, 0, 0, 1, 1, 0];
  const CW = 20, CH = 15, FEET_ROW = 13;
  const STEP = 0.11;
  const SPEED = 12;
  const HURRY = 45;          // 超过这么远就赶路

  class Crow extends Nest.Creature {
    chooseGait(dist) { return dist > HURRY ? 'hop' : 'walk'; }
    updateGait(dt) {
      this.t += dt;
      this.x += this.face * SPEED * dt;
      if (this.reached()) { this.x = this.tx; this.arrive(); }
    }
    drawGait(ctx) {
      if (this.state !== 'walk') return this.drawBody(ctx, 0, 1, 1);
      const k = Math.floor(this.t / STEP) % 8;
      const x = Math.round(this.x);
      const top = this.floor - FEET_ROW - 1 - LIFT[k];
      this.blit(ctx, Nest.img.crow_walk, (LEAN[k] + 2) * CW, FEET[k] * CH, CW, CH,
        x, top, CW / 2, 0, 1, 1, this.face !== this.nativeFace);
    }
  }

  Nest.crow = new Crow({
    name: 'crow', spriteName: 'crow', nativeFace: 1,
    x: 40, floor: 78, xMin: 12, xMax: 108, restMin: 1.5, restMax: 5,
    hop: { seq: [0, 0, 1, 2, 2, 3, 4, 5, 5], step: 0.085, speed: 30 },
    // 拎起来：挣扎、装死、生气、享受、啄手；挣扎、生气、啄手算活泼
    held: { sheet: 'held_crow', counts: [40, 12, 4, 12, 4], lively: [0, 2, 4] },
  });
})();
