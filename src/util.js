// 几个各处都用的小工具
(() => {
  Nest.rnd = (a, b) => a + Math.random() * (b - a);
  Nest.chance = (p) => Math.random() < p;
  Nest.other = (c) => (c === Nest.crow ? Nest.fish : Nest.crow);

  // 按程序里的时间过一会儿再做（不用 setTimeout：预览快进、电脑睡眠时也对得上）
  const timers = [];
  Nest.after = (sec, fn) => timers.push({ at: Nest.clock + sec, fn });
  Nest.runTimers = () => {
    for (let i = timers.length - 1; i >= 0; i--) {
      if (Nest.clock >= timers[i].at) { const { fn } = timers[i]; timers.splice(i, 1); fn(); }
    }
  };
})();
