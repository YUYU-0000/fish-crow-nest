// 衣柜面板，含红丝绒聚光小舞台预览，两排六格帽子翻页，以及跨舞台与小屋的拖拽戴帽和摘帽。
(() => {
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
  let page = 0;
  let drag = null;

  // 预渲染四十六乘三十一的红丝绒聚光舞台静态底图，与乌鸦和小鱼共用同一套像素格。
  const stageBg = document.createElement('canvas');
  stageBg.width = SW;
  stageBg.height = SH;

  function buildStageBg() {
    const g = stageBg.getContext('2d');
    const im = g.createImageData(SW, SH);
    const d = im.data;
    const FLOOR_Y = 23, APRON_Y = 29, CX = 22.5;
    const mix = (c1, c2, a) => {
      const k = Math.max(0, Math.min(1, a));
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
          // 圆形暖聚光灯直打在红丝绒幕布正中。
          const dx = (x - CX) / 15.5, dy = (y - 14.5) / 13.0;
          const d2 = dx * dx + dy * dy;
          if (d2 < 1) col = mix(col, [255, 195, 125], 0.45 * Math.pow(1 - d2, 0.75));
          // 两侧幕布边缘收暗，托出中间亮区。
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
        // 两只脚下的柔影。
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

  function drawStage() {
    if (panel.hidden || !Nest.img || !Nest.img.crow || !Nest.img.fish) return;
    sctx.drawImage(stageBg, 0, 0);

    const crowIm = Nest.img.crow;
    const fishIm = Nest.img.fish;
    const cy = 27 - crowIm.height;
    const fy = 28 - fishIm.height;

    // 拖帽子悬停到小舞台某一只上方时，在脚下亮一圈细金光示意落点。
    if (drag && drag.hoverStage) {
      sctx.fillStyle = 'rgba(255, 207, 74, 0.35)';
      if (drag.hoverStage === Nest.crow) sctx.fillRect(8, 25, 12, 3);
      else sctx.fillRect(26, 26, 12, 3);
    }

    sctx.drawImage(crowIm, 6, cy);
    sctx.drawImage(fishIm, 24, fy);

    const crowHat = drag && drag.from === Nest.crow ? null : Nest.hats.get(Nest.crow);
    const fishHat = drag && drag.from === Nest.fish ? null : Nest.hats.get(Nest.fish);

    if (crowHat) {
      const cv = Nest.hats.sprite(crowHat, 'crow');
      if (cv) sctx.drawImage(cv, 6, cy - 5);
    }
    if (fishHat) {
      const cv = Nest.hats.sprite(fishHat, 'fish');
      if (cv) sctx.drawImage(cv, 24, fy - 5);
    }

    // 拖帽子悬停在舞台预览角色上方时，半透明试戴看效果。
    if (drag && drag.hoverStage) {
      const who = drag.hoverStage;
      const cv = Nest.hats.sprite(drag.hatId, who.name);
      if (cv) {
        sctx.save();
        sctx.globalAlpha = 0.72;
        sctx.drawImage(cv, who === Nest.crow ? 6 : 24, (who === Nest.crow ? cy : fy) - 5);
        sctx.restore();
      }
    }

    // 光束里轻轻闪动的小尘埃。
    const t = Nest.clock || 0;
    for (const m of MOTES) {
      const a = 0.38 + 0.36 * Math.sin(t * 2.1 + m.ph);
      const dy = Math.round(Math.sin(t * 1.1 + m.ph) * 0.6);
      sctx.globalAlpha = a;
      sctx.fillStyle = m.col;
      sctx.fillRect(m.x, m.y + dy, 1, 1);
    }
    sctx.globalAlpha = 1;
  }

  function updateHeader() {
    if (drag && drag.from !== 'slot') {
      wTitle.textContent = '松手放回衣柜';
    } else {
      wTitle.textContent = '衣柜';
    }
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
    page = Math.max(0, Math.min(page, pages - 1));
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
      ui.bindHoverTip(cell, `${hat.name}  拖到小舞台或屋里的乌鸦和小鱼身上戴上，拖回格子摘下。`);
      cell.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0 || drag) return;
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

  function hitRoomCreature(clientX, clientY) {
    const pt = toRoomCoords(clientX, clientY);
    if (!pt || !Nest.creatures) return null;
    const [x, y] = pt;
    let best = null, bestD = Infinity;
    for (const c of [...Nest.creatures].reverse()) {
      if (c.state === 'held') continue;
      const b = c.box();
      if (x >= b.x0 - 6 && x <= b.x1 + 6 && y >= b.y0 - 11 && y <= b.y1 + 5) {
        const d = Math.hypot((b.x0 + b.x1) / 2 - x, (b.y0 + b.y1) / 2 - y);
        if (d < bestD) { best = c; bestD = d; }
      }
    }
    return best;
  }

  function hitStageCreature(clientX, clientY) {
    const r = stageBox.getBoundingClientRect();
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return null;
    return clientX < r.left + r.width / 2 ? Nest.crow : Nest.fish;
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
    if (!drag || ev.pointerId !== drag.pid) return;
    positionGhost(ev.clientX, ev.clientY);
    const stWho = hitStageCreature(ev.clientX, ev.clientY);
    drag.hoverStage = stWho;
    stageBox.classList.toggle('canDrop', !!stWho);
    drawStage();
  }

  function endDrag(ev, cancelled = false) {
    if (!drag || (ev && ev.pointerId !== drag.pid)) return;
    const cur = drag;
    drag = null;
    ghost.hidden = true;
    panel.classList.remove('dropReady');
    stageBox.classList.remove('canDrop');

    if (!cancelled && ev) {
      const stageWho = hitStageCreature(ev.clientX, ev.clientY);
      const dropBack = overWardrobeDrop(ev.clientX, ev.clientY);
      const roomWho = !stageWho && !dropBack ? hitRoomCreature(ev.clientX, ev.clientY) : null;
      const target = stageWho || roomWho;

      if (cur.from === 'slot') {
        if (target) Nest.hatActs.equip(target, cur.hatId);
      } else {
        if (dropBack) {
          Nest.hatActs.unequip(cur.from);
        } else if (target && target !== cur.from) {
          Nest.hatActs.unequip(cur.from);
          Nest.hatActs.equip(target, cur.hatId);
        }
      }
    }
    renderGrid();
  }

  // 在小舞台预览框上按住戴着帽子的角色，也能直接把帽子抓下来拖回右侧格子摘掉。
  stageBox.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || drag) return;
    const who = hitStageCreature(ev.clientX, ev.clientY);
    const hatId = who && Nest.hats.get(who);
    if (!hatId) return;
    ev.preventDefault();
    startDrag(ev, hatId, who);
  });

  stageBox.addEventListener('pointermove', (ev) => {
    if (drag) return;
    const who = hitStageCreature(ev.clientX, ev.clientY);
    stageBox.classList.toggle('canGrab', !!(who && Nest.hats.get(who)));
  });
  stageBox.addEventListener('pointerleave', () => stageBox.classList.remove('canGrab'));

  window.addEventListener('pointermove', moveDrag);
  window.addEventListener('pointerup', (ev) => endDrag(ev, false));
  window.addEventListener('pointercancel', (ev) => endDrag(ev, true));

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
    if (panel.hidden || drag) return false;
    const who = Nest.hats.hitWorn(rx, ry);
    if (!who || !who.hat) return false;
    ev.preventDefault();
    startDrag(ev, who.hat, who);
    return true;
  }

  ui.registerGroup(bWardrobe, [panel], (except) => {
    if (except !== panel && drag) endDrag(null, true);
  }, allowOutside);

  ui.registerTips({
    wHeadRow: '给乌鸦和小鱼挑帽子，拖到小舞台或屋里身上戴上，拖回格子摘下。',
    wStageBox: '小舞台实时显示两只戴帽子的样子，戴着时可以直接抓帽子拖回右边摘下。',
    wPrev: '看上一页帽子。',
    wNext: '看下一页帽子。',
  });

  bWardrobe.onclick = () => {
    if (!ui.toggleHome(panel)) return;
    renderGrid();
  };

  Nest.hats.onChange(() => {
    if (!panel.hidden) renderGrid();
  });

  Nest.wardrobe = {
    draw: drawStage,
    refresh: renderGrid,
    tryGrabFromRoom,
    isDragging: () => !!drag,
  };
})();
