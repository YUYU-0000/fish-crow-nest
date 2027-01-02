(() => {
  const { drawRows } = Nest;

  const TABS = [
    { id: 'hat', tip: '帽子。' },
    { id: 'sound', tip: '乐器。' },
    { id: 'food', tip: '食物。' },
    { id: 'find', tip: '杂物。' },
  ];

  const ITEMS = [
    { id: 'gramo', cat: 'sound', name: '留声机', desc: '旧是旧了点，唱歌很卖力。', placeable: true, iconType: 'img', iconKey: 'curio_gramo' },
    { id: 'fishfood', cat: 'food', name: '鱼食', desc: '小鱼的。', iconType: 'prop', iconKey: 'fishfood' },
    { id: 'berry', cat: 'food', name: '浆果', desc: '乌鸦的。', iconType: 'prop', iconKey: 'berry' },
    { id: 'nut', cat: 'food', name: '花生', desc: '乌鸦的，剥起来很响。', iconType: 'prop', iconKey: 'nut' },
    { id: 'pudding', cat: 'food', name: '布丁', desc: '走路要轻，它会跟着晃。', iconType: 'img', iconKey: 'pudding_2_o' },
    { id: 'lemoncake', cat: 'food', name: '柠檬蛋糕', desc: '乌鸦说不酸。', iconType: 'img', iconKey: 'lemoncake_2_o' },
    { id: 'sequin', cat: 'find', name: '亮片', desc: '乌鸦觉得它最亮。', iconType: 'trinket', iconKey: 'sequin' },
    { id: 'pebble', cat: 'find', name: '小石子', desc: '挑了很久的一颗。', iconType: 'trinket', iconKey: 'pebble' },
    { id: 'flower', cat: 'find', name: '小花', desc: '送给小鱼的。', iconType: 'trinket', iconKey: 'flower' },
    { id: 'camera', cat: 'find', name: '相机', desc: '咔嚓一下，会吐照片出来。', placeable: true, curio: true, iconType: 'img', iconKey: 'camera' },
    { id: 'book', cat: 'find', name: '本子', desc: '偷看会被发现的。', placeable: true, curio: true, iconType: 'img', iconKey: 'book_closed' },
  ];

  const ITEM_BY_ID = Object.fromEntries(ITEMS.map((it) => [it.id, it]));
  const tabItems = (tabId) => ITEMS.filter((it) => it.cat === tabId);

  const COL = {
    y: '#ffd84a',
    w: '#fff6dc',
    c: '#ffd078',
    d: '#c8a078',
    r: '#f07a8e',
    b: '#2e3456',
    '1': '#e8a04a',
    '2': '#f2c46a',
    '*': '#ffcf4a',
  };

  function pyRound(x) {
    const f = Math.floor(x);
    const r = x - f;
    if (r === 0.5) return f % 2 === 0 ? f : f + 1;
    return Math.round(x);
  }

  function hop(t, a, d, h) {
    const k = (t - a) / d;
    return k >= 0 && k <= 1 ? -h * 4 * k * (1 - k) : 0;
  }

  function damp(t, a, amp, decay = 8, cap = 0.6) {
    const k = t - a;
    return k >= 0 && k < cap ? amp * Math.exp(-k * decay) * Math.cos(k * 22) : 0;
  }

  function ez(t, a, b) {
    const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return k * k * (3 - 2 * k);
  }

  function chew(t, a) {
    return Math.trunc((t - a) / 0.12) % 2 === 0 ? 0.08 : 0;
  }

  function pk(t, a) {
    return Math.sin(((t - a) / 0.45) * Math.PI);
  }

  function dip(c, k, dx = 3) {
    const n = Math.min(3, Math.trunc(k * 3 + 0.5));
    c.img = n === 0 ? 'crow' : `crow_dip${n}`;
    c.sq = 0;
    c.dy = pyRound(k);
    c.dx += dx * k;
  }

  function base(t, end) {
    return [
      {
        img: 'crow',
        dx: -3 * ez(t, 0.3, 0.55) + 3 * ez(t, end, end + 0.3),
        dy: hop(t, 0.3, 0.25, 2) + hop(t, end, 0.3, 2),
        sq: damp(t, 0.55, 0.12) + damp(t, end + 0.3, 0.14),
        flip: false,
      },
      {
        img: 'fish',
        dx: 4 * ez(t, 0.3, 0.55) - 4 * ez(t, end, end + 0.3),
        dy: hop(t, 0.3, 0.25, 3) + hop(t, end, 0.3, 3),
        sq: damp(t, 0.55, 0.14) + damp(t, end + 0.3, 0.18),
        flip: false,
      },
    ];
  }

  function put(ctx, im, x, y) {
    if (!im) return;
    ctx.drawImage(im, pyRound(x), pyRound(y));
  }

  function rows(ctx, r, pal, x, y) {
    const rx = pyRound(x);
    const ry = pyRound(y);
    for (let j = 0; j < r.length; j++) {
      const line = r[j];
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '.') continue;
        const col = pal[ch];
        if (!col) continue;
        const px = rx + i;
        const py = ry + j;
        if (px >= 0 && px < 46 && py >= 0 && py < 31) {
          ctx.fillStyle = col;
          ctx.fillRect(px, py, 1, 1);
        }
      }
    }
  }

  function heart(ctx, t, a, x, y, d = 0.8) {
    const k = (t - a) / d;
    if (k < 0 || k >= 1) return;
    const hx = x + Math.sin(k * 5) * 0.7;
    const hy = y - 5 * k;
    if (k < 0.6) rows(ctx, ['r.r', 'rrr', '.r.'], COL, hx, hy);
    else if (k < 0.8) rows(ctx, ['r.r', '.r.'], COL, hx, hy + 1);
    else rows(ctx, ['r'], COL, hx + 1, hy + 1);
  }

  function crumbs(ctx, t, d, x, y, cols = 'rw', pal = COL) {
    if (t < d || t >= d + 0.3) return;
    const k = (t - d) / 0.3;
    const vecs = [[-4, -3], [3, -4], [5, -2]];
    for (let i = 0; i < vecs.length; i++) {
      const [vx, vy] = vecs[i];
      rows(ctx, [cols[i % 2]], pal, x + vx * k, y + vy * k + 9 * k * k);
    }
  }

  const rawCache = new WeakMap();
  function readPixels(im) {
    let rec = rawCache.get(im);
    if (rec) return rec;
    const cv = document.createElement('canvas');
    cv.width = im.width;
    cv.height = im.height;
    const g = cv.getContext('2d');
    g.drawImage(im, 0, 0);
    rec = { w: im.width, h: im.height, data: g.getImageData(0, 0, im.width, im.height).data };
    rawCache.set(im, rec);
    return rec;
  }

  function squashIdx(n, m, at) {
    const c = Math.trunc(n * at);
    const d = m - n;
    if (d <= 0) {
      const k = -d;
      const s = Math.max(1, c - Math.floor(k / 2));
      const out = [];
      for (let i = 0; i < n; i++) if (i < s || i >= s + k) out.push(i);
      return out;
    }
    const out = [];
    for (let i = 0; i < c; i++) out.push(i);
    for (let i = 0; i < d; i++) out.push(c);
    for (let i = c; i < n; i++) out.push(i);
    return out;
  }

  function isCrowBody(r, g, b) {
    return (r === 42 && g === 46 && b === 70) ||
      (r === 58 && g === 66 && b === 102) ||
      (r === 89 && g === 99 && b === 140);
  }

  const sqCache = new Map();
  function stageSquash(im, w, h, key = '', withEdge = false) {
    if (!im) return im;
    const same = w === im.width && h === im.height;
    if (same && !withEdge) return im;
    const ck = key ? `${key}|${w}x${h}|${withEdge ? 1 : 0}` : '';
    if (ck && sqCache.has(ck)) return sqCache.get(ck);
    if (sqCache.size > 500) sqCache.clear();

    const src = readPixels(im);
    const X = squashIdx(src.w, w, 0.45);
    const Y = squashIdx(src.h, h, 0.62);
    const ow = X.length;
    const oh = Y.length;
    const cv = document.createElement('canvas');
    cv.width = ow;
    cv.height = oh;
    const g = cv.getContext('2d');
    const out = g.createImageData(ow, oh);
    const sd = src.data;
    const od = out.data;

    for (let y = 0; y < oh; y++) {
      const sy = Y[y];
      for (let x = 0; x < ow; x++) {
        const si = (sy * src.w + X[x]) * 4;
        const di = (y * ow + x) * 4;
        od[di] = sd[si];
        od[di + 1] = sd[si + 1];
        od[di + 2] = sd[si + 2];
        od[di + 3] = sd[si + 3];
      }
    }

    if (withEdge) {
      const snap = new Uint8ClampedArray(od);
      const isEmpty = (x, y) => x < 0 || x >= ow || y < 0 || y >= oh || snap[(y * ow + x) * 4 + 3] === 0;
      for (let y = 0; y < oh; y++) {
        for (let x = 0; x < ow; x++) {
          const i = (y * ow + x) * 4;
          if (snap[i + 3] && isCrowBody(snap[i], snap[i + 1], snap[i + 2])) {
            if (isEmpty(x + 1, y) || isEmpty(x - 1, y) || isEmpty(x, y + 1) || isEmpty(x, y - 1)) {
              od[i] = 11;
              od[i + 1] = 12;
              od[i + 2] = 18;
              od[i + 3] = 255;
            }
          }
        }
      }
    }

    g.putImageData(out, 0, 0);
    if (ck) sqCache.set(ck, cv);
    return cv;
  }

  const xformCache = new Map();
  function rotPIL(im, deg, key = '') {
    if (!im || deg === 0) return im;
    const ck = key ? `rot|${key}|${deg}` : '';
    if (ck && xformCache.has(ck)) return xformCache.get(ck);
    const src = readPixels(im);
    const sw = src.w, sh = src.h;
    const ow = deg === 180 ? sw : sh;
    const oh = deg === 180 ? sh : sw;
    const cv = document.createElement('canvas');
    cv.width = ow;
    cv.height = oh;
    const g = cv.getContext('2d');
    const out = g.createImageData(ow, oh);
    const sd = src.data, od = out.data;
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        let nx = x, ny = y;
        if (deg === 90) { nx = y; ny = sw - 1 - x; }
        else if (deg === 180) { nx = sw - 1 - x; ny = sh - 1 - y; }
        else if (deg === 270) { nx = sh - 1 - y; ny = x; }
        const si = (y * sw + x) * 4;
        const di = (ny * ow + nx) * 4;
        od[di] = sd[si]; od[di + 1] = sd[si + 1]; od[di + 2] = sd[si + 2]; od[di + 3] = sd[si + 3];
      }
    }
    g.putImageData(out, 0, 0);
    if (ck) xformCache.set(ck, cv);
    return cv;
  }

  function flipX(im, key = '') {
    if (!im) return im;
    const ck = key ? `flip|${key}` : '';
    if (ck && xformCache.has(ck)) return xformCache.get(ck);
    const cv = document.createElement('canvas');
    cv.width = im.width;
    cv.height = im.height;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.translate(im.width, 0);
    g.scale(-1, 1);
    g.drawImage(im, 0, 0);
    if (ck) xformCache.set(ck, cv);
    return cv;
  }

  function trinketCanvas(kind) {
    const ck = `tr|${kind}`;
    if (xformCache.has(ck)) return xformCache.get(ck);
    const art = Nest.trinkets?.ART?.[kind];
    if (!art) return null;
    const cv = document.createElement('canvas');
    cv.width = art.rows[0].length;
    cv.height = art.rows.length;
    drawRows(cv.getContext('2d'), art.rows, art.pal, 0, 0);
    xformCache.set(ck, cv);
    return cv;
  }

  function cropTopBbox(im, hCut) {
    const src = readPixels(im);
    let x0 = src.w, x1 = -1;
    for (let y = 0; y < hCut; y++) {
      for (let x = 0; x < src.w; x++) {
        if (src.data[(y * src.w + x) * 4 + 3]) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
        }
      }
    }
    if (x1 < x0) return [0, src.w];
    return [x0, x1 + 1];
  }

  function drawCake(ctx, im, key, X, B, dh, dw = 0, shear = 0) {
    if (!im) return B - 7;
    const topH = im.height - 2;
    const [bb0, bb2] = cropTopBbox(im, topH);
    const tw = bb2 - bb0;
    const topCk = `caketop|${key}|${bb0}|${bb2}|${topH}`;
    let topCv = xformCache.get(topCk);
    if (!topCv) {
      topCv = document.createElement('canvas');
      topCv.width = tw;
      topCv.height = topH;
      topCv.getContext('2d').drawImage(im, bb0, 0, tw, topH, 0, 0, tw, topH);
      xformCache.set(topCk, topCv);
    }
    const s = stageSquash(topCv, tw + dw, topH + dh, topCk, false);
    const rx = pyRound(X);
    ctx.drawImage(im, 0, topH, im.width, 2, rx, pyRound(B - 2), im.width, 2);
    const y = B - 2 - s.height;
    const ry = pyRound(y);
    const ox = pyRound(X + bb0 - Math.floor(dw / 2) - 1);
    for (let row = 0; row < s.height; row++) {
      const k = row < s.height * 0.55 ? shear : 0;
      ctx.drawImage(s, 0, row, s.width, 1, ox + 1 + k, ry + row, s.width, 1);
    }
    return y;
  }

  const SHOW_ENTRY = {
    gramo: { c: 0, f: 0, t: 0.4 },
    fishfood: { c: 0, f: 0, t: 0.35 },
    berry: { c: -3, f: 4, t: 0.55 },
    nut: { c: -3, f: 4, t: 0.55 },
    pudding: { c: -3, f: 4, t: 0.55 },
    lemoncake: { c: -3, f: 4, t: 0.55 },
    lemon_fish: { c: -3, f: 4, t: 0.55 },
    lemon_crow: { c: -3, f: 4, t: 0.55 },
    sequin: { c: -3, f: 4, t: 0.55 },
    pebble: { c: -3, f: 4, t: 0.55 },
    flower: { c: -3, f: 4, t: 0.55 },
  };

  function emo(ctx, n, who, dx = 0, dy = 0, ox = 0, oy = 0) {
    const m = Nest.img[`fx_${n}`];
    if (!m) return;
    const isCrow = who === 'crow';
    const cx = (isCrow ? 16.5 : 30) + dx;
    const top = isCrow ? 13 : 17;
    const hatOff = Nest.hats.get(isCrow ? Nest.crow : Nest.fish) ? 5 : 0;
    const rx = pyRound(cx + ox - m.width / 2);
    const rawY = pyRound(top + dy - m.height - 1 + oy - hatOff);
    put(ctx, m, rx, hatOff ? Math.max(0, rawY) : rawY);
  }

  function emoT(ctx, t, a, d, n, who, q, ox = 0) {
    if (t < a || t >= a + d) return;
    const bump = t < a + 0.06 ? 0 : t < a + 0.14 ? -1 : 0;
    const puff = q.img && q.img.includes('puff') ? 1 : 0;
    const stretch = Math.max(0, Math.ceil(-(q.sq || 0) * (who === 'crow' ? 14 : 11)));
    emo(ctx, n, who, q.dx || 0, (q.dy || 0) + bump - puff - stretch, ox);
  }

  const FAN_OFF = [[-7, -15, 0], [-4, -18, 1], [0, -20, 0], [4, -18, 1], [7, -15, 0]];
  const RING_OFF = [[-12, -5, 0], [-9, -9, 1], [-5, -12, 0], [0, -13, 1], [5, -12, 0], [9, -9, 1], [12, -5, 0]];
  const POP_FLASH = [[0, 0], [-3, 0], [3, 0], [0, -3], [0, 3]];
  const POP_FLASH_BIG = [...POP_FLASH, [-6, 0], [6, 0], [0, -6], [0, 6]];

  function pop(ctx, t, cx, cy, big = false) {
    if (t < 0 || t >= 0.75) return;
    const sg = Nest.img.fx_star_gold;
    const spl = Nest.img.fx_star_pale;
    if (t < 0.1) {
      for (const [dx, dy] of (big ? POP_FLASH_BIG : POP_FLASH)) {
        put(ctx, sg, cx - 1 + dx, cy - 1 + dy);
      }
      return;
    }
    const v = (t - 0.1) / 0.65;
    const e = 0.3 + 0.7 * (1 - (1 - v) ** 2.4);
    const g = pyRound(v * v * 2);
    for (const [dx, dy, pale] of (big ? RING_OFF : FAN_OFF)) {
      const x = cx + (dx === 0 ? 0 : Math.sign(dx) * Math.trunc(Math.abs(dx) * e + 0.5));
      const y = cy + pyRound(dy * e) + g;
      if (v > 0.84) {
        rows(ctx, ['*'], { '*': '#ffe9a8' }, x, y);
      } else {
        put(ctx, pale ? spl : sg, x - 1, y - 1);
      }
    }
  }

  const dustCache = new WeakMap();
  function dustPixels(im) {
    let list = dustCache.get(im);
    if (list) return list;
    const src = readPixels(im);
    const sd = src.data;
    list = [];
    for (let y = 0; y < src.h; y++) {
      for (let x = 0; x < src.w; x++) {
        const i = (y * src.w + x) * 4;
        if (sd[i + 3]) {
          list.push([x, y, `rgb(${sd[i]},${sd[i + 1]},${sd[i + 2]})`]);
        }
      }
    }
    dustCache.set(im, list);
    return list;
  }

  function dust(ctx, t, im, x0, y0) {
    if (!im || t < 0) return;
    const P = dustPixels(im);
    const n = P.length;
    if (!n) return;
    const H = Math.max(1, im.height - 1);
    const sg = Nest.img.fx_star_gold;
    const spl = Nest.img.fx_star_pale;
    let kn = 0;
    for (let j = 0; j < n; j++) {
      const [x, y, col] = P[j];
      const r = (z) => {
        const rv = Math.sin(j * 127.1 + z * 311.7) * 43758.5;
        return rv - Math.floor(rv);
      };
      const a = 0.1 + (y / H) * 0.42 + r(1) * 0.16;
      const life = 0.55 + r(2) * 0.55;
      const up = 6 + r(3) * 14;
      const side = (r(4) - 0.5) * 20;
      const ph = r(5) * 6.28;
      const keep = r(6) < Math.min(1, Math.max(10, n / 16) / n);
      const big = keep && kn % 5 === 1;
      if (keep) kn++;
      const q = t - a;
      if (q < 0) {
        rows(ctx, ['*'], { '*': q > -0.09 ? '#ffe9a8' : col }, x0 + x, y0 + y);
        continue;
      }
      if (!keep || q > life) continue;
      const v = q / life;
      const px = pyRound(x0 + x + side * v + Math.sin(ph + v * 5) * 0.8);
      const py = pyRound(y0 + y - up * (1 - (1 - v) ** 1.6));
      if (v > 0.55 && Math.trunc(q / 0.07 + ph) % 2) continue;
      if (big && v > 0.2 && v < 0.75) {
        put(ctx, ph > 3 ? sg : spl, px - 1, py - 1);
      } else {
        rows(ctx, ['*'], { '*': v < 0.45 ? '#ffd678' : '#fff2c8' }, px, py);
      }
    }
  }

  function flakeCanvas(colStr) {
    const ck = `flake|${colStr}`;
    if (xformCache.has(ck)) return xformCache.get(ck);
    const cv = document.createElement('canvas');
    cv.width = 2;
    cv.height = 1;
    rows(cv.getContext('2d'), [colStr], COL, 0, 0);
    xformCache.set(ck, cv);
    return cv;
  }

  const registry = {};
  function registerShow(id, factory) {
    registry[id] = factory;
  }

  function createShow(id, opts = null) {
    const fn = registry[id];
    if (!fn) return null;
    const built = fn(opts || {});
    if (built && !built.itemId) built.itemId = id;
    return built;
  }

  Nest.wardrobeShows = {
    TABS,
    ITEMS,
    ITEM_BY_ID,
    SHOW_ENTRY,
    tabItems,
    COL,
    pyRound,
    hop,
    damp,
    ez,
    chew,
    pk,
    dip,
    base,
    put,
    rows,
    heart,
    crumbs,
    emo,
    emoT,
    pop,
    dust,
    flakeCanvas,
    stageSquash,
    rotPIL,
    flipX,
    trinketCanvas,
    drawCake,
    registerShow,
    createShow,
  };
})();
