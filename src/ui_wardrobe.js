(() => {
  const { clamp, drawRows } = Nest;
  const ui = Nest.ui;
  const stage = Nest.wardrobeStage;
  const shows = Nest.wardrobeShows;
  const $ = (id) => document.getElementById(id);

  const bWardrobe = $('bWardrobe');
  const panel = $('wardrobe');
  const wTitle = $('wTitle');
  const wTabs = $('wTabs');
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
  let curTab = 'hat';
  const pageByTab = { hat: 0, sound: 0, food: 0, find: 0 };
  let drag = null;
  let pendingGrab = null;

  function updateHeader() {
    wTitle.textContent = drag && drag.from !== 'slot' ? '松手收回' : '物品图鉴';
  }

  function integerScale(w, h) {
    return clamp(Math.floor(22 / Math.max(w, h)), 3, 6);
  }

  function makeIconCanvas(item) {
    let w = 0, h = 0;
    const cv = document.createElement('canvas');
    if (item.iconType === 'img') {
      const im = Nest.img[item.iconKey];
      if (!im) return null;
      w = im.width;
      h = im.height;
      cv.width = w;
      cv.height = h;
      const g = cv.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(im, 0, 0);
    } else {
      const art = item.iconType === 'prop' ? Nest.PROP_ART?.[item.iconKey] : Nest.trinkets?.ART?.[item.iconKey];
      if (!art) return null;
      w = art.rows[0].length;
      h = art.rows.length;
      cv.width = w;
      cv.height = h;
      drawRows(cv.getContext('2d'), art.rows, art.pal, 0, 0);
    }
    const sc = integerScale(w, h);
    cv.style.width = `${w * sc}px`;
    cv.style.height = `${h * sc}px`;
    return cv;
  }

  function renderTabs() {
    if (!wTabs) return;
    if (!wTabs.children.length) {
      for (const tab of shows.TABS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'wTab';
        btn.dataset.tab = tab.id;
        const img = document.createElement('img');
        img.src = `assets/tab_${tab.id}.png`;
        img.alt = '';
        img.draggable = false;
        btn.appendChild(img);
        ui.bindTip(btn, tab.tip);
        btn.onclick = () => {
          if (curTab === tab.id) return;
          curTab = tab.id;
          renderAll();
          ui.refreshTip();
        };
        wTabs.appendChild(btn);
      }
    }
    for (const btn of wTabs.children) {
      btn.classList.toggle('on', btn.dataset.tab === curTab);
    }
  }

  function onItemClick(item, cell) {
    if (item.id === 'gramo') {
      const wasPlaced = Nest.gramo.isPlaced();
      const nowPlaced = Nest.gramo.setPlaced(!wasPlaced);
      cell.classList.toggle('placed', nowPlaced);
      if (!wasPlaced && nowPlaced) {
        stage.triggerItem('gramo');
      } else if (!nowPlaced) {
        stage.cancelItem('gramo');
      }
      stage.draw();
      return;
    }
    stage.triggerItem(item.id);
    stage.draw();
  }

  function renderGrid() {
    const isHat = curTab === 'hat';
    const all = isHat ? (Nest.HAT_LIST || []) : shows.tabItems(curTab);
    const pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
    const page = clamp(pageByTab[curTab] || 0, 0, pages - 1);
    pageByTab[curTab] = page;
    wPage.textContent = `${page + 1}/${pages}`;
    wPrev.disabled = page === 0;
    wNext.disabled = page >= pages - 1;
    if (wPager) wPager.hidden = pages <= 1;

    const slice = all.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
    const wornSet = isHat ? new Set([Nest.hats.get(Nest.crow), Nest.hats.get(Nest.fish)].filter(Boolean)) : null;
    wGrid.innerHTML = '';

    for (let i = 0; i < PER_PAGE; i++) {
      const entry = slice[i];
      const cell = document.createElement('button');
      cell.type = 'button';
      if (!entry) {
        cell.className = 'wSlot empty';
        cell.disabled = true;
        wGrid.appendChild(cell);
        continue;
      }

      if (isHat) {
        cell.className = 'wSlot hat' + (wornSet.has(entry.id) ? ' worn' : '');
        cell.dataset.hat = entry.id;
        const ic = Nest.hats.sprite(entry.id, 'ui');
        if (ic) {
          const cv = document.createElement('canvas');
          cv.width = ic.width;
          cv.height = ic.height;
          cv.style.width = `${ic.width * 3}px`;
          cv.style.height = `${ic.height * 3}px`;
          cv.getContext('2d').drawImage(ic, 0, 0);
          cell.appendChild(cv);
        }
        ui.bindTip(cell, `${entry.name}，拖到头顶戴上，拖回格子摘下。`);
        cell.addEventListener('pointerdown', (ev) => {
          if (ev.button !== 0 || drag || pendingGrab) return;
          ev.preventDefault();
          startDrag(ev, entry.id, 'slot');
        });
      } else {
        const placed = entry.id === 'gramo' && Nest.gramo.isPlaced();
        cell.className = 'wSlot' + (placed ? ' placed' : '');
        cell.dataset.item = entry.id;
        const cv = makeIconCanvas(entry);
        if (cv) cell.appendChild(cv);
        ui.bindTip(cell, `${entry.name}，${entry.desc}`);
        cell.onclick = () => onItemClick(entry, cell);
      }
      wGrid.appendChild(cell);
    }
    updateHeader();
    stage.draw();
  }

  function renderAll() {
    renderTabs();
    renderGrid();
  }

  function toRoomCoords(clientX, clientY) {
    const r = roomCvs.getBoundingClientRect();
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return null;
    return [(clientX - r.left) * 120 / r.width, (clientY - r.top) * 90 / r.height];
  }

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
    stage.stopShow(true);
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

  wPrev.onclick = () => {
    if ((pageByTab[curTab] || 0) > 0) {
      pageByTab[curTab]--;
      renderGrid();
    }
  };
  wNext.onclick = () => {
    const all = curTab === 'hat' ? (Nest.HAT_LIST || []) : shows.tabItems(curTab);
    const pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
    if ((pageByTab[curTab] || 0) + 1 < pages) {
      pageByTab[curTab]++;
      renderGrid();
    }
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
      Nest.gramo?.endPanel?.();
    }
  }, allowOutside);

  ui.registerTips({
    wStageBox: '戳戳它们。',
    wPrev: '上一页。',
    wNext: '下一页。',
  });

  bWardrobe.onclick = () => {
    if (!ui.toggleHome(panel)) return;
    Nest.gramo?.beginPanel?.();
    stage.reset();
    stage.syncClock();
    stage.playAnim(Nest.fish, 'greet');
    stage.playAnim(Nest.crow, 'greet');
    renderAll();
  };

  Nest.hats.onChange(() => {
    stage.clearStaleWear();
    if (!panel.hidden) renderGrid();
  });

  Nest.wardrobe = {
    draw: stage.draw,
    refresh: renderAll,
    playAnim: stage.playAnim,
    playShow: stage.playShow,
    playCustom: stage.playCustom,
    triggerItem: stage.triggerItem,
    cancelItem: stage.cancelItem,
    selectTab(id) {
      if (!shows.TABS.some((t) => t.id === id)) return;
      curTab = id;
      renderAll();
    },
    tryGrabFromRoom,
    isDragging: () => !!(drag || pendingGrab),
  };
})();
