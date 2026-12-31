// 衣柜红丝绒聚光小舞台渲染，弹簧 Q 弹物理与两只的进场打招呼，点击，戴摘帽动画。
(() => {
  const { clamp } = Nest;
  const SW = 46, SH = 31;

  const panel = document.getElementById('wardrobe');
  const stageBox = document.getElementById('wStageBox');
  const stageCvs = document.getElementById('wStage');
  const sctx = stageCvs.getContext('2d');
  sctx.imageSmoothingEnabled = false;

  const stageAnim = { crow: null, fish: null };
  const stageSpring = {
    crow: { sq: 0, sqv: 0 },
    fish: { sq: 0, sqv: 0 },
  };
  let lastStageClock = 0;
  let dragFrom = null;
  let hoverTarget = null;

  const MOTES = [
    { x: 17, y: 8, ph: 0.2, col: '#FFF8D7' },
    { x: 28, y: 8, ph: 2.1, col: '#FFECAF' },
    { x: 23, y: 11, ph: 4.0, col: '#FFF8D7' },
  ];
  const SIGH_ROWS = ['.oo.', 'oooo', '.oo.'];

  // 预渲染红丝绒聚光舞台底图，与两只共用同一套像素格。
  const stageBg = document.createElement('canvas');
  stageBg.width = SW;
  stageBg.height = SH;

  (function buildStageBg() {
    const g = stageBg.getContext('2d');
    const im = g.createImageData(SW, SH);
    const d = im.data;
    const FLOOR_Y = 23, APRON_Y = 29, CX = 22.5;
    const mix = (c1, c2, a) => {
      const k = clamp(a, 0, 1);
      return [
        Math.round(c1[0] * (1 - k) + c2[0] * k),
        Math.round(c1[1] * (1 - k) + c2[1] * k),
        Math.round(c1[2] * (1 - k) + c2[2] * k),
      ];
    };
    const setPx = (x, y, rgb) => {
      const i = (y * SW + x) * 4;
      d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255;
    };

    for (let y = 0; y < SH; y++) {
      for (let x = 0; x < SW; x++) {
        let col;
        if (y < FLOOR_Y) {
          const fold = 0.5 + 0.5 * Math.sin(x * 1.15);
          col = mix([0x38, 0x0b, 0x12], [0x64, 0x14, 0x1e], fold);
          if (y < 6) col = mix(col, [0x14, 0x0a, 0x0c], 0.35 * (1 - y / 6));
          if (y === FLOOR_Y - 1) col = [0x24, 0x14, 0x10];
          const dx = (x - CX) / 15.5, dy = (y - 14.5) / 13.0;
          const d2 = dx * dx + dy * dy;
          if (d2 < 1) col = mix(col, [255, 195, 125], 0.45 * Math.pow(1 - d2, 0.75));
          const edge = Math.min(x, SW - 1 - x);
          if (edge < 3) col = mix(col, [0x1a, 0x05, 0x08], 0.55 - edge * 0.16);
        } else if (y < APRON_Y) {
          if (y === FLOOR_Y) col = [0x5a, 0x39, 0x26];
          else if (y === 26) col = [0x52, 0x33, 0x21];
          else if (y === APRON_Y - 1) col = [0x7a, 0x52, 0x35];
          else col = [0x63, 0x40, 0x2a];
          const ex = (x - CX) / 16.5, ey = (y - 26.2) / 2.6;
          const d2 = ex * ex + ey * ey;
          if (d2 <= 1) {
            const a = d2 <= 0.45 ? 0.62 : (d2 <= 0.78 ? 0.38 : 0.18);
            col = mix(col, [255, 240, 186], a);
          }
        } else {
          col = y === APRON_Y ? [0x3c, 0x23, 0x17] : [0x2c, 0x19, 0x10];
        }
        if (y === 26 && x >= 9 && x <= 18) col = mix(col, [42, 24, 16], 0.32);
        if (y === 27 && x >= 27 && x <= 36) col = mix(col, [42, 24, 16], 0.32);
        setPx(x, y, col);
      }
    }
    g.putImageData(im, 0, 0);
  })();

  function kickSpring(who, sq, sqv = 0) {
    const sp = stageSpring[who.name];
    if (!sp) return;
    sp.sq = sq;
    sp.sqv = sqv;
  }

  function pushBubbleTrail(out, t, startT, baseY) {
    const specs = [
      [startT, 23, false],
      [startT + 0.24, 22, true],
      [startT + 0.48, 23, false],
    ];
    for (const [d0, x0, big] of specs) {
      const bt = t - d0;
      if (bt < 0 || bt >= 0.9) continue;
      const k = bt / 0.9;
      out.push({ x: x0 - Math.round(k), y: baseY - Math.round(k * 10), big, a: Math.max(0, 1 - Math.max(0, k - 0.6) / 0.4) });
    }
  }

  function playAnim(who, kind, hatId = null, dropDy = -6) {
    if (!who) return;
    const isCrow = who === Nest.crow;
    let dur = 1.6;
    if (kind === 'wear') dur = isCrow ? 2.9 : 2.7;
    else if (kind === 'remove') dur = 0.75;
    else if (kind === 'poke') dur = 2.0;
    else if (kind === 'greet') dur = isCrow ? 1.85 : 1.65;

    const clampedDrop = clamp(Math.round(typeof dropDy === 'number' ? dropDy : -6), -12, -6);
    stageAnim[who.name] = { kind, hatId, dropDy: clampedDrop, start: Nest.clock || 0, dur, landed: false, bounce2: false };
    if (kind === 'poke') kickSpring(who, isCrow ? 0.24 : -0.14, 0);
    else if (kind === 'remove') kickSpring(who, -0.16, 2.2);
    else if (kind === 'greet' && !isCrow) kickSpring(who, 0.14, 0);
  }

  function reset() {
    stageAnim.crow = stageAnim.fish = null;
    stageSpring.crow.sq = stageSpring.crow.sqv = 0;
    stageSpring.fish.sq = stageSpring.fish.sqv = 0;
    dragFrom = null;
    hoverTarget = null;
  }

  function clearStaleWear() {
    for (const who of [Nest.crow, Nest.fish]) {
      const a = who && stageAnim[who.name];
      if (a && a.kind === 'wear' && Nest.hats.get(who) !== a.hatId) stageAnim[who.name] = null;
    }
  }

  function evalActor(who, now) {
    const isCrow = who === Nest.crow;
    const anim = stageAnim[who.name];
    let imgName = isCrow ? 'crow' : 'fish';
    let dx = 0, dy = 0, flip = false, blush = false, heart = null, sigh = null, dropHat = null;
    const bubbles = [];

    if (anim) {
      const t = now - anim.start;
      if (t >= anim.dur) {
        stageAnim[who.name] = null;
      } else if (anim.kind === 'wear') {
        const startDy = anim.dropDy || -6;
        if (t < 0.24) {
          const k = t / 0.24;
          dropHat = { hatId: anim.hatId, dy: Math.round((1 - k * k) * startDy) };
        } else if (isCrow) {
          if (!anim.landed) { anim.landed = true; kickSpring(who, 0.22, 0); }
          if (t < 0.42) imgName = 'crow_shut';
          else if (t < 0.68) imgName = t > 0.52 && t < 0.62 ? 'crow_shut' : 'crow';
          else if (t < 1.35) { imgName = 'crow_shut'; dx = Math.floor((t - 0.68) / 0.09) % 2 === 0 ? 1 : -1; }
          else if (t < 1.95) { const k = (t - 1.35) / 0.6; sigh = { x: 21 + Math.round(k * 3), y: 16 - Math.round(k * 2), a: 1 - k }; }
          else blush = true;
        } else {
          if (!anim.landed) { anim.landed = true; kickSpring(who, 0.24, 0); }
          if (t < 0.55) imgName = 'fish_push';
          else if (t < 0.9) { imgName = 'fish_happy'; dy = -Math.round(Math.sin(((t - 0.55) / 0.35) * Math.PI) * 4); }
          else if (t < 1.2) {
            if (!anim.bounce2) { anim.bounce2 = true; kickSpring(who, 0.18, 0); }
            imgName = 'fish_happy';
            dy = -Math.round(Math.sin(((t - 0.9) / 0.3) * Math.PI) * 2);
          } else {
            imgName = 'fish_happy';
            const k = Math.min(1, (t - 1.2) / 1.3);
            heart = { x: 30, y: 10 - Math.round(k * 5), a: Math.max(0, 1 - Math.max(0, k - 0.45) / 0.55) };
          }
        }
      } else if (anim.kind === 'remove') {
        imgName = isCrow ? 'crow_puzzled' : 'fish_stunned';
        if (t < 0.25) dy = -Math.round(Math.sin((t / 0.25) * Math.PI));
      } else if (anim.kind === 'greet') {
        if (isCrow) {
          // 乌鸦本来转头理毛，听见动静立刻转回正身愣半拍，轻点头后偷偷脸红。
          if (t < 0.18) imgName = 'crow_preen';
          else if (t < 0.34) imgName = 'crow_preen2';
          else if (t < 0.44) imgName = 'crow_mid';
          else if (t < 0.68) {
            if (!anim.landed) { anim.landed = true; kickSpring(who, -0.14, 0); }
            if (t < 0.56) dy = -1;
          } else if (t < 0.96) {
            if (!anim.bounce2) { anim.bounce2 = true; kickSpring(who, 0.16, 0); }
            imgName = 'crow_lean';
            dy = 1;
          } else imgName = 'crow_soft';
        } else {
          // 小鱼先亮眼发现你，再欢快连蹦两下吐一串泡泡。
          if (t < 0.32) imgName = 'fish_delight';
          else if (t < 0.72) {
            imgName = 'fish_happy';
            dy = -Math.round(Math.sin(((t - 0.32) / 0.4) * Math.PI) * 4);
          } else {
            if (!anim.landed) { anim.landed = true; kickSpring(who, 0.24, 0); }
            imgName = 'fish_happy';
            if (t >= 0.86 && t < 1.14) dy = -Math.round(Math.sin(((t - 0.86) / 0.28) * Math.PI) * 2);
            else if (t >= 1.14 && !anim.bounce2) { anim.bounce2 = true; kickSpring(who, 0.14, 0); }
            pushBubbleTrail(bubbles, t, 0.62, 21);
          }
        }
      } else if (anim.kind === 'poke') {
        if (isCrow) {
          // 照小屋点击乌鸦动画，先 Q 弹压扁回弹，歪头冒爱心再回正。
          if (t >= 0.1 && t < 1.4) {
            imgName = 'crow_tilt';
            const k = Math.min(1, (t - 0.1) / 1.25);
            heart = { x: 12, y: 6 - Math.round(k * 5), a: Math.max(0, 1 - k) };
          }
        } else {
          // 照小屋点击小鱼动画，原地高蹦快速左右转圈，落地 Q 弹回弹并吐一串泡。
          if (t < 0.6) {
            flip = Math.floor(t * 10) % 2 === 1;
            dy = -Math.round(Math.sin((t / 0.6) * Math.PI) * 5);
          } else {
            if (!anim.landed) { anim.landed = true; kickSpring(who, 0.26, 0); }
            imgName = 'fish_happy';
            pushBubbleTrail(bubbles, t, 0.66, 22);
          }
        }
      }
    } else if (hoverTarget === who) {
      if (isCrow) imgName = 'crow_tilt';
      else { imgName = 'fish_stunned'; dy = Math.floor(now * 6) % 2 === 0 ? -1 : 0; }
    } else {
      const period = isCrow ? 4.3 : 3.7;
      const phase = (now + (isCrow ? 0.6 : 2.1)) % period;
      if (phase < 0.13) imgName = isCrow ? 'crow_shut' : 'fish_shut';
    }

    return { imgName, dx, dy, flip, blush, heart, sigh, dropHat, bubbles };
  }

  function drawActor(who, baseX, baseBottom, now) {
    const isCrow = who === Nest.crow;
    const st = evalActor(who, now);
    const im = Nest.img[st.imgName] || Nest.img[isCrow ? 'crow' : 'fish'];
    if (!im) return;

    const sp = stageSpring[who.name];
    const scaleX = 1 + sp.sq * 0.8;
    const scaleY = 1 - sp.sq;
    const dw = Math.max(1, Math.round(im.width * scaleX));
    const dh = Math.max(1, Math.round(im.height * scaleY));
    const ax = baseX + 8 + st.dx;
    const ay = baseBottom + st.dy;
    const drawLeft = Math.round(ax - 8 * dw / im.width);
    const topY = Math.round(ay - dh);

    if (hoverTarget === who) {
      sctx.fillStyle = 'rgba(255, 207, 74, 0.36)';
      sctx.fillRect(baseX + 2, baseBottom - 2, 12, 3);
    }

    sctx.save();
    if (st.flip) {
      sctx.translate(Math.round(ax) * 2, 0);
      sctx.scale(-1, 1);
    }
    sctx.drawImage(im, 0, 0, im.width, im.height, drawLeft, topY, dw, dh);
    if (st.blush) {
      sctx.fillStyle = '#F07A8E';
      sctx.fillRect(Math.round(ax) + (isCrow ? 2 : -3), topY + 5, 1, 1);
    }
    sctx.restore();

    const wornHat = dragFrom === who ? null : Nest.hats.get(who);
    if (st.dropHat) {
      const airCv = Nest.hats.sprite(st.dropHat.hatId, isCrow ? 'crowAir' : 'fishAir');
      if (airCv) sctx.drawImage(airCv, Math.round(ax) - 8, topY - 5 + st.dropHat.dy);
    } else if (wornHat) {
      Nest.hats.drawPose(sctx, who, wornHat, ax, topY, st.flip, st.imgName);
    }

    if (st.sigh && st.sigh.a > 0) {
      sctx.globalAlpha = st.sigh.a;
      Nest.drawRows(sctx, SIGH_ROWS, { o: '#EEEEEE' }, st.sigh.x, st.sigh.y);
      sctx.globalAlpha = 1;
    }
    if (st.heart && st.heart.a > 0) {
      sctx.globalAlpha = st.heart.a;
      Nest.fx.miniHeart(sctx, st.heart.x, st.heart.y);
      sctx.globalAlpha = 1;
    }
    for (const b of st.bubbles) {
      sctx.globalAlpha = b.a;
      Nest.fx.miniBubble(sctx, b.x, b.y, b.big);
    }
    sctx.globalAlpha = 1;
  }

  function draw() {
    if (panel.hidden || !Nest.img || !Nest.img.crow || !Nest.img.fish) return;
    const now = Nest.clock || 0;
    const dt = Math.max(0, Math.min(0.05, now - lastStageClock));
    lastStageClock = now;
    for (const sp of Object.values(stageSpring)) Nest.stepSpring(sp, dt, -0.32, 0.42);

    sctx.drawImage(stageBg, 0, 0);
    drawActor(Nest.crow, 6, 27, now);
    drawActor(Nest.fish, 24, 28, now);

    for (const m of MOTES) {
      const a = 0.38 + 0.36 * Math.sin(now * 2.1 + m.ph);
      const dy = Math.round(Math.sin(now * 1.1 + m.ph) * 0.6);
      sctx.globalAlpha = a;
      sctx.fillStyle = m.col;
      sctx.fillRect(m.x, m.y + dy, 1, 1);
    }
    sctx.globalAlpha = 1;
  }

  function toCoords(clientX, clientY) {
    const r = stageCvs.getBoundingClientRect();
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return null;
    return [(clientX - r.left) * SW / r.width, (clientY - r.top) * SH / r.height];
  }

  // 小舞台点击身体，放帽与摘帽的命中判定。
  function hitCreature(clientX, clientY) {
    const pt = toCoords(clientX, clientY);
    if (!pt) return null;
    const [nx, ny] = pt;
    if (nx >= 6 && nx <= 21 && ny >= 8 && ny <= 27) return Nest.crow;
    if (nx >= 24 && nx <= 39 && ny >= 12 && ny <= 28) return Nest.fish;
    return null;
  }

  function hitDrop(clientX, clientY) {
    const sr = stageCvs.getBoundingClientRect();
    const br = stageBox.getBoundingClientRect();
    if (clientX < br.left - 4 || clientX > br.right + 2 || clientY < br.top - 4 || clientY > br.bottom + 4) return null;
    const nx = (clientX - sr.left) * SW / sr.width;
    const ny = (clientY - sr.top) * SH / sr.height;
    if (nx < 23) return { who: Nest.crow, dropDy: Math.min(-6, Math.round(ny - 10)) };
    return { who: Nest.fish, dropDy: Math.min(-6, Math.round(ny - 13)) };
  }

  function hitHat(clientX, clientY) {
    const pt = toCoords(clientX, clientY);
    if (!pt) return null;
    const [nx, ny] = pt;
    if (Nest.hats.get(Nest.crow) && nx >= 9 && nx <= 20 && ny >= 7 && ny <= 15) return Nest.crow;
    if (Nest.hats.get(Nest.fish) && nx >= 25 && nx <= 36 && ny >= 11 && ny <= 19) return Nest.fish;
    return null;
  }

  Nest.wardrobeStage = {
    draw,
    playAnim,
    reset,
    clearStaleWear,
    syncClock: () => { lastStageClock = Nest.clock || 0; },
    setDragState: (from, hover) => { dragFrom = from; hoverTarget = hover; },
    hitCreature,
    hitDrop,
    hitHat,
  };
})();
