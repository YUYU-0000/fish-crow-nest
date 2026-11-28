// 小鱼：没有腿，一路蹦着走；时不时自己跳进鱼缸游一会儿
(() => {
  const rnd = (a, b) => a + Math.random() * (b - a);
  const SWIM_CHANCE = 0.2;

  class Fish extends Nest.Creature {
    wander() {
      if (Math.random() < SWIM_CHANCE) {
        const b = Nest.BOWL;
        return this.goTo(44, () => this.jumpTo(b.x, b.y + 6, 0.5, 14, () => this.dunk(rnd(5, 12))));
      }
      super.wander();
    }
  }

  Nest.fish = new Fish({
    name: 'fish', spriteName: 'fish', shutName: 'fish_shut', nativeFace: -1,
    x: 80, floor: 80, xMin: 14, xMax: 106, restMin: 1, restMax: 4,
    hop: { seq: [0, 0, 1, 2, 2, 3, 4, 5, 5, 5], step: 0.09, speed: 22 },
    // 拎起来：甩尾巴、吓呆、吐泡泡、害羞、晕乎；甩尾巴、吓呆算活泼
    held: { sheet: 'held_fish', counts: [4, 6, 12, 8, 12], lively: [0, 1] },
    // 进鱼缸：游完跳到 outX 落地
    bowl: { flail: false, outX: 46 },
    nest: { approach: 80, x: 94, y: 58, h: 13, face: 1 },
  });
})();
