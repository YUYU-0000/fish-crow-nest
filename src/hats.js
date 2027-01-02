// 帽子资料登记表，本地保存与一比一像素贴图绘制。
(() => {
  const STORE_KEY = 'nest.hats';

  const CHAT = [
    '......oo........',
    '.....oYYo.......',
    '......ooRo......',
    '.......oRRo.....',
    '.......orRRo....',
    '......oYYYYYo...',
  ];
  const FHAT = [
    '........oo......',
    '.......oYYo.....',
    '......oRoo......',
    '.....oRRo.......',
    '....oRRro.......',
    '...oYYYYYo......',
  ];
  const FHAT_T = [
    '.......oo.......',
    '......oYYo......',
    '.....oRoo.......',
    '....oRRo........',
    '...oRRro........',
    '..oYYYYYo.......',
  ];
  const CHAT_M = CHAT.map((r) => [...r].reverse().join(''));
  const CHAT_AIR = [...CHAT, '.......ooooo....'];
  const FHAT_AIR = [...FHAT, '....ooooo.......'];

  const HATS = {
    santa: {
      id: 'santa',
      name: '圣诞帽',
      hasTip: true,
      crow: CHAT,
      crowPre: CHAT_M,
      crowAir: CHAT_AIR,
      fish: FHAT,
      fishTilt: FHAT_T,
      fishAir: FHAT_AIR,
      uiRows: CHAT_AIR,
      pal: {
        crow: { o: '#0B0C12', R: '#D8333A', r: '#A8222C', Y: '#FFFFFF', y: '#DDE3EC' },
        fish: { o: '#5A2A1E', R: '#D8333A', r: '#A8222C', Y: '#FFFFFF', y: '#DDE3EC' },
        ui:   { o: '#2A1A10', R: '#D8333A', r: '#A8222C', Y: '#FFFFFF', y: '#DDE3EC' },
      },
      exclusiveRim: ['santaSock'],
      exclusiveGround: [],
    },
  };

  const HAT_LIST = Object.values(HATS);

  // 把字符像素表转成离屏小画布并按需裁掉多余透明边。
  const cache = new Map();
  function makeCanvas(rows, pal, trim = false) {
    let x0 = rows[0].length, x1 = -1, y0 = rows.length, y1 = -1;
    if (trim) {
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          if (pal[row[x]]) {
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
        }
      });
    } else {
      x0 = 0; y0 = 0; x1 = rows[0].length - 1; y1 = rows.length - 1;
    }
    const w = Math.max(1, x1 - x0 + 1), h = Math.max(1, y1 - y0 + 1);
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const col = pal[rows[y][x]];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x - x0, y - y0, 1, 1);
      }
    }
    return cv;
  }

  function sprite(hatId, variant) {
    const h = HATS[hatId];
    if (!h) return null;
    const key = `${hatId}:${variant}`;
    if (cache.has(key)) return cache.get(key);
    let cv = null;
    if (variant === 'ui') cv = makeCanvas(h.uiRows || h.crowAir, h.pal.ui, true);
    else if (variant === 'crow') cv = makeCanvas(h.crow, h.pal.crow);
    else if (variant === 'crowPre') cv = makeCanvas(h.crowPre || h.crow, h.pal.crow);
    else if (variant === 'crowAir') cv = makeCanvas(h.crowAir || h.crow, h.pal.crow);
    else if (variant === 'fish') cv = makeCanvas(h.fish, h.pal.fish);
    else if (variant === 'fishTilt') cv = makeCanvas(h.fishTilt || h.fish, h.pal.fish);
    else if (variant === 'fishAir') cv = makeCanvas(h.fishAir || h.fish, h.pal.fish);
    cache.set(key, cv);
    return cv;
  }

  // 每个姿势对应的头顶偏移，确保帽子一比一贴紧头顶不飘也不歪。
  const POSE_OFF = {
    crow_peck:         { dx: 1, dy: -5 },
    crow_peck_sparkle: { dx: 1, dy: -5 },
    crow_lean:         { dx: 1, dy: -4 },
    crow_lean_open:    { dx: 1, dy: -4 },
    crow_bow:          { dx: 1, dy: -4 },
    crow_bow_shut:     { dx: 1, dy: -4 },
    crow_tilt:         { dx: 1, dy: -4 },
    crow_puzzled:      { dx: 1, dy: -4 },
    crow_preen:        { dx: 0, dy: -5, preen: true },
    crow_preen2:       { dx: 0, dy: -4, preen: true },
    crow_mid:          { dx: -1, dy: -5 },
    crow_tuck:         { dx: 0, dy: -3, preen: true },
    crow_snub:         { dx: 0, dy: -5, preen: true },
    crow_dip1:         { dx: 0, dy: -5 },
    crow_dip2:         { dx: 0, dy: -5 },
    crow_dip3:         { dx: 0, dy: -5 },
    crow_sit:          { dx: 0, dy: -5 },
    crow_sit_soft:     { dx: 0, dy: -5 },
    crow_sit_shut:     { dx: 0, dy: -5 },
    crow_rest:         { dx: 0, dy: -5 },
    crow_rest_shut:    { dx: 0, dy: -5 },
    fish_belly:        { hide: true },
  };
  const WALK_DX = [1, 1, 0, -1, -1];
  const HOP_OFF = {
    crow: [
      { dx: 0, dy: -2 }, { dx: 0, dy: -4 }, { dx: 0, dy: -3 },
      { dx: 0, dy: -4 }, { dx: 0, dy: -1 }, { dx: 0, dy: -3 },
    ],
    fish: [
      { dx: 0, dy: -1 }, { dx: -1, dy: -3 }, { dx: 0, dy: -2 },
      { dx: -1, dy: -3 }, { dx: 0, dy: 0 },  { dx: 0, dy: -2 },
    ],
  };

  function drawBlit(ctx, cv, ax, topY, dx, dy, flip) {
    if (!cv) return;
    const x = Math.round(ax);
    ctx.save();
    if (flip) {
      ctx.translate(x * 2, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(cv, Math.round(x - 8 + dx), Math.round(topY + dy));
    ctx.restore();
  }

  function drawPose(ctx, who, hatId, ax, topY, flip, imgName) {
    if (!hatId || !HATS[hatId]) return;
    const off = POSE_OFF[imgName] || { dx: 0, dy: -5 };
    if (off.hide) return;
    let variant = who.name === 'crow' ? 'crow' : 'fish';
    if (who.name === 'crow' && off.preen) variant = 'crowPre';
    if (who.name === 'fish' && who.hatTilt) variant = 'fishTilt';
    drawBlit(ctx, sprite(hatId, variant), ax, topY, off.dx, off.dy, flip);
  }

  const tempHidden = { crow: new Set(), fish: new Set() };
  function isTempHidden(who) {
    return !!who && !!tempHidden[who.name] && tempHidden[who.name].size > 0;
  }
  function setTempHidden(who, reason, on) {
    if (!who || !tempHidden[who.name] || !reason) return;
    if (on) tempHidden[who.name].add(reason);
    else tempHidden[who.name].delete(reason);
  }

  function topLift(who, imgName = null) {
    if (!who || !who.hat || !HATS[who.hat] || isTempHidden(who)) return 0;
    const off = POSE_OFF[imgName || who.imgName] || { dy: -5 };
    if (off.hide) return 0;
    return Math.max(0, -off.dy);
  }

  const isCrowSprite = (n) => n === 'crow' || n.startsWith('crow_');
  const isFishSprite = (n) => n === 'fish' || n.startsWith('fish_');
  const isHeartSprite = (n) => n === 'heart' || n === 'heart_small' || n === 'heart_dot' || n === 'px:f07a8e';
  const EMO_FX = new Set(['fx_exclaim', 'fx_question', 'fx_dots', 'fx_tilde', 'fx_sweat']);

  function findEmoOwner(fr, x, y, w, h, isBodyFn) {
    const ecx = x + w / 2;
    let best = null;
    let bestScore = Infinity;
    for (const c of fr) {
      if (!isCrowSprite(c[0]) && !isFishSprite(c[0]) && !(isBodyFn && isBodyFn(c[0]))) continue;
      const dx = Math.abs((c[1] + c[3] / 2) - ecx);
      const gap = c[2] - (y + h);
      if (dx > 14 || c[2] < y - 2 || gap > 16) continue;
      const score = dx + Math.max(0, gap) * 0.5;
      if (score < bestScore) { bestScore = score; best = c; }
    }
    return best;
  }

  function emoLift(fr, o, frameIdx, frames, isBodyFn = null, opts = null) {
    const [name, x, y, w, h] = o;
    const isH = isHeartSprite(name);
    if (!isH && !EMO_FX.has(name)) return 0;
    if (isH && opts?.skipHeart) return 0;
    const owner = findEmoOwner(fr, x, y, w, h, isBodyFn);
    if (!owner) return 0;
    const who = isCrowSprite(owner[0]) ? Nest.crow : isFishSprite(owner[0]) ? Nest.fish : null;
    if (!who) return 0;
    const lift = topLift(who, owner[0]);
    if (!lift) return 0;
    const hatTop = owner[2] - lift;
    if (isH) {
      let fi = frameIdx;
      let startY = y;
      let startH = h;
      let startOwner = owner;
      while (fi > 0 && frames) {
        const prevFr = frames[fi - 1];
        const ph = prevFr.find((p) => isHeartSprite(p[0]) && Math.abs(p[1] - x) <= 6);
        if (!ph) break;
        startY = ph[2];
        startH = ph[4];
        const po = findEmoOwner(prevFr, ph[1], ph[2], ph[3], ph[4], isBodyFn);
        if (po) startOwner = po;
        fi--;
      }
      const startGap = startOwner[2] - (startY + startH);
      return startGap <= 4 ? lift : Math.max(0, (y + h) - (hatTop - 2));
    }
    const bareGap = owner[2] - (y + h);
    return bareGap <= 3 ? lift : Math.max(0, (y + h) - (hatTop - 2));
  }

  function drawOnBody(ctx, who, ax, topY, flip, imgName) {
    if (isTempHidden(who)) return;
    drawPose(ctx, who, who && who.hat, ax, topY, flip, imgName);
  }

  function drawOnWalk(ctx, who, ax, topY, leanIdx, flip) {
    if (!who.hat || !HATS[who.hat] || isTempHidden(who)) return;
    const dx = WALK_DX[leanIdx] || 0;
    drawBlit(ctx, sprite(who.hat, 'crow'), ax, topY, dx, -5, flip);
  }

  function drawOnHop(ctx, who, ax, topY, frame, flip) {
    if (!who.hat || !HATS[who.hat] || isTempHidden(who)) return;
    const list = HOP_OFF[who.name];
    const off = (list && list[frame]) || { dx: 0, dy: -3 };
    const variant = who.name === 'fish' && who.hatTilt ? 'fishTilt' : who.name;
    drawBlit(ctx, sprite(who.hat, variant), ax, topY, off.dx, off.dy, flip);
  }

  function drawOnHeld(ctx, who, ax, handY, heldKind, flip) {
    if (!who.hat || !HATS[who.hat] || isTempHidden(who)) return;
    if (who.name === 'crow' && heldKind === 1) return;
    if (who.name === 'fish' && heldKind === 4) return;
    const dy = who.name === 'fish' && heldKind === 2 ? 1 : -3;
    const dx = who.name === 'crow' && heldKind === 4 ? 1 : 0;
    // 拎起图集朝向与平时相反，这里跟着反一次再套用抖动翻面。
    drawBlit(ctx, sprite(who.hat, who.name), ax, handY, dx, dy, !flip);
  }

  function drawAir(ctx, hatId, variant, x, y, flip = false) {
    const cv = sprite(hatId, variant);
    if (!cv) return;
    const rx = Math.round(x), ry = Math.round(y);
    if (!flip) {
      ctx.drawImage(cv, rx, ry);
      return;
    }
    ctx.save();
    ctx.translate(rx + cv.width, ry);
    ctx.scale(-1, 1);
    ctx.drawImage(cv, 0, 0);
    ctx.restore();
  }

  // 读写本地保存的帽子状态。
  const listeners = [];

  function save() {
    if (!Nest.crow || !Nest.fish) return;
    Nest.store.set(STORE_KEY, {
      crow: Nest.crow.hat || null,
      fish: Nest.fish.hat || null,
    });
  }

  function notify() {
    for (const fn of listeners) {
      try { fn(); } catch {}
    }
  }

  function load() {
    if (!Nest.crow || !Nest.fish) return;
    const raw = Nest.store.get(STORE_KEY, null);
    if (raw && typeof raw === 'object') {
      if (raw.crow && HATS[raw.crow]) Nest.crow.hat = raw.crow;
      if (raw.fish && HATS[raw.fish]) Nest.fish.hat = raw.fish;
    }
    notify();
  }

  function set(who, hatId, opts = {}) {
    if (!who) return;
    const next = hatId && HATS[hatId] ? hatId : null;
    who.hat = next;
    who.hatTilt = false;
    if (opts.save !== false) save();
    notify();
  }

  function get(who) {
    return (who && who.hat && HATS[who.hat]) ? who.hat : null;
  }

  function onChange(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  Nest.HATS = HATS;
  Nest.HAT_LIST = HAT_LIST;
  Nest.hats = {
    get, set, load, save, onChange, setTempHidden, isTempHidden,
    sprite, drawPose, drawOnBody, drawOnWalk, drawOnHop, drawOnHeld, drawAir, topLift, emoLift,
  };
})();
