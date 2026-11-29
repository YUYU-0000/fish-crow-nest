// 小工具
(() => {
  Nest.rnd = (a, b) => a + Math.random() * (b - a);
  Nest.chance = (p) => Math.random() < p;
  Nest.other = (c) => (c === Nest.crow ? Nest.fish : Nest.crow);

  // 随机；预览时可以在 Nest.force 里指定结果
  Nest.force = {};
  Nest.roll = (p, key) => (key && key in Nest.force ? Nest.force[key] : Math.random() < p);
  Nest.forced = (key, fallback) => (key in Nest.force ? Nest.force[key] : fallback());
  // 按权重挑：[[值, 权重], ...]
  Nest.pick = (opts, key) => {
    if (key && key in Nest.force) return Nest.force[key];
    let r = Math.random() * opts.reduce((s, o) => s + o[1], 0);
    return opts.find((o) => (r -= o[1]) < 0)[0];
  };

  // 过一会儿再做；owners 中途被拎起来过就作废
  const timers = [];
  Nest.after = (sec, fn, ...owners) => {
    const tasks = owners.map((c) => c.task);
    timers.push({ at: Nest.clock + sec, fn: () => { if (owners.every((c, k) => c.task === tasks[k])) fn(); } });
  };
  Nest.runTimers = () => {
    for (let i = timers.length - 1; i >= 0; i--) {
      if (Nest.clock >= timers[i].at) { const { fn } = timers[i]; timers.splice(i, 1); fn(); }
    }
  };
})();
