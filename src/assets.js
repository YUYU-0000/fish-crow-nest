// 图片：全部在 assets/ 里，由 art/export.py 从定稿脚本导出，原尺寸不放大
window.Nest = {};

(() => {
  const TIMES = ['deep', 'dawn', 'morning', 'day', 'dusk', 'night'];
  const names = ['crow_walk', 'crow', 'crow_shut', 'crow_peck', 'crow_peck_sparkle', 'crow_lean', 'crow_lean_open',
    'crow_happy', 'crow_soft', 'crow_angry', 'crow_preen', 'crow_preen2', 'crow_mid', 'crow_wings_shut', 'crow_tilt', 'crow_puzzled', 'crow_sulk', 'crow_bow', 'fish', 'fish_shut', 'fish_happy', 'fish_grin', 'fish_belly', 'fish_push', 'fish_stunned', 'fish_sly', 'fish_delight', 'held_crow', 'held_fish',
    'crow_drowsy', 'crow_tuck', 'crow_walk_drowsy', 'fish_drowsy', 'fish_cry', 'fish_cry_back'];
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
