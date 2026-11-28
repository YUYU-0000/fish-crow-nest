// 几个各处都用的小工具
(() => {
  Nest.rnd = (a, b) => a + Math.random() * (b - a);
  Nest.chance = (p) => Math.random() < p;
  Nest.other = (c) => (c === Nest.crow ? Nest.fish : Nest.crow);

  // 随机走哪条路。出预览视频时可以在 Nest.force 里指定（键名写在各文件顶上），平时是空的，就按概率来
  Nest.force = {};
  Nest.roll = (p, key) => (key && key in Nest.force ? Nest.force[key] : Math.random() < p);
  Nest.forced = (key, fallback) => (key in Nest.force ? Nest.force[key] : fallback());
  // 按权重挑一个：opts = [[值, 权重], ...]
  Nest.pick = (opts, key) => {
    if (key && key in Nest.force) return Nest.force[key];
    let r = Math.random() * opts.reduce((s, o) => s + o[1], 0);
    return opts.find((o) => (r -= o[1]) < 0)[0];
  };

  // 按程序里的时间过一会儿再做（不用 setTimeout：预览快进、电脑睡眠时也对得上）
  // owners：这件事是替哪只（或哪几只）排的；到点时它们被你拎起来过（creature.js 的 task 换了），这件事就作废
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
