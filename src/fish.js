// 小鱼：没有腿，一路蹦着走
(() => {
  class Fish extends Nest.Creature {}

  Nest.fish = new Fish({
    name: 'fish', spriteName: 'fish', nativeFace: -1,
    x: 80, floor: 80, xMin: 14, xMax: 106, restMin: 1, restMax: 4,
    hop: { seq: [0, 0, 1, 2, 2, 3, 4, 5, 5, 5], step: 0.09, speed: 22 },
    // 拎起来：甩尾巴、吓呆、吐泡泡、害羞、晕乎；甩尾巴、吓呆算活泼
    held: { sheet: 'held_fish', counts: [4, 6, 12, 8, 12], lively: [0, 1] },
  });
})();
