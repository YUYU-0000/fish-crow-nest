// 图片：全部在 assets/ 里，由 art/export.py 从定稿脚本导出，原尺寸不放大
window.Nest = {};

(() => {
  const TIMES = ['deep', 'dawn', 'morning', 'day', 'dusk', 'night'];
  const names = ['crow_walk', 'crow', 'crow_shut', 'fish', 'fish_shut', 'held_crow', 'held_fish'];
  for (const t of TIMES) for (const c of ['open', 'closed']) for (const l of ['on', 'off']) names.push(`room_${t}_${c}_${l}`);

  const img = {};
  function load(name) {
    return new Promise((ok, bad) => {
      const im = new Image();
      im.onload = () => { img[name] = im; ok(); };
      im.onerror = () => bad(new Error(`缺图 ${name}.png`));
      im.src = `assets/${name}.png`;
    });
  }

  Nest.img = img;
  Nest.loadAll = () => Promise.all(names.map(load));
})();
