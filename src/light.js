// 屋里的明暗：照 art/room.py 末尾的灯光一模一样算（台灯光晕、各时间段的整体色调、窗帘挡光、白天地上的阳光）
// 能拿起来挪的小物件不在房间图里，挪到哪就按哪一格的光给它上色，跟画死在图里的看起来一样
// room.py 的灯光改了，这里要跟着改
(() => {
  const AMB = {
    deep: [0.42, 0.45, 0.7], dawn: [0.62, 0.62, 0.8], morning: [1.02, 0.98, 0.96],
    day: [1.08, 1.06, 1.02], dusk: [1, 1, 1], night: [0.5, 0.54, 0.78],
  };
  const LAMP = { x: 59, y: 32 };

  // 一格颜色 [r, g, b] 在 (x, y)，这一刻的天色、窗帘、台灯下是什么颜色
  function lightPx(rgb, x, y, time, curt, lamp) {
    let [r, g, b] = rgb;
    const d = Math.hypot(x - LAMP.x, y - LAMP.y);
    if (lamp === 'on') {                                                      // 台灯光晕：往暖色提
      const k = Math.max(0, 1 - d / 60) ** 1.6 * 0.55;
      r = Math.min(255, Math.floor(r + (255 - r) * k * 0.55));
      g = Math.min(255, Math.floor(g + (200 - g) * k * 0.45));
      b = Math.min(255, Math.floor(b + (110 - b) * k * 0.25));
    }
    let amb = AMB[time];                                                      // 整体色调
    if ((time === 'night' || time === 'deep') && lamp === 'off') amb = [0.3, 0.33, 0.52];
    if (time === 'dusk' && lamp === 'off') amb = [0.78, 0.76, 0.86];
    const open = amb;
    if (curt === 'closed') amb = amb.map((a) => a * (['morning', 'day', 'dusk'].includes(time) ? 0.72 : 0.75));
    const lift = lamp === 'on' && open[0] < 1 ? Math.max(0, 1 - d / 70) ** 0.9 : 0;
    const m = amb.map((a, i) => a + Math.max(0, 1 - open[i]) * lift * 0.85);
    r = Math.min(255, Math.floor(r * m[0]));
    g = Math.min(255, Math.floor(g * m[1]));
    b = Math.min(255, Math.floor(b * m[2]));
    if (time === 'day' && curt === 'open' && y >= 62) {                       // 白天地上那道阳光
      const t = y - 62;
      if (14 + t * 1.1 <= x && x <= 40 + t * 1.6) {
        r = Math.min(255, Math.floor(r * 1.18 + 12));
        g = Math.min(255, Math.floor(g * 1.14 + 8));
        b = Math.min(255, Math.floor(b * 1.04));
      }
    }
    return [r, g, b];
  }

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const cache = new Map();

  // 一组格子（rows + 调色 pal）画在左上角 (x0, y0)，按那几格的光上好色，返回一张小画布（同样的位置和光就用上次的）
  // look 是 'time_curt_lamp'，房间图名字去掉前面的 room_
  function sprite(id, art, x0, y0, look) {
    const key = `${id}|${x0}|${y0}|${look}`;
    let cv = cache.get(key);
    if (cv) return cv;
    if (cache.size > 400) cache.clear();
    const [time, curt, lamp] = look.split('_');
    const w = art.rows[0].length, h = art.rows.length;
    cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d'), im = c.createImageData(w, h);
    art.rows.forEach((row, y) => {
      for (let x = 0; x < w; x++) {
        const col = art.pal[row[x]];
        if (!col) continue;
        const [r, g, b] = lightPx(hex(col), x0 + x, y0 + y, time, curt, lamp);
        const i = (y * w + x) * 4;
        im.data[i] = r; im.data[i + 1] = g; im.data[i + 2] = b; im.data[i + 3] = 255;
      }
    });
    c.putImageData(im, 0, 0);
    cache.set(key, cv);
    return cv;
  }

  Nest.light = { lightPx, sprite };
})();
