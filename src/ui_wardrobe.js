// 衣柜面板，含红丝绒小舞台预览，两排六格翻页和拖拽戴摘帽。
(() => {
  const { clamp } = Nest;
  const ui = Nest.ui;
  const $ = (id) => document.getElementById(id);

  const bWardrobe = $('bWardrobe');
  const panel = $('wardrobe');
  const wTitle = $('wTitle');
  const wState = $('wState');
  const stageBox = $('wStageBox');
  const stageCvs = $('wStage');
  const wRight = $('wRight');
  const wGrid = $('wGrid');
  const wPrev = $('wPrev');
  const wNext = $('wNext');
  const wPage = $('wPage');
  const ghost = $('hatGhost');
  const shell = $('shell');
  const roomCvs = $('room');

  const PER_PAGE = 6;
  const SW = 46, SH = 31;
  const GRAB_MOVE = 4;
  let page = 0;
  let drag = null;
  let pendingGrab = null;

  // 小舞台上两只各自的弹簧 Q 弹状态与互动动画，跟小屋点击手感保持一致。
  const stageAnim = { crow: null, fish: null };
  const stageSpring = {
    crow: { sq: 0, sqv: 0 },
    fish: { sq: 0, sqv: 0 },
  };
  let lastStageClock = 0;

  // 预渲染红丝绒聚光舞台底图，与两只共用同一套像素格。
  const stageBg = document.createElement('canvas');
  stageBg.width = SW;
  stageBg.height = SH;

  function buildStageBg() {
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
  }
  buildStageBg();

  const sctx = stageCvs.getContext('2d');
  sctx.imageSmoothingEnabled = false;

  const MOTES = [
    { x: 17, y: 8, ph: 0.2, col: '#FFF8D7' },
    { x: 28, y: 8, ph: 2.1, col: '#FFECAF' },
    { x: 23, y: 11, ph: 4.0, col: '#FFF8D7' },
  ];
  const HEART_PTS = [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2]];
  const SIGH_PTS = [[1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2], [2, 2]];

  function kickStageSpring(who, sq, sqv = 0) {
    const sp = stageSpring[who.name];
    if (!sp) return;
    sp.sq = sq;
    sp.sqv = sqv;
  }

  function stepSprings(dt) {
    for (const sp of Object.values(stageSpring)) Nest.stepSpring(sp, dt, -0.32, 0.42);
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
    if (kind === 'poke') {
      if (isCrow) kickStageSpring(who, 0.24, 0);
      else kickStageSpring(who, -0.14, 0);
    } else if (kind === 'remove') {
      kickStageSpring(who, -0.16, 2.2);
    } else if (kind === 'greet' && !isCrow) {
      kickStageSpring(who, 0.14, 0);
    }
  }

  function evalStageActor(who, now) {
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
        if (isCrow) {
          if (t < 0.24) {
            const k = t / 0.24;
            dropHat = { hatId: anim.hatId, dy: Math.round((1 - k * k) * startDy) };
          } else {
            if (!anim.landed) { anim.landed = true; kickStageSpring(who, 0.22, 0); }
            if (t < 0.42) {
              imgName = 'crow_shut';
            } else if (t < 0.68) {
              imgName = t > 0.52 && t < 0.62 ? 'crow_shut' : 'crow';
            } else if (t < 1.35) {
              imgName = 'crow_shut';
              dx = Math.floor((t - 0.68) / 0.09) % 2 === 0 ? 1 : -1;
            } else if (t < 1.95) {
              const k = (t - 1.35) / 0.6;
              sigh = { x: 21 + Math.round(k * 3), y: 16 - Math.round(k * 2), a: 1 - k };
            } else {
              blush = true;
            }
          }
        } else {
          if (t < 0.24) {
            const k = t / 0.24;
            dropHat = { hatId: anim.hatId, dy: Math.round((1 - k * k) * startDy) };
          } else {
            if (!anim.landed) { anim.landed = true; kickStageSpring(who, 0.24, 0); }
            if (t < 0.55) {
              imgName = 'fish_push';
            } else if (t < 0.9) {
              imgName = 'fish_happy';
              dy = -Math.round(Math.sin(((t - 0.55) / 0.35) * Math.PI) * 4);
            } else if (t < 1.2) {
              if (!anim.bounce2) { anim.bounce2 = true; kickStageSpring(who, 0.18, 0); }
              imgName = 'fish_happy';
              dy = -Math.round(Math.sin(((t - 0.9) / 0.3) * Math.PI) * 2);
            } else {
              imgName = 'fish_happy';
              const k = Math.min(1, (t - 1.2) / 1.3);
              heart = { x: 30, y: 10 - Math.round(k * 5), a: Math.max(0, 1 - Math.max(0, k - 0.45) / 0.55) };
            }
          }
        }
      } else if (anim.kind === 'remove') {
        imgName = isCrow ? 'crow_puzzled' : 'fish_stunned';
        if (t < 0.25) dy = -Math.round(Math.sin((t / 0.25) * Math.PI));
      } else if (anim.kind === 'greet') {
        if (isCrow) {
          // 乌鸦本来转头理毛，听见动静立刻转回正身愣半拍，轻点头后偷偷脸红。
          if (t < 0.18) {
            imgName = 'crow_preen';
          } else if (t < 0.34) {
            imgName = 'crow_preen2';
          } else if (t < 0.44) {
            imgName = 'crow_mid';
          } else if (t < 0.68) {
            if (!anim.landed) { anim.landed = true; kickStageSpring(who, -0.14, 0); }
            imgName = 'crow';
            if (t < 0.56) dy = -1;
          } else if (t < 0.96) {
            if (!anim.bounce2) { anim.bounce2 = true; kickStageSpring(who, 0.16, 0); }
            imgName = 'crow_lean';
            dy = 1;
          } else {
            imgName = 'crow_soft';
          }
        } else {
          // 小鱼先亮眼发现你，再欢快连蹦两下吐一串泡泡。
          if (t < 0.32) {
            imgName = 'fish_delight';
          } else if (t < 0.72) {
            imgName = 'fish_happy';
            dy = -Math.round(Math.sin(((t - 0.32) / 0.4) * Math.PI) * 4);
          } else {
            if (!anim.landed) { anim.landed = true; kickStageSpring(who, 0.24, 0); }
            imgName = 'fish_happy';
            if (t >= 0.86 && t < 1.14) {
              dy = -Math.round(Math.sin(((t - 0.86) / 0.28) * Math.PI) * 2);
            } else if (t >= 1.14 && !anim.bounce2) {
              anim.bounce2 = true;
              kickStageSpring(who, 0.14, 0);
            }
            const specs = [
              [0.62, 23, false, -1],
              [0.86, 22, true, -1],
              [1.1, 23, false, -1],
            ];
            for (const [d0, x0, big, dxSpan] of specs) {
              const bt = t - d0;
              if (bt >= 0 && bt < 0.9) {
                const k = bt / 0.9;
                bubbles.push({ x: x0 + Math.round(k * dxSpan), y: 21 - Math.round(k * 10), big, a: Math.max(0, 1 - Math.max(0, k - 0.6) / 0.4) });
              }
            }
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
          // 照小屋点击小鱼动画，原地高蹦快速左右转圈，落地 Q 弹回弹并吐三颗水泡。
          if (t < 0.6) {
            flip = Math.floor(t * 10) % 2 === 1;
            dy = -Math.round(Math.sin((t / 0.6) * Math.PI) * 5);
          } else {
            if (!anim.landed) { anim.landed = true; kickStageSpring(who, 0.26, 0); }
            imgName = 'fish_happy';
            const specs = [
              [0.66, 23, false, -1],
              [0.9, 22, true, -1],
              [1.14, 23, false, -1],
            ];
            for (const [d0, x0, big, dxSpan] of specs) {
              const bt = t - d0;
              if (bt >= 0 && bt < 0.9) {
                const k = bt / 0.9;
                bubbles.push({ x: x0 + Math.round(k * dxSpan), y: 22 - Math.round(k * 10), big, a: Math.max(0, 1 - Math.max(0, k - 0.6) / 0.4) });
              }
            }
          }
        }
      }
    } else if (drag && drag.hoverStage === who) {
      if (isCrow) {
        imgName = 'crow_tilt';
      } else {
        imgName = 'fish_stunned';
        dy = Math.floor(now * 6) % 2 === 0 ? -1 : 0;
      }
    } else {
      const period = isCrow ? 4.3 : 3.7;
      const phase = (now + (isCrow ? 0.6 : 2.1)) % period;
      if (phase < 0.13) imgName = isCrow ? 'crow_shut' : 'fish_shut';
    }

    return { imgName, dx, dy, flip, blush, heart, sigh, dropHat, bubbles };
  }

  function drawStageActor(who, baseX, baseBottom, now) {
    const isCrow = who === Nest.crow;
    const st = evalStageActor(who, now);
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

    if (drag && drag.hoverStage === who) {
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

    const wornHat = drag && drag.from === who ? null : Nest.hats.get(who);
    if (st.dropHat) {
      const airCv = Nest.hats.sprite(st.dropHat.hatId, isCrow ? 'crowAir' : 'fishAir');
      if (airCv) sctx.drawImage(airCv, Math.round(ax) - 8, topY - 5 + st.dropHat.dy);
    } else if (wornHat) {
      const isPreen = isCrow && (st.imgName === 'crow_preen' || st.imgName === 'crow_preen2');
      const variant = isCrow ? (isPreen ? 'crowPre' : 'crow') : 'fish';
      const cv = Nest.hats.sprite(wornHat, variant);
      const tiltLike = isCrow && (st.imgName === 'crow_tilt' || st.imgName === 'crow_puzzled' || st.imgName === 'crow_lean');
      const hdx = st.imgName === 'crow_mid' ? -1 : tiltLike ? 1 : 0;
      const hdy = st.imgName === 'crow_preen2' || tiltLike ? -4 : -5;
      if (cv) {
        sctx.save();
        if (st.flip) {
          sctx.translate(Math.round(ax) * 2, 0);
          sctx.scale(-1, 1);
        }
        sctx.drawImage(cv, Math.round(ax) - 8 + hdx, topY + hdy);
        sctx.restore();
      }
    }

    if (st.sigh && st.sigh.a > 0) {
      sctx.globalAlpha = st.sigh.a;
      sctx.fillStyle = '#EEEEEE';
      for (const [px, py] of SIGH_PTS) sctx.fillRect(st.sigh.x + px, st.sigh.y + py, 1, 1);
      sctx.globalAlpha = 1;
    }
    if (st.heart && st.heart.a > 0) {
      sctx.globalAlpha = st.heart.a;
      sctx.fillStyle = '#F07A8E';
      for (const [px, py] of HEART_PTS) sctx.fillRect(st.heart.x + px, st.heart.y + py, 1, 1);
      sctx.globalAlpha = 1;
    }
    for (const b of st.bubbles) {
      sctx.globalAlpha = b.a;
      if (b.big) Nest.drawRows(sctx, ['oo', 'oh'], { o: '#8CCBE6', h: '#E8F7FF' }, b.x, b.y);
      else { sctx.fillStyle = '#CFEFFF'; sctx.fillRect(b.x, b.y, 1, 1); }
    }
    sctx.globalAlpha = 1;
  }

  function drawStage() {
    if (panel.hidden || !Nest.img || !Nest.img.crow || !Nest.img.fish) return;
    const now = Nest.clock || 0;
    const dt = Math.max(0, Math.min(0.05, now - lastStageClock));
    lastStageClock = now;
    stepSprings(dt);

    sctx.drawImage(stageBg, 0, 0);
    drawStageActor(Nest.crow, 6, 27, now);
    drawStageActor(Nest.fish, 24, 28, now);

    for (const m of MOTES) {
      const a = 0.38 + 0.36 * Math.sin(now * 2.1 + m.ph);
      const dy = Math.round(Math.sin(now * 1.1 + m.ph) * 0.6);
      sctx.globalAlpha = a;
      sctx.fillStyle = m.col;
      sctx.fillRect(m.x, m.y + dy, 1, 1);
    }
    sctx.globalAlpha = 1;
  }

  function updateHeader() {
    wTitle.textContent = drag && drag.from !== 'slot' ? '松手收回衣柜' : '衣柜';
    const ch = Nest.hats.get(Nest.crow);
    const fh = Nest.hats.get(Nest.fish);
    if (ch && fh) ui.setTag(wState, '两只都戴着', '');
    else if (ch) ui.setTag(wState, '乌鸦戴着', '');
    else if (fh) ui.setTag(wState, '小鱼戴着', '');
    else ui.setTag(wState, '都没戴', 'dim');
  }

  function renderGrid() {
    const all = Nest.HAT_LIST || [];
    const pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
    page = clamp(page, 0, pages - 1);
    wPage.textContent = `${page + 1}/${pages}`;
    wPrev.disabled = page === 0;
    wNext.disabled = page >= pages - 1;

    const slice = all.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
    const wornSet = new Set([Nest.hats.get(Nest.crow), Nest.hats.get(Nest.fish)].filter(Boolean));
    wGrid.innerHTML = '';

    for (let i = 0; i < PER_PAGE; i++) {
      const hat = slice[i];
      const cell = document.createElement('button');
      cell.type = 'button';
      if (!hat) {
        cell.className = 'wSlot empty';
        cell.disabled = true;
        wGrid.appendChild(cell);
        continue;
      }
      cell.className = 'wSlot' + (wornSet.has(hat.id) ? ' worn' : '');
      cell.dataset.hat = hat.id;
      const ic = Nest.hats.sprite(hat.id, 'ui');
      if (ic) {
        const cv = document.createElement('canvas');
        cv.width = ic.width;
        cv.height = ic.height;
        cv.style.width = `${ic.width * 3}px`;
        cv.style.height = `${ic.height * 3}px`;
        cv.getContext('2d').drawImage(ic, 0, 0);
        cell.appendChild(cv);
      }
      ui.bindHoverTip(cell, `${hat.name}，拖到头顶上方松手就戴上，摘的时候抓帽子拖回格子。`);
      cell.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0 || drag || pendingGrab) return;
        ev.preventDefault();
        startDrag(ev, hat.id, 'slot');
      });
      wGrid.appendChild(cell);
    }
    updateHeader();
    drawStage();
  }

  function toRoomCoords(clientX, clientY) {
    const r = roomCvs.getBoundingClientRect();
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return null;
    return [(clientX - r.left) * 120 / r.width, (clientY - r.top) * 90 / r.height];
  }

  function toStageCoords(clientX, clientY) {
    const r = stageCvs.getBoundingClientRect();
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return null;
    return [(clientX - r.left) * SW / r.width, (clientY - r.top) * SH / r.height];
  }

  // 小舞台点击互动的身体命中范围。
  function hitStageCreature(clientX, clientY) {
    const pt = toStageCoords(clientX, clientY);
    if (!pt) return null;
    const [nx, ny] = pt;
    if (nx >= 6 && nx <= 21 && ny >= 8 && ny <= 27) return Nest.crow;
    if (nx >= 24 && nx <= 39 && ny >= 12 && ny <= 28) return Nest.fish;
    return null;
  }

  // 小舞台拖帽放上去的范围，舞台内头顶上方任意高度松手都会自动落下。
  function hitStageDrop(clientX, clientY) {
    const sr = stageCvs.getBoundingClientRect();
    const br = stageBox.getBoundingClientRect();
    if (clientX < br.left - 4 || clientX > br.right + 2 || clientY < br.top - 4 || clientY > br.bottom + 4) return null;
    const nx = (clientX - sr.left) * SW / sr.width;
    const ny = (clientY - sr.top) * SH / sr.height;
    if (nx < 23) return { who: Nest.crow, dropDy: Math.min(-6, Math.round(ny - 10)) };
    return { who: Nest.fish, dropDy: Math.min(-6, Math.round(ny - 13)) };
  }

  // 小舞台摘帽判定，只认头顶帽子本体范围。
  function hitStageHat(clientX, clientY) {
    const pt = toStageCoords(clientX, clientY);
    if (!pt) return null;
    const [nx, ny] = pt;
    if (Nest.hats.get(Nest.crow) && nx >= 9 && nx <= 20 && ny >= 7 && ny <= 15) return Nest.crow;
    if (Nest.hats.get(Nest.fish) && nx >= 25 && nx <= 36 && ny >= 11 && ny <= 19) return Nest.fish;
    return null;
  }

  // 小屋拖帽放上去的范围，头顶上方到脚底这一竖列松手都会自动落下。
  function hitRoomDrop(clientX, clientY) {
    const pt = toRoomCoords(clientX, clientY);
    if (!pt || !Nest.creatures) return null;
    const [x, y] = pt;
    let best = null, bestDx = Infinity;
    for (const c of [...Nest.creatures].reverse()) {
      if (c.state === 'held') continue;
      const b = c.box();
      if (x >= b.x0 - 6 && x <= b.x1 + 6 && y >= 0 && y <= b.y1 + 2) {
        const dx = Math.abs((b.x0 + b.x1) / 2 - x);
        if (dx < bestDx) { best = c; bestDx = dx; }
      }
    }
    return best ? { who: best, dropY: y } : null;
  }

  function overWardrobeDrop(clientX, clientY) {
    const rr = wRight.getBoundingClientRect();
    const hr = $('wHeadRow').getBoundingClientRect();
    const inRight = clientX >= rr.left - 4 && clientX <= rr.right + 4 && clientY >= rr.top - 4 && clientY <= rr.bottom + 4;
    const inHead = clientX >= hr.left && clientX <= hr.right && clientY >= hr.top && clientY <= hr.bottom;
    return inRight || inHead;
  }

  function positionGhost(clientX, clientY) {
    if (!drag) return;
    const sr = shell.getBoundingClientRect();
    const gw = ghost.offsetWidth || parseInt(ghost.style.width, 10) || 24;
    const gh = ghost.offsetHeight || parseInt(ghost.style.height, 10) || 21;
    ghost.style.left = `${Math.round(clientX - sr.left - gw / 2)}px`;
    ghost.style.top = `${Math.round(clientY - sr.top - gh / 2)}px`;
  }

  function startDrag(ev, hatId, from) {
    const ic = Nest.hats.sprite(hatId, 'ui');
    if (!ic) return;
    ghost.width = ic.width;
    ghost.height = ic.height;
    ghost.style.width = `${ic.width * 3}px`;
    ghost.style.height = `${ic.height * 3}px`;
    const g = ghost.getContext('2d');
    g.clearRect(0, 0, ic.width, ic.height);
    g.drawImage(ic, 0, 0);
    ghost.hidden = false;

    drag = { hatId, from, pid: ev.pointerId, hoverStage: null };
    if (from !== 'slot') panel.classList.add('dropReady');
    positionGhost(ev.clientX, ev.clientY);
    updateHeader();
    drawStage();
  }

  function moveDrag(ev) {
    if (pendingGrab && ev.pointerId === pendingGrab.pid) {
      if (Math.hypot(ev.clientX - pendingGrab.sx, ev.clientY - pendingGrab.sy) >= GRAB_MOVE) {
        const pg = pendingGrab;
        pendingGrab = null;
        startDrag(ev, pg.hatId, pg.who);
      }
      return;
    }
    if (!drag || ev.pointerId !== drag.pid) return;
    positionGhost(ev.clientX, ev.clientY);
    const stHit = hitStageDrop(ev.clientX, ev.clientY);
    drag.hoverStage = stHit && stHit.who !== drag.from ? stHit.who : null;
    stageBox.classList.toggle('canDrop', !!drag.hoverStage);
    drawStage();
  }

  function endDrag(ev, cancelled = false) {
    if (pendingGrab && (!ev || ev.pointerId === pendingGrab.pid)) {
      const pg = pendingGrab;
      pendingGrab = null;
      if (!cancelled) {
        if (pg.inStage) playAnim(pg.who, 'poke');
        else Nest.acts.poke(pg.who);
      }
      return;
    }
    if (!drag || (ev && ev.pointerId !== drag.pid)) return;
    const cur = drag;
    drag = null;
    ghost.hidden = true;
    panel.classList.remove('dropReady');
    stageBox.classList.remove('canDrop');

    if (!cancelled && ev) {
      const stageHit = hitStageDrop(ev.clientX, ev.clientY);
      const dropBack = !stageHit && overWardrobeDrop(ev.clientX, ev.clientY);
      const pr = panel.getBoundingClientRect();
      const inPanel = ev.clientX >= pr.left && ev.clientX <= pr.right && ev.clientY >= pr.top && ev.clientY <= pr.bottom;
      const roomHit = !stageHit && !dropBack && !inPanel ? hitRoomDrop(ev.clientX, ev.clientY) : null;
      const target = stageHit ? stageHit.who : (roomHit ? roomHit.who : null);
      const equipOpts = {
        dropY: roomHit ? roomHit.dropY : null,
        stageDropDy: stageHit ? stageHit.dropDy : -6,
      };

      if (cur.from === 'slot') {
        if (target) Nest.hatActs.equip(target, cur.hatId, equipOpts);
      } else {
        if (dropBack) {
          Nest.hatActs.unequip(cur.from);
        } else if (target && target !== cur.from) {
          Nest.hatActs.unequip(cur.from);
          Nest.hatActs.equip(target, cur.hatId, equipOpts);
        }
      }
    }
    renderGrid();
  }

  // 点身体触发点击动画，按住帽子并拖开四像素才起拖摘帽。
  stageBox.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || drag || pendingGrab) return;
    const hatWho = hitStageHat(ev.clientX, ev.clientY);
    if (hatWho) {
      ev.preventDefault();
      pendingGrab = { who: hatWho, hatId: Nest.hats.get(hatWho), pid: ev.pointerId, sx: ev.clientX, sy: ev.clientY, inStage: true };
      return;
    }
    const bodyWho = hitStageCreature(ev.clientX, ev.clientY);
    if (bodyWho) {
      playAnim(bodyWho, 'poke');
      drawStage();
    }
  });

  stageBox.addEventListener('pointermove', (ev) => {
    if (drag || pendingGrab) return;
    stageBox.classList.toggle('canGrab', !!hitStageHat(ev.clientX, ev.clientY));
  });
  stageBox.addEventListener('pointerleave', () => stageBox.classList.remove('canGrab'));

  window.addEventListener('pointermove', moveDrag);
  window.addEventListener('pointerup', (ev) => endDrag(ev, false));
  window.addEventListener('pointercancel', (ev) => endDrag(ev, true));
  window.addEventListener('blur', () => endDrag(null, true));

  wPrev.onclick = () => { if (page > 0) { page--; renderGrid(); } };
  wNext.onclick = () => {
    const pages = Math.max(1, Math.ceil((Nest.HAT_LIST || []).length / PER_PAGE));
    if (page + 1 < pages) { page++; renderGrid(); }
  };

  function allowOutside(ev) {
    if (panel.hidden || ev.target !== roomCvs) return false;
    const pt = toRoomCoords(ev.clientX, ev.clientY);
    return !!(pt && Nest.hats.hitWorn(pt[0], pt[1]));
  }

  function tryGrabFromRoom(ev, rx, ry) {
    if (panel.hidden || drag || pendingGrab) return false;
    const who = Nest.hats.hitWorn(rx, ry);
    if (!who || !who.hat) return false;
    ev.preventDefault();
    pendingGrab = { who, hatId: who.hat, pid: ev.pointerId, sx: ev.clientX, sy: ev.clientY, inStage: false };
    return true;
  }

  ui.registerGroup(bWardrobe, [panel], (except) => {
    if (except !== panel) {
      pendingGrab = null;
      if (drag) endDrag(null, true);
    }
  }, allowOutside);

  ui.registerTips({
    wHeadRow: '挑顶帽子拖到头顶松手就戴上了，不想戴抓帽子拖回格子。',
    wStageBox: '点身子会搭理你，想摘帽子直接抓头顶往右边拖。',
    wPrev: '上一页。',
    wNext: '下一页。',
  });

  bWardrobe.onclick = () => {
    if (!ui.toggleHome(panel)) return;
    lastStageClock = Nest.clock || 0;
    playAnim(Nest.fish, 'greet');
    playAnim(Nest.crow, 'greet');
    renderGrid();
    drawStage();
  };

  Nest.hats.onChange(() => {
    for (const who of [Nest.crow, Nest.fish]) {
      const a = who && stageAnim[who.name];
      if (a && a.kind === 'wear' && Nest.hats.get(who) !== a.hatId) stageAnim[who.name] = null;
    }
    if (!panel.hidden) renderGrid();
  });

  Nest.wardrobe = {
    draw: drawStage,
    refresh: renderGrid,
    playAnim,
    tryGrabFromRoom,
    isDragging: () => !!(drag || pendingGrab),
  };
})();
