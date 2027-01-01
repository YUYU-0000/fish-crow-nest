// 节日彩蛋收藏册与跨年烟花演播，支持每年十二月三十一日零点自动播放和收藏册重看。
(() => {
  const { clamp } = Nest;
  const ui = Nest.ui;
  const $ = (id) => document.getElementById(id);

  const bEgg = $('bEgg');
  const panel = $('egg');
  const eCount = $('eCount');
  const ePreview = $('ePreview');
  const eTitle = $('eTitle');
  const eIcon = $('eIcon');
  const eDate = $('eDate');
  const eDesc = $('eDesc');
  const ePlay = $('ePlay');
  const ePrev = $('ePrev');
  const ePage = $('ePage');
  const eNext = $('eNext');

  const STORE_KEY = 'nest.eggs';
  const ICON_PAL = { o: '#2a1a10', F: '#f6e7d2', S: '#ffcf4a' };
  const LOCKED_ICON = [
    '..ooooo..',
    '.oo...oo.',
    '.o.....o.',
    '.....oo..',
    '....oo...',
    '....o....',
    '.........',
    '....o....',
    '.........',
  ];
  const NEWYEAR_ICON = [
    '....o....',
    '.o..S..o.',
    '..oSFSo..',
    '..SFFFS..',
    'oSFFSFFSo',
    '..SFFFS..',
    '..oSFSo..',
    '.o..S..o.',
    '....o....',
  ];
  const BIG_Q = [
    '.xxx.',
    'x...x',
    '...xx',
    '..xx.',
    '..x..',
    '.....',
    '..x..',
  ];

  // 跨年彩蛋烟花队列，颜色和压扁弹簧节拍与画稿保持一致。
  const NY_DUR = 11.6;
  const NY_SHOTS = [
    [1.0, 19, 14, '#FFCF4A', 'big'],
    [2.7, 29, 19, '#8FD2F5', 'n'],
    [4.3, 17, 13, '#FFCF4A', 'n'],
    [4.6, 27, 12, '#F07A8E', 'n'],
    [4.9, 22, 20, '#8FD2F5', 'n'],
    [5.2, 31, 18, '#9BE07A', 'n'],
    [8.0, 20, 15, '#F07A8E', 'heart'],
  ];
  const NY_HEART = [
    '.xx.xx.',
    'x..x..x',
    'x.....x',
    '.x...x.',
    '..x.x..',
    '...x...',
  ];
  const NY_KF = [
    [1.7, 0.24], [4.6, 0.2], [5.02, 0.18], [5.44, 0.18],
    [5.86, 0.18], [6.28, 0.18], [6.7, 0.16], [7.5, 0.18], [8.2, 0.14],
  ];
  const NY_KC = [
    [1.5, -0.18], [3.4, 0.14], [7.5, 0.14],
  ];

  const EGGS = [
    {
      id: 'newyear',
      title: '跨年',
      date: '12 月 31 日 零点',
      desc: '第一朵太响，她往我身后躲。\n最后一朵是爱心。',
      dur: NY_DUR,
      crop: { x: 9, y: 8, w: 54, h: 70 },
      icon: NEWYEAR_ICON,
      matchAuto: (d) => d.getMonth() === 11 && d.getDate() === 31 && d.getHours() === 0,
    },
  ];

  const saved = Nest.store.get(STORE_KEY, null);
  const store = {
    unlocked: (saved && typeof saved.unlocked === 'object' && saved.unlocked) || {},
    autoPlayed: (saved && typeof saved.autoPlayed === 'object' && saved.autoPlayed) || {},
  };
  const saveStore = () => Nest.store.set(STORE_KEY, store);
  const isUnlocked = (id) => !!store.unlocked[id];

  // 预计算夜窗天空像素遮罩，蓝通道比红高十以上且偏暗才画烟花，自然避开窗框和月亮。
  const sceneCv = document.createElement('canvas');
  sceneCv.width = 120;
  sceneCv.height = 90;
  const sceneCtx = sceneCv.getContext('2d', { alpha: false });
  sceneCtx.imageSmoothingEnabled = false;
  let skyMask = null;

  function ensureSkyMask() {
    if (skyMask) return true;
    const bg = Nest.img && Nest.img.room_night_open_off;
    if (!bg) return false;
    sceneCtx.drawImage(bg, 0, 0);
    const data = sceneCtx.getImageData(0, 0, 120, 90).data;
    skyMask = new Uint8Array(120 * 90);
    for (let y = 9; y <= 26; y++) {
      for (let x = 13; x <= 37; x++) {
        const i = (y * 120 + x) * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        if (b >= r + 10 && r + g + b < 160) skyMask[y * 120 + x] = 1;
      }
    }
    return true;
  }

  function makeRunner(id, loop) {
    return {
      id,
      loop,
      t: 0,
      sf: { sq: 0, v: 0 },
      sc: { sq: 0, v: 0 },
      fi: 0,
      ci: 0,
    };
  }

  function stepSpring4(sp, dt) {
    const h = dt / 4;
    for (let k = 0; k < 4; k++) {
      const a = -320 * sp.sq - 13 * sp.v;
      sp.v += a * h;
      sp.sq += sp.v * h;
    }
  }

  function stepRunner(r, dt) {
    if (!r) return false;
    let rem = Math.max(0, dt);
    while (rem > 0) {
      const step = Math.min(0.05, rem);
      rem -= step;
      const nextT = r.t + step;
      while (r.fi < NY_KF.length && NY_KF[r.fi][0] <= nextT) {
        r.sf.sq = NY_KF[r.fi][1];
        r.sf.v = 0;
        r.fi++;
      }
      while (r.ci < NY_KC.length && NY_KC[r.ci][0] <= nextT) {
        r.sc.sq = NY_KC[r.ci][1];
        r.sc.v = 0;
        r.ci++;
      }
      stepSpring4(r.sf, step);
      stepSpring4(r.sc, step);
      r.t = nextT;
      if (r.t >= NY_DUR) {
        if (!r.loop) return true;
        r.t = 0;
        r.sf.sq = r.sf.v = 0;
        r.sc.sq = r.sc.v = 0;
        r.fi = 0;
        r.ci = 0;
      }
    }
    return false;
  }

  function putSky(ctx, x, y, col, a) {
    const rx = Math.round(x), ry = Math.round(y);
    if (rx < 13 || rx > 37 || ry < 9 || ry > 26 || a <= 0) return;
    if (!skyMask[ry * 120 + rx]) return;
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.fillStyle = col;
    ctx.fillRect(rx, ry, 1, 1);
  }

  function drawRocket(ctx, t, x, y0, y1, dur, col) {
    if (t < 0 || t >= dur) return;
    const y = y0 + (y1 - y0) * (t / dur);
    putSky(ctx, x, y, col, 1);
    putSky(ctx, x, y + 1, col, 0.5);
  }

  function drawBurst(ctx, t, cx, cy, col, core = '#FFFFFF', r = 4, n = 8) {
    if (t < 0 || t > 1.5) return;
    const grow = Math.min(1, t / 0.25);
    const fade = t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.9);
    const drop = t < 0.6 ? 0 : (t - 0.6) * 1.6;
    for (let k = 0; k < n; k++) {
      const ang = (2 * Math.PI * k) / n;
      putSky(ctx, cx + Math.cos(ang) * r * grow, cy + Math.sin(ang) * r * grow + drop, col, fade);
      if (k % 2 === 0) {
        putSky(ctx, cx + Math.cos(ang) * (r - 2) * grow, cy + Math.sin(ang) * (r - 2) * grow + drop, core, fade * 0.9);
      }
    }
    if (t < 0.3) putSky(ctx, cx, cy, core, 1);
  }

  function drawHeartFw(ctx, t, cx, cy, col) {
    if (t < 0 || t > 2.2) return;
    const fade = t < 1.2 ? 1 : Math.max(0, 1 - (t - 1.2) / 1.0);
    const drop = t < 1.2 ? 0 : (t - 1.2) * 1.2;
    if (t < 0.15) { putSky(ctx, cx, cy, '#FFFFFF', 1); return; }
    for (let y = 0; y < NY_HEART.length; y++) {
      const row = NY_HEART[y];
      for (let x = 0; x < row.length; x++) {
        if (row[x] === 'x') putSky(ctx, cx - 3 + x, cy - 3 + y + drop, col, fade);
      }
    }
  }

  function drawSquashedSpr(ctx, name, x, bottomY, flip, sq) {
    const im = Nest.img && Nest.img[name];
    if (!im) return;
    const dw = Math.max(1, Math.round(im.width * (1 + sq * 0.8)));
    const dh = Math.max(1, Math.round(im.height * (1 - sq)));
    const sqIm = Nest.squash(im, dw, dh, name);
    const dx = Math.round(x - Math.floor((sqIm.width - im.width) / 2));
    const dy = Math.round(bottomY - sqIm.height);
    ctx.save();
    if (flip) {
      ctx.translate(dx * 2 + sqIm.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(sqIm, dx, dy);
    ctx.restore();
  }

  // 把跨年彩蛋的一帧画到百二十乘九十离屏画布，大屋播放与收藏册小窗共用。
  function renderNewYearScene(r) {
    const bg = Nest.img && Nest.img.room_night_open_off;
    if (!bg || !ensureSkyMask()) return false;
    const t = r.t;
    sceneCtx.globalAlpha = 1;
    sceneCtx.drawImage(bg, 0, 0);

    const flashes = [];
    for (const [t0, x, y, col, kind] of NY_SHOTS) {
      drawRocket(sceneCtx, t - t0, x, 26, y, 0.4, '#FFFFFF');
      const tb = t - t0 - 0.4;
      if (kind === 'heart') drawHeartFw(sceneCtx, tb, x, y, col);
      else if (kind === 'big') {
        drawBurst(sceneCtx, tb, x, y, col, '#FFFFFF', 5, 10);
        drawBurst(sceneCtx, tb - 0.12, x, y, '#FFFFFF', '#FFFFFF', 3, 6);
      } else {
        drawBurst(sceneCtx, tb, x, y, col);
      }
      if (tb >= 0) {
        const a = (kind === 'big' ? 0.24 : 0.15) * Math.max(0, 1 - tb / 0.5);
        if (a > 0.005) flashes.push([col, a]);
      }
    }
    for (const [col, a] of flashes) {
      sceneCtx.globalAlpha = a;
      sceneCtx.fillStyle = col;
      sceneCtx.fillRect(0, 0, 120, 90);
    }
    sceneCtx.globalAlpha = 1;

    // 小鱼按画稿节拍躲到乌鸦身后，探头，蹦着看烟花，再凑过去蹭乌鸦。
    let fx = 27, fdy = 0, fflip = false, fimg = 'fish';
    if (t < 1.4) {
      fimg = t > 0.3 ? 'fish_happy' : 'fish';
      fx = 27 + (t > 0.3 && t < 1.0 ? Math.floor(t / 0.12) % 2 : 0);
    } else if (t < 1.7) {
      fimg = 'fish_stunned';
      fdy = -Math.round(Math.sin(((t - 1.4) / 0.3) * Math.PI) * 3);
    } else if (t < 1.85) {
      const k = (t - 1.7) / 0.15;
      fimg = 'fish_stunned'; fflip = true; fx = 27; fdy = -Math.round(k * 3);
    } else if (t < 2.25) {
      const k = (t - 1.85) / 0.4;
      fimg = 'fish_stunned'; fflip = true; fx = 27 + Math.round(k * 22); fdy = -3;
    } else if (t < 3.1) {
      fimg = 'fish_stunned'; fx = 49; fdy = -3;
    } else if (t < 3.5) {
      fimg = 'fish'; fx = 49 - Math.round(((t - 3.1) / 0.4) * 11); fdy = -3;
    } else if (t < 3.9) {
      fimg = 'fish_delight'; fx = 38; fdy = -3;
    } else if (t < 4.4) {
      const k = (t - 3.9) / 0.5;
      fimg = 'fish_happy'; fx = 38 - Math.round(k * 9); fdy = -3;
    } else if (t < 4.6) {
      const k = (t - 4.4) / 0.2;
      fimg = 'fish_happy'; fx = 29; fdy = -3 + Math.round(k * 3);
    } else if (t < 6.3) {
      fimg = 'fish_happy'; fx = 29;
      const k = ((t - 4.6) % 0.42) / 0.42;
      fdy = -Math.round(Math.sin(k * Math.PI) * 4);
    } else if (t < 6.7) {
      fimg = 'fish'; fflip = true; fx = 29 + Math.round(((t - 6.3) / 0.4) * 2);
    } else if (t < 7.5) {
      fimg = 'fish_push'; fflip = true; fx = Math.floor((t - 6.7) / 0.22) % 2 === 0 ? 31 : 30;
    } else if (t < 8.2) {
      fimg = 'fish_delight'; fflip = true; fx = 31;
    } else {
      fimg = 'fish_happy'; fx = 29;
    }

    // 乌鸦站在窗边鼓毛护着小鱼，看它蹦完啄它脑门冒爱心，再并排看爱心烟花。
    let cimg = 'crow', cx = 44;
    if (t >= 0.6 && t < 0.72) cimg = 'crow_shut';
    if (t >= 1.5 && t < 3.4) { cimg = 'crow_puff'; cx = 43; }
    else if (t >= 3.4 && t < 4.4) cimg = 'crow';
    else if (t >= 4.4 && t < 6.6) cimg = 'crow_soft';
    else if (t >= 6.6 && t < 7.5) cimg = 'crow_shut';
    else if (t >= 7.5 && t < 7.9) { cimg = 'crow_peck'; cx = 43; }
    else if (t >= 7.9 && t < 8.3) cimg = 'crow_shut';
    else if (t >= 8.3) cimg = 'crow_soft';

    const behind = fdy <= -2 && t >= 1.7 && t < 4.6;
    if (behind) {
      drawSquashedSpr(sceneCtx, fimg, fx, 73 + fdy, fflip, r.sf.sq);
      drawSquashedSpr(sceneCtx, cimg, cx, 72, true, r.sc.sq);
    } else {
      drawSquashedSpr(sceneCtx, cimg, cx, 72, true, r.sc.sq);
      drawSquashedSpr(sceneCtx, fimg, fx, 73 + fdy, fflip, r.sf.sq);
    }

    if (t >= 7.6 && t < 8.6) {
      const k = (t - 7.6) / 1.0;
      sceneCtx.globalAlpha = Math.max(0, 1 - Math.max(0, k - 0.5) / 0.5);
      Nest.fx.miniHeart(sceneCtx, 44, 58 - Math.round(k * 4));
    }
    if (t >= 8.8 && t < 10.6) {
      const k = (t - 8.8) / 1.8;
      sceneCtx.globalAlpha = Math.max(0, 1 - Math.max(0, k - 0.6) / 0.4);
      Nest.fx.miniHeart(sceneCtx, 48, 57 - Math.round(k * 4));
    }
    sceneCtx.globalAlpha = 1;
    return true;
  }

  let page = 0;
  let roomShow = null;
  let fadeOut = 0;
  let fadeSnap = null;
  let albumRunner = null;
  let lastAlbumClock = -1;
  let autoCheckAcc = 0;
  const FADE_SEC = 0.25;
  const isPreview = new URLSearchParams(location.search).has('preview');

  function drawLockedPreview(g) {
    g.fillStyle = '#19120d';
    g.fillRect(0, 0, ePreview.width, ePreview.height);
    g.fillStyle = '#6f4f38';
    BIG_Q.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        if (row[c] === 'x') g.fillRect(19 + c * 3, 24 + r * 3, 3, 3);
      }
    });
  }

  function renderAlbumDom() {
    const egg = EGGS[page];
    if (!egg) return;
    const got = EGGS.filter((e) => isUnlocked(e.id)).length;
    ui.setTag(eCount, `收藏 ${got}/${EGGS.length}`, 'dim');

    const unlocked = isUnlocked(egg.id);
    eTitle.textContent = unlocked ? egg.title : '？？？';
    eTitle.className = 'eTitle' + (unlocked ? '' : ' locked');
    eDate.textContent = egg.date;
    eDesc.textContent = unlocked ? egg.desc : '还没到日子。\n到那天会自己出来。';
    eDesc.className = 'eDesc' + (unlocked ? '' : ' locked');
    ePlay.textContent = unlocked ? '再看一遍' : '偷偷先看';
    ePage.textContent = `第 ${page + 1} 页`;
    ePrev.disabled = page === 0;
    eNext.disabled = page >= EGGS.length - 1;

    if (eIcon) {
      const ig = eIcon.getContext('2d');
      ig.clearRect(0, 0, eIcon.width, eIcon.height);
      Nest.drawRows(ig, unlocked ? egg.icon : LOCKED_ICON, ICON_PAL, 0, 0);
    }
    if (unlocked) {
      if (!albumRunner || albumRunner.id !== egg.id) albumRunner = makeRunner(egg.id, true);
    } else {
      albumRunner = null;
      if (ePreview) drawLockedPreview(ePreview.getContext('2d'));
    }
    lastAlbumClock = Nest.clock || 0;
    ui.refreshTip();
  }

  function unlock(id) {
    if (!id || store.unlocked[id]) return;
    store.unlocked[id] = true;
    saveStore();
    if (!panel.hidden) renderAlbumDom();
  }

  function play(id = 'newyear') {
    const egg = EGGS.find((e) => e.id === id);
    if (!egg) return false;
    unlock(egg.id);
    fadeOut = 0;
    roomShow = makeRunner(egg.id, false);
    return true;
  }

  function checkAutoPlay(nowDate = new Date()) {
    if (roomShow || fadeOut > 0 || Nest.hand?.holding || Nest.updateLetter?.isActive?.()) return false;
    for (const egg of EGGS) {
      if (!egg.matchAuto(nowDate)) continue;
      const year = nowDate.getFullYear();
      if (store.autoPlayed[egg.id] === year) continue;
      store.autoPlayed[egg.id] = year;
      store.unlocked[egg.id] = true;
      saveStore();
      ui.closePanels();
      fadeOut = 0;
      roomShow = makeRunner(egg.id, false);
      return true;
    }
    return false;
  }

  function update(dt) {
    if (roomShow) {
      const done = stepRunner(roomShow, dt);
      if (done) {
        roomShow.t = NY_DUR - 0.001;
        fadeSnap = roomShow;
        fadeOut = FADE_SEC;
        roomShow = null;
        Nest.spendEnergy?.([Nest.crow, Nest.fish], 1);
      }
    } else if (fadeOut > 0) {
      fadeOut = Math.max(0, fadeOut - Math.max(0, dt));
      if (fadeOut <= 0) fadeSnap = null;
    }
    if (!isPreview && !roomShow && fadeOut <= 0) {
      autoCheckAcc += dt;
      if (autoCheckAcc >= 5) {
        autoCheckAcc = 0;
        checkAutoPlay();
      }
    }
  }

  function drawRoom(ctx) {
    if (roomShow) {
      if (!renderNewYearScene(roomShow)) return false;
      const alpha = clamp(roomShow.t / FADE_SEC, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(sceneCv, 0, 0);
      ctx.restore();
      return alpha >= 1;
    }
    if (fadeOut > 0 && fadeSnap && renderNewYearScene(fadeSnap)) {
      ctx.save();
      ctx.globalAlpha = clamp(fadeOut / FADE_SEC, 0, 1);
      ctx.drawImage(sceneCv, 0, 0);
      ctx.restore();
    }
    return false;
  }

  function drawAlbum() {
    if (panel.hidden || !ePreview) return;
    const egg = EGGS[page];
    if (!egg) return;
    const pg = ePreview.getContext('2d');
    pg.imageSmoothingEnabled = false;
    if (!isUnlocked(egg.id)) {
      drawLockedPreview(pg);
      return;
    }
    if (!albumRunner || albumRunner.id !== egg.id) albumRunner = makeRunner(egg.id, true);
    const now = Nest.clock || 0;
    const dt = lastAlbumClock < 0 ? 0 : Math.min(0.1, Math.max(0, now - lastAlbumClock));
    lastAlbumClock = now;
    if (dt > 0) stepRunner(albumRunner, dt);
    if (renderNewYearScene(albumRunner)) {
      const { x, y, w, h } = egg.crop;
      pg.drawImage(sceneCv, x, y, w, h, 0, 0, ePreview.width, ePreview.height);
    }
  }

  ui.registerGroup(bEgg, [panel], (except) => {
    if (except !== panel) lastAlbumClock = -1;
  });

  ui.registerTips({
    eHeadRow: '过节的小彩蛋都在这，等不及就直接点先看。',
    ePlay: () => {
      const egg = EGGS[page];
      return egg && isUnlocked(egg.id) ? '回屋里重放一遍。' : '不等到日子，现在就放一遍。';
    },
    ePrev: '上一页。',
    eNext: '下一页。',
  });

  bEgg.onclick = () => {
    if (!ui.toggleHome(panel)) return;
    const noteEl = $('note');
    if (noteEl) noteEl.hidden = true;
    renderAlbumDom();
    drawAlbum();
  };
  ePrev.onclick = () => { if (page > 0) { page--; renderAlbumDom(); drawAlbum(); } };
  eNext.onclick = () => { if (page + 1 < EGGS.length) { page++; renderAlbumDom(); drawAlbum(); } };
  ePlay.onclick = () => {
    const egg = EGGS[page];
    if (!egg) return;
    unlock(egg.id);
    ui.closePanels();
    play(egg.id);
  };

  Nest.eggs = {
    list: () => EGGS,
    isUnlocked,
    unlock,
    play,
    stop: () => { roomShow = null; fadeOut = 0; fadeSnap = null; },
    isPlaying: () => !!roomShow,
    isOpaque: () => !!roomShow && roomShow.t >= FADE_SEC,
    isFading: () => fadeOut > 0,
    checkAutoPlay,
    update,
    drawRoom,
    drawAlbum,
    renderAlbumDom,
  };
})();
