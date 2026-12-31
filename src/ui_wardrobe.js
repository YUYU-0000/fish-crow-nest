// 衣柜格子翻页与跨舞台小屋的拖拽戴摘帽交互。
(() => {
  const { clamp } = Nest;
  const ui = Nest.ui;
  const stage = Nest.wardrobeStage;
  const $ = (id) => document.getElementById(id);

  const bWardrobe = $('bWardrobe');
  const panel = $('wardrobe');
  const wTitle = $('wTitle');
  const wState = $('wState');
  const stageBox = $('wStageBox');
  const wRight = $('wRight');
  const wGrid = $('wGrid');
  const wPrev = $('wPrev');
  const wNext = $('wNext');
  const wPage = $('wPage');
  const wPager = panel.querySelector('.wPager');
  const ghost = $('hatGhost');
  const shell = $('shell');
  const roomCvs = $('room');

  const PER_PAGE = 6;
  const GRAB_MOVE = 4;
  let page = 0;
  let drag = null;
  let pendingGrab = null;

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
    if (wPager) wPager.hidden = pages <= 1;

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
    stage.draw();
  }

  function toRoomCoords(clientX, clientY) {
    const r = roomCvs.getBoundingClientRect();
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return null;
    return [(clientX - r.left) * 120 / r.width, (clientY - r.top) * 90 / r.height];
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
    stage.setDragState(from !== 'slot' ? from : null, null);
    if (from !== 'slot') panel.classList.add('dropReady');
    positionGhost(ev.clientX, ev.clientY);
    updateHeader();
    stage.draw();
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
    const stHit = stage.hitDrop(ev.clientX, ev.clientY);
    drag.hoverStage = stHit && stHit.who !== drag.from ? stHit.who : null;
    stage.setDragState(drag.from !== 'slot' ? drag.from : null, drag.hoverStage);
    stageBox.classList.toggle('canDrop', !!drag.hoverStage);
    stage.draw();
  }

  function endDrag(ev, cancelled = false) {
    if (pendingGrab && (!ev || ev.pointerId === pendingGrab.pid)) {
      const pg = pendingGrab;
      pendingGrab = null;
      if (!cancelled) {
        if (pg.inStage) stage.playAnim(pg.who, 'poke');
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
    stage.setDragState(null, null);

    if (!cancelled && ev) {
      const stageHit = stage.hitDrop(ev.clientX, ev.clientY);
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
      } else if (dropBack) {
        Nest.hatActs.unequip(cur.from);
      } else if (target && target !== cur.from) {
        Nest.hatActs.unequip(cur.from);
        Nest.hatActs.equip(target, cur.hatId, equipOpts);
      }
    }
    renderGrid();
  }

  // 点身体触发点击动画，按住帽子并拖开四像素才起拖摘帽。
  stageBox.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || drag || pendingGrab) return;
    const hatWho = stage.hitHat(ev.clientX, ev.clientY);
    if (hatWho) {
      ev.preventDefault();
      pendingGrab = { who: hatWho, hatId: Nest.hats.get(hatWho), pid: ev.pointerId, sx: ev.clientX, sy: ev.clientY, inStage: true };
      return;
    }
    const bodyWho = stage.hitCreature(ev.clientX, ev.clientY);
    if (bodyWho) {
      stage.playAnim(bodyWho, 'poke');
      stage.draw();
    }
  });

  stageBox.addEventListener('pointermove', (ev) => {
    if (drag || pendingGrab) return;
    stageBox.classList.toggle('canGrab', !!stage.hitHat(ev.clientX, ev.clientY));
    stage.setPointerHover(stage.hitCreature(ev.clientX, ev.clientY));
  });
  stageBox.addEventListener('pointerleave', () => {
    stageBox.classList.remove('canGrab');
    stage.setPointerHover(null);
  });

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
      stage.reset();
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
    stage.syncClock();
    stage.playAnim(Nest.fish, 'greet');
    stage.playAnim(Nest.crow, 'greet');
    renderGrid();
  };

  Nest.hats.onChange(() => {
    stage.clearStaleWear();
    if (!panel.hidden) renderGrid();
  });

  Nest.wardrobe = {
    draw: stage.draw,
    refresh: renderGrid,
    playAnim: stage.playAnim,
    tryGrabFromRoom,
    isDragging: () => !!(drag || pendingGrab),
  };
})();
