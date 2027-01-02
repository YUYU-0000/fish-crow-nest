// 左侧木条工具栏，弹窗面板切换，底部说明条，提醒条和窗口拖拽。
(() => {
  const desk = window.desk;
  const bar = document.getElementById('bar');
  const bNet = document.getElementById('bNet');
  const bFold = document.getElementById('bFold');
  const tip = document.getElementById('tip');
  const note = document.getElementById('note');

  // 工具栏九乘九奶油风像素图标，贴合细木条宽度。
  const ICONS = {
    bNet: {
      rows: [
        '.........',
        '.........',
        '..oooo...',
        '.oFFFFo..',
        '.oFFFFoo.',
        'oFFFFFFFo',
        'oFFFFFFFo',
        '.ooooooo.',
        '.........',
      ],
      pal: { o: '#2a1a10', F: '#f6e7d2' },
    },
    bLog: {
      rows: [
        '.ooooooo.',
        '.oSFFFFo.',
        '.oSFooFo.',
        '.oSFFFFo.',
        '.oSFooFo.',
        '.oSFFFFo.',
        '.oSFFFFo.',
        '.oSoooFo.',
        '.ooooooo.',
      ],
      pal: { o: '#2a1a10', F: '#f6e7d2', S: '#ffcf4a' },
    },
    bBot: {
      rows: [
        '.........',
        '.......o.',
        '..oooooSo',
        '..oFFFoSo',
        '..oFFFSoo',
        'oooSSSooo',
        'oFFFFFFFo',
        '.ooooooo.',
        '.........',
      ],
      pal: { o: '#2a1a10', F: '#f6e7d2', S: '#ffcf4a' },
    },
    bManage: {
      rows: [
        '....o....',
        '...oFo...',
        '..oFFFo..',
        '.oFFFFFo.',
        'ooFFFFFoo',
        '.oFFFFFo.',
        '.oFFoFFo.',
        '.oFFoFFo.',
        '.ooooooo.',
      ],
      pal: { o: '#2a1a10', F: '#f6e7d2' },
    },
    bHealth: {
      rows: [
        '.........',
        '.oo...oo.',
        'oFFo.oFFo',
        'oFFFoFFFo',
        '.ooFSFoo.',
        '....S....',
        '..ooooo..',
        '..oSSSo..',
        '...ooo...',
      ],
      pal: { o: '#2a1a10', F: '#f6e7d2', S: '#ffcf4a' },
    },
    bEgg: {
      rows: [
        '...ooo...',
        '..oFFFo..',
        '.oFFFFFo.',
        '.oSFSFSo.',
        'oSoSoSoSo',
        'oFFFFFFFo',
        'oFFFFFFFo',
        '.oFFFFFo.',
        '..ooooo..',
      ],
      pal: { o: '#2a1a10', F: '#f6e7d2', S: '#ffcf4a' },
    },
    bFold: {
      rows: [
        '...o.',
        '..oo.',
        '.oo..',
        '..oo.',
        '...o.',
      ],
      pal: { o: '#ceb89c' },
    },
  };

  for (const [id, spec] of Object.entries(ICONS)) {
    const el = document.querySelector(`#${id} canvas`);
    if (!el) continue;
    const g = el.getContext('2d');
    g.clearRect(0, 0, el.width, el.height);
    Nest.drawRows(g, spec.rows, spec.pal, 0, 0);
  }

  const TILE_PAL = { o: '#2a1a10', F: '#f6e7d2', S: '#ffcf4a' };
  const TILE_ICONS = {
    nBoot: [
      '....o....',
      '...oFo...',
      '..oFFFo..',
      '..oFSFo..',
      '..oFFFo..',
      '.oFFFFFo.',
      '.ooSSSoo.',
      '...oSo...',
      '....o....',
    ],
    nGuard: [
      '.ooooooo.',
      'oFFFFFFFo',
      'oFFFSFFFo',
      'oFFSSSFFo',
      'oFFFSFFFo',
      '.oFFFFFo.',
      '..oFFFo..',
      '...oFo...',
      '....o....',
    ],
    nLock: [
      '.oooooo..',
      '.oSSSSSo.',
      '.oFFFFFFo',
      '.oFFFFFFo',
      '.oSSSSSo.',
      '.oooooo..',
      '.oFo.....',
      '.oFo.....',
      '.ooo.....',
    ],
    nSetup: [
      '..ooooo..',
      '.oFFFFFo.',
      'oFFoooFFo',
      '.oFFFFFo.',
      '..ooFoo..',
      '...oFSo..',
      '...oFoo..',
      '...oFSo..',
      '...ooo...',
    ],
    botCh: [
      '.ooo.ooo.',
      '.oFo.oFo.',
      'oFSFFFSFo',
      '.oFo.oFo.',
      '.oFo.oFo.',
      'oFSFFFSFo',
      '.oFo.oFo.',
      '.ooo.ooo.',
      '.........',
    ],
    botPro: [
      '.ooooooo.',
      'oFFFFFFFo',
      'oFFFFFFFo',
      'oFoFoFoFo',
      'oFFFFFFFo',
      'oSSSSSSSo',
      '.ooooooo.',
      '..oFo....',
      '..oo.....',
    ],
    botUse: [
      '.....ooo.',
      '.....oSo.',
      '...oooSo.',
      '...oFoSo.',
      '.oooFoSo.',
      '.oFoFoSo.',
      '.oFoFoSo.',
      'ooooooooo',
      '.........',
    ],
    botRestart: [
      '..ooooo..',
      '.oFFFFSo.',
      'oFFooSSSo',
      'oFo...oo.',
      '.oo...oFo',
      'oSSSooFFo',
      '.oSFFFFo.',
      '..ooooo..',
      '.........',
    ],
    pPin: [
      '..ooooo..',
      '.oSSSSSo.',
      '..oFFFo..',
      '.ooFFFoo.',
      'oFFFFFFFo',
      '.ooooooo.',
      '....o....',
      '....o....',
      '....o....',
    ],
    pAuto: [
      '.ooooooo.',
      'oFFFFFFFo',
      'oFSSFFFFo',
      'oFSFFFFFo',
      'oFFFFFFFo',
      'oSSSSSSSo',
      '.ooooooo.',
      '...oFo...',
      '..ooooo..',
    ],
  };

  function drawTileIcon(canvas, key) {
    const rows = TILE_ICONS[key];
    if (!canvas || !rows) return;
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    Nest.drawRows(g, rows, TILE_PAL, 0, 0);
  }

  for (const key of ['nBoot', 'nGuard', 'nLock', 'nSetup', 'pPin', 'pAuto']) {
    drawTileIcon(document.querySelector(`#${key} canvas.btIcon`), key);
  }

  // 左侧按钮顺序读写，滚动与拖动排序。
  const BAR_ORDER_KEY = 'nest.barOrder';
  const BAR_SCROLL_KEY = 'nest.barScroll';
  const BAR_BTN = 24;
  const BAR_GAP = 3;
  const BAR_STEP = BAR_BTN + BAR_GAP;
  const BAR_VISIBLE = 6;
  const BAR_VIEW_H = BAR_VISIBLE * BAR_BTN + (BAR_VISIBLE - 1) * BAR_GAP;
  const barView = document.getElementById('barView');
  const barTop = document.getElementById('barTop');
  const barEdgeTop = document.getElementById('barEdgeTop');
  const barEdgeBot = document.getElementById('barEdgeBot');
  const barMore = document.getElementById('barMore');

  if (barMore) {
    const g = barMore.getContext('2d');
    g.clearRect(0, 0, barMore.width, barMore.height);
    Nest.drawRows(g, ['#####', '.###.', '..#..'], { '#': '#F6C453' }, 0, 0);
  }

  let barScrollY = 0;
  let barScrollRaf = 0;
  let barScrollTarget = 0;
  let barSnapTimer = null;
  let barWheelDir = 0;
  let barGestureBaseIdx = 0;
  let barGestureActive = false;
  let pendingRevealBtn = null;
  let revealTargetBtn = null;

  function barMaxScroll() {
    if (!barTop) return 0;
    const n = barTop.children.length;
    return n > BAR_VISIBLE ? (n - BAR_VISIBLE) * BAR_STEP : 0;
  }

  function barStops() {
    const maxS = barMaxScroll();
    if (maxS <= 0) return [0];
    const out = [];
    for (let y = 0; y <= maxS; y += BAR_STEP) out.push(y);
    if (out[out.length - 1] !== maxS) out.push(maxS);
    return out;
  }

  function nearestStopIdx(y, stops = barStops()) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < stops.length; i++) {
      const d = Math.abs(stops[i] - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function paintEdge(el, hasAlert, hasGold) {
    if (!el) return;
    if (!hasAlert && !hasGold) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    if (hasAlert && hasGold) el.style.background = 'linear-gradient(90deg, var(--alert) 50%, var(--gold) 50%)';
    else el.style.background = hasAlert ? 'var(--alert)' : 'var(--gold)';
  }

  function syncBarEdges() {
    if (!barTop || !barEdgeTop || !barEdgeBot) return;
    const maxS = barMaxScroll();
    if (maxS <= 0) {
      if (barMore) barMore.hidden = true;
      barEdgeTop.hidden = true;
      barEdgeBot.hidden = true;
      return;
    }
    let topAlert = false, topGold = false, botAlert = false, botGold = false;
    const list = barTop.children;
    for (let i = 0; i < list.length; i++) {
      const el = list[i];
      if (el.classList.contains('dragSlot')) continue;
      const isAlert = el.classList.contains('alert');
      const isGold = el.classList.contains('hasUpdate');
      if (!isAlert && !isGold) continue;
      const top = i * BAR_STEP - barScrollY;
      const bot = top + BAR_BTN;
      if (top < -1) {
        if (isAlert) topAlert = true;
        if (isGold) topGold = true;
      }
      if (bot > BAR_VIEW_H + 1) {
        if (isAlert) botAlert = true;
        if (isGold) botGold = true;
      }
    }
    paintEdge(barEdgeTop, topAlert, topGold);
    paintEdge(barEdgeBot, botAlert, botGold);
    if (barMore) barMore.hidden = !botGold;
  }

  function applyBarScroll(y, save = false) {
    const maxS = barMaxScroll();
    barScrollY = Nest.clamp(y, 0, maxS);
    if (barTop) {
      const py = barScrollRaf ? (-barScrollY).toFixed(2) : String(-Math.round(barScrollY));
      barTop.style.transform = `translateY(${py}px)`;
    }
    syncBarEdges();
    if (save) Nest.store.set(BAR_SCROLL_KEY, Math.round(barScrollY));
  }

  function stopBarScrollAnim() {
    if (barScrollRaf) { cancelAnimationFrame(barScrollRaf); barScrollRaf = 0; }
    if (barSnapTimer) { clearTimeout(barSnapTimer); barSnapTimer = null; }
    revealTargetBtn = null;
  }

  function animateBarScroll(targetY, dur = 150, onDone = null) {
    stopBarScrollAnim();
    const maxS = barMaxScroll();
    const to = Nest.clamp(Math.round(targetY), 0, maxS);
    const from = barScrollY;
    barScrollTarget = to;
    if (Math.abs(to - from) < 0.5) {
      applyBarScroll(to, true);
      if (onDone) onDone();
      return;
    }
    const t0 = performance.now();
    const step = (now) => {
      const k = Nest.clamp((now - t0) / dur, 0, 1);
      const e = 1 - (1 - k) ** 3;
      if (k < 1) {
        barScrollRaf = requestAnimationFrame(step);
        applyBarScroll(from + (to - from) * e, false);
      } else {
        barScrollRaf = 0;
        applyBarScroll(to, true);
        if (onDone) onDone();
      }
    };
    barScrollRaf = requestAnimationFrame(step);
  }

  function stopForButton(btn) {
    if (!barTop || !btn) return null;
    const idx = [...barTop.children].indexOf(btn);
    if (idx < 0) return null;
    const stops = barStops();
    const top = idx * BAR_STEP;
    const bot = top + BAR_BTN;
    if (top - barScrollY < -0.5) {
      for (let i = stops.length - 1; i >= 0; i--) {
        if (stops[i] <= top) return stops[i];
      }
      return 0;
    }
    if (bot - barScrollY > BAR_VIEW_H + 0.5) {
      for (let i = 0; i < stops.length; i++) {
        if (stops[i] >= bot - BAR_VIEW_H) return stops[i];
      }
      return stops[stops.length - 1];
    }
    return null;
  }

  function restoreBarScroll() {
    const stops = barStops();
    const saved = Nest.store.get(BAR_SCROLL_KEY, 0);
    const idx = nearestStopIdx(Number.isFinite(+saved) ? +saved : 0, stops);
    barScrollTarget = stops[idx];
    applyBarScroll(stops[idx], false);
  }

  function applySavedBarOrder() {
    if (!barTop) return;
    const saved = Nest.store.get(BAR_ORDER_KEY, null);
    if (!Array.isArray(saved) || !saved.length) return;
    const byId = new Map([...barTop.children].map((el) => [el.id, el]));
    for (const id of saved) {
      const el = byId.get(id);
      if (el) { barTop.appendChild(el); byId.delete(id); }
    }
    for (const [id, el] of byId.entries()) {
      const anchorId = id === 'bEgg' ? 'bHealth' : id === 'bScene' ? 'bWardrobe' : null;
      const anchor = anchorId ? document.getElementById(anchorId) : null;
      if (anchor && anchor.parentNode === barTop) anchor.after(el);
      else barTop.appendChild(el);
    }
  }

  function saveBarOrder() {
    if (!barTop) return;
    Nest.store.set(BAR_ORDER_KEY, [...barTop.children].map((el) => el.id));
  }

  applySavedBarOrder();
  restoreBarScroll();

  if (barTop && typeof MutationObserver !== 'undefined') {
    new MutationObserver(syncBarEdges).observe(barTop, { subtree: true, attributes: true, attributeFilter: ['class'] });
  }

  let barDrag = null;
  let suppressBarClickUntil = 0;
  const shellEl = document.getElementById('shell');

  if (bar && barView && barTop) {
    bar.addEventListener('wheel', (ev) => {
      const maxS = barMaxScroll();
      if (maxS <= 0 || barDrag?.active) return;
      const dy = ev.deltaMode === 1 ? ev.deltaY * BAR_STEP : ev.deltaMode === 2 ? ev.deltaY * BAR_VIEW_H : ev.deltaY;
      if (!dy) return;
      ev.preventDefault();
      const stops = barStops();
      const discrete = !barGestureActive && (ev.deltaMode !== 0 || Math.abs(dy) >= 40);
      if (discrete) {
        barGestureActive = false;
        const baseIdx = barScrollRaf ? nearestStopIdx(barScrollTarget, stops) : nearestStopIdx(barScrollY, stops);
        const nextIdx = Nest.clamp(baseIdx + Math.sign(dy), 0, stops.length - 1);
        animateBarScroll(stops[nextIdx], 150);
        return;
      }
      if (!barGestureActive) {
        barGestureActive = true;
        barGestureBaseIdx = nearestStopIdx(barScrollY, stops);
      }
      barWheelDir = Math.sign(dy);
      if (barScrollRaf) { cancelAnimationFrame(barScrollRaf); barScrollRaf = 0; }
      applyBarScroll(barScrollY + dy, false);
      if (barSnapTimer) clearTimeout(barSnapTimer);
      barSnapTimer = setTimeout(() => {
        barSnapTimer = null;
        const st = barStops();
        const baseY = st[Nest.clamp(barGestureBaseIdx, 0, st.length - 1)];
        let idx = nearestStopIdx(barScrollY, st);
        if (idx === barGestureBaseIdx && Math.abs(barScrollY - baseY) >= 4 && barWheelDir) {
          idx = Nest.clamp(barGestureBaseIdx + barWheelDir, 0, st.length - 1);
        }
        barGestureActive = false;
        animateBarScroll(st[idx], 130);
      }, 100);
    }, { passive: false });
  }

  if (barTop && barView && shellEl) {
    const HOLD_MS = 220;
    const DRAG_START_MOVE = 4;
    const HYST = 2;
    const EDGE_ZONE = 16;
    const EDGE_SPEED = 110;

    const stopDragEdgeRaf = (st) => {
      if (st && st.edgeRaf) { cancelAnimationFrame(st.edgeRaf); st.edgeRaf = 0; }
    };

    const cleanupBarDrag = (save = false) => {
      if (!barDrag) return;
      clearTimeout(barDrag.timer);
      stopDragEdgeRaf(barDrag);
      const { btn, ghost, active, pid } = barDrag;
      barDrag = null;
      try { if (barTop.hasPointerCapture(pid)) barTop.releasePointerCapture(pid); } catch {}
      if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
      if (btn) btn.classList.remove('dragSlot');
      if (!active) return;
      clearCustomTip('上下挪好顺序松手就行，我替你记着。');
      if (save) saveBarOrder();
      const revealY = stopForButton(btn);
      const stops = barStops();
      const snapY = revealY !== null ? revealY : stops[nearestStopIdx(barScrollY, stops)];
      animateBarScroll(snapY, 120);
      suppressBarClickUntil = performance.now() + 80;
    };

    const updateBarDragPos = (st, clientY) => {
      const gy = Nest.clamp(clientY - st.shellTop - st.grabOffY, st.minTop, st.maxTop);
      st.ghost.style.top = `${Math.round(gy)}px`;

      const count = barTop.children.length;
      const contentCenterY = (gy + BAR_BTN / 2) - (st.viewTop - st.shellTop) + barScrollY;
      let target = st.idx;
      while (target > 0 && contentCenterY < (target - 1) * BAR_STEP + BAR_BTN / 2 + BAR_STEP / 2 - HYST) {
        target--;
      }
      while (target < count - 1 && contentCenterY > target * BAR_STEP + BAR_BTN / 2 + BAR_STEP / 2 + HYST) {
        target++;
      }
      if (target !== st.idx) {
        const ref = target > st.idx ? barTop.children[target + 1] || null : barTop.children[target];
        barTop.insertBefore(st.btn, ref);
        st.idx = target;
      }
    };

    const startDragEdgeRaf = (st) => {
      let last = performance.now();
      const tick = (now) => {
        if (barDrag !== st || !st.active) return;
        const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
        last = now;
        const maxS = barMaxScroll();
        if (maxS > 0) {
          let moved = false;
          if (st.cy < st.viewTop + EDGE_ZONE && barScrollY > 0) {
            applyBarScroll(barScrollY - EDGE_SPEED * dt, false);
            moved = true;
          } else if (st.cy > st.viewBot - EDGE_ZONE && barScrollY < maxS) {
            applyBarScroll(barScrollY + EDGE_SPEED * dt, false);
            moved = true;
          }
          if (moved) updateBarDragPos(st, st.cy);
        }
        st.edgeRaf = requestAnimationFrame(tick);
      };
      st.edgeRaf = requestAnimationFrame(tick);
    };

    const activateBarDrag = (st) => {
      if (barDrag !== st || st.active) return;
      clearTimeout(st.timer);
      stopBarScrollAnim();
      const items = [...barTop.children];
      if (items.length < 2) return;
      const sr = shellEl.getBoundingClientRect();
      const vr = barView.getBoundingClientRect();
      const curIdx = items.indexOf(st.btn);
      if (curIdx < 0) return;
      const btnRect = st.btn.getBoundingClientRect();

      st.active = true;
      st.shellTop = sr.top;
      st.viewTop = vr.top;
      st.viewBot = vr.bottom;
      st.slotLeft = vr.left - sr.left;
      st.minTop = vr.top - sr.top - 2;
      st.maxTop = vr.bottom - sr.top - BAR_BTN + 2;
      st.grabOffY = Nest.clamp(st.sy - btnRect.top, 0, BAR_BTN);
      st.idx = curIdx;

      const ghost = document.createElement('div');
      ghost.className = 'barGhost';
      const srcCv = st.btn.querySelector('canvas');
      const srcImg = st.btn.querySelector('img');
      if (srcCv) {
        const cv = document.createElement('canvas');
        cv.width = srcCv.width;
        cv.height = srcCv.height;
        cv.getContext('2d').drawImage(srcCv, 0, 0);
        ghost.appendChild(cv);
      } else if (srcImg) {
        ghost.appendChild(srcImg.cloneNode(true));
      }
      const gy = Nest.clamp(st.cy - st.shellTop - st.grabOffY, st.minTop, st.maxTop);
      ghost.style.left = `${Math.round(st.slotLeft)}px`;
      ghost.style.top = `${Math.round(gy)}px`;
      shellEl.appendChild(ghost);
      st.ghost = ghost;
      st.btn.classList.add('dragSlot');
      syncBarEdges();
      try { barTop.setPointerCapture(st.pid); } catch {}
      setCustomTip('上下挪好顺序松手就行，我替你记着。');
      startDragEdgeRaf(st);
    };

    barTop.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || barDrag) return;
      const btn = ev.target.closest('.barBtn');
      if (!btn || !barTop.contains(btn)) return;
      const st = {
        btn,
        pid: ev.pointerId,
        sx: ev.clientX,
        sy: ev.clientY,
        cx: ev.clientX,
        cy: ev.clientY,
        active: false,
        ghost: null,
        timer: null,
        edgeRaf: 0,
      };
      st.timer = setTimeout(() => activateBarDrag(st), HOLD_MS);
      barDrag = st;
    });

    window.addEventListener('pointermove', (ev) => {
      if (!barDrag || ev.pointerId !== barDrag.pid) return;
      barDrag.cx = ev.clientX;
      barDrag.cy = ev.clientY;
      if (!barDrag.active) {
        if (Math.hypot(ev.clientX - barDrag.sx, ev.clientY - barDrag.sy) >= DRAG_START_MOVE) {
          activateBarDrag(barDrag);
        } else {
          return;
        }
      }
      updateBarDragPos(barDrag, ev.clientY);
    });

    window.addEventListener('pointerup', (ev) => {
      if (barDrag && ev.pointerId === barDrag.pid) cleanupBarDrag(true);
    });
    window.addEventListener('pointercancel', (ev) => {
      if (barDrag && ev.pointerId === barDrag.pid) cleanupBarDrag(false);
    });
    window.addEventListener('blur', () => cleanupBarDrag(false));

    barTop.addEventListener('click', (ev) => {
      if (performance.now() < suppressBarClickUntil) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        return;
      }
      const btn = ev.target.closest('.barBtn');
      if (!btn || !barTop.contains(btn)) return;
      if (pendingRevealBtn === btn) {
        pendingRevealBtn = null;
        return;
      }
      if (revealTargetBtn === btn) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        return;
      }
      const revealY = stopForButton(btn);
      if (revealY !== null) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        animateBarScroll(revealY, 150, () => {
          revealTargetBtn = null;
          if (!sidebarOpen || barDrag) return;
          pendingRevealBtn = btn;
          btn.click();
        });
        revealTargetBtn = btn;
      }
    }, true);
  }

  // 屏蔽默认右键菜单，全部入口收进左侧工具栏和墙上爱心。
  window.addEventListener('contextmenu', (ev) => ev.preventDefault());

  // 底部说明条，支持静态文案，动态函数以及列表行临时提示。
  const tipProviders = new Map();
  let hoverEl = null;
  let customTip = '';

  function refreshTip() {
    if (customTip) {
      tip.textContent = customTip;
      tip.hidden = false;
      return;
    }
    if (hoverEl && (hoverEl.disabled || !hoverEl.isConnected || hoverEl.closest('[hidden]'))) {
      hoverEl = null;
    }
    if (!hoverEl) { tip.hidden = true; return; }
    const provider = tipProviders.get(hoverEl);
    const txt = typeof provider === 'function' ? provider() : (provider || '');
    if (!txt) { tip.hidden = true; return; }
    tip.textContent = txt;
    tip.hidden = false;
  }

  function bindTip(elOrId, provider) {
    const el = typeof elOrId === 'string' ? document.getElementById(elOrId) : elOrId;
    if (!el) return;
    const first = !tipProviders.has(el);
    tipProviders.set(el, provider);
    if (!first) return;
    el.addEventListener('mouseenter', () => { hoverEl = el; refreshTip(); });
    el.addEventListener('mouseleave', () => { if (hoverEl === el) { hoverEl = null; refreshTip(); } });
    el.addEventListener('focus', () => { hoverEl = el; refreshTip(); });
    el.addEventListener('blur', () => { if (hoverEl === el) { hoverEl = null; refreshTip(); } });
  }

  function registerTips(entries) {
    for (const [id, provider] of Object.entries(entries)) bindTip(id, provider);
  }

  function setCustomTip(text) {
    customTip = text || '';
    refreshTip();
  }

  function clearCustomTip(match) {
    if (match === undefined || customTip === match) {
      customTip = '';
      refreshTip();
    }
  }

  function bindHoverTip(el, text) {
    el.addEventListener('mouseenter', () => setCustomTip(text));
    el.addEventListener('mouseleave', () => clearCustomTip(text));
  }

  function bindLeaveClear(container) {
    container.addEventListener('mouseleave', () => {
      if (customTip) clearCustomTip();
    });
  }

  function clearTipIfNotHovered(container) {
    if (customTip && !container.matches(':hover')) customTip = '';
  }

  // 木头面板注册表，统一处理高亮，切换，收起和点击外部关闭。
  const groups = [];
  const panels = [];
  const closeHooks = [];

  function syncBarActive() {
    for (const g of groups) {
      if (g.btn) g.btn.classList.toggle('on', g.panels.some((p) => !p.hidden));
    }
  }

  function closePanels(except = null) {
    for (const p of panels) {
      if (p !== except) p.hidden = true;
    }
    for (const hook of closeHooks) hook(except);
    hoverEl = null;
    customTip = '';
    tip.hidden = true;
    syncBarActive();
  }

  function showPanel(el) {
    closePanels(el);
    el.hidden = false;
    const grp = groups.find((g) => g.panels.includes(el));
    const revealY = grp && grp.btn ? stopForButton(grp.btn) : null;
    if (revealY !== null) animateBarScroll(revealY, 150);
    syncBarActive();
  }

  function toggleHome(homeEl, subEls = []) {
    if (!homeEl.hidden && subEls.every((p) => p.hidden)) {
      closePanels();
      return false;
    }
    showPanel(homeEl);
    return true;
  }

  function registerGroup(btn, panelList, onClose) {
    groups.push({ btn, panels: panelList });
    if (typeof onClose === 'function') closeHooks.push(onClose);
    for (const p of panelList) {
      panels.push(p);
      p.addEventListener('mouseleave', () => {
        if (hoverEl && p.contains(hoverEl)) hoverEl = null;
        if (customTip) customTip = '';
        refreshTip();
      });
    }
  }

  // 点击面板外部收起当前弹窗。
  window.addEventListener('pointerdown', (ev) => {
    const openPanel = panels.find((p) => !p.hidden);
    if (!openPanel || openPanel.contains(ev.target) || bar.contains(ev.target) || note.contains(ev.target)) return;
    ev.stopPropagation();
    closePanels();
  }, true);

  let noteTimer = null;
  let noteClick = null;
  function hideNote() {
    if (noteTimer) { clearTimeout(noteTimer); noteTimer = null; }
    noteClick = null;
    note.classList.remove('top');
    note.hidden = true;
  }
  note.onclick = () => {
    if (noteClick) {
      const fn = noteClick;
      fn();
      return;
    }
    hideNote();
  };
  function showNote(msg, autoHideMs = 4500, opts = null) {
    if (noteTimer) { clearTimeout(noteTimer); noteTimer = null; }
    noteClick = opts && typeof opts.onClick === 'function' ? opts.onClick : null;
    note.classList.toggle('top', !!(opts && opts.top));
    note.textContent = msg;
    note.hidden = false;
    if (autoHideMs > 0) {
      noteTimer = setTimeout(() => { hideNote(); }, autoHideMs);
    }
  }

  // 通用双行方块与角标渲染，减少重复拼类名。
  function setTile(titleEl, subEl, opts) {
    if (opts.title !== undefined) titleEl.textContent = opts.title;
    titleEl.className = 'btTitle' + (opts.titleCls ? ` ${opts.titleCls}` : '');
    if (opts.sub !== undefined) subEl.textContent = opts.sub;
    subEl.className = 'btSub' + (opts.subCls ? ` ${opts.subCls}` : '');
  }

  function setTag(el, text, cls = '') {
    el.textContent = text;
    el.className = 'bpTag' + (cls ? ` ${cls}` : '');
  }

  function paginate(all, page, perPage, prevBtn, nextBtn) {
    const pages = Math.max(1, Math.ceil(all.length / perPage));
    const cur = Nest.clamp(page, 0, pages - 1);
    const single = pages <= 1;
    prevBtn.hidden = single;
    nextBtn.hidden = single;
    prevBtn.disabled = cur === 0;
    nextBtn.disabled = cur >= pages - 1;
    return { page: cur, pages, slice: all.slice(cur * perPage, (cur + 1) * perPage) };
  }

  // 左侧工具栏与鱼缸下推拉小木柜联动滑出，小屋停在原位不动。
  const BAR_W = 31;
  let sidebarOpen = false;
  let lastIgnore = false;
  let lastPtrX = BAR_W + 10;

  function updateIgnoreMouse(clientX = lastPtrX) {
    if (!desk || !desk.setIgnoreMouse) return;
    const inVoid = !sidebarOpen && clientX < BAR_W;
    if (inVoid !== lastIgnore) {
      lastIgnore = inVoid;
      desk.setIgnoreMouse(inVoid);
    }
  }

  function applySidebar(open, notifyMain = true, instant = false) {
    sidebarOpen = !!open;
    if (instant) bar.classList.add('instant');
    bar.classList.toggle('open', sidebarOpen);
    if (instant) {
      void bar.offsetWidth;
      bar.classList.remove('instant');
    }
    if (!sidebarOpen) closePanels();
    if (notifyMain && desk && desk.setSidebar) desk.setSidebar(sidebarOpen);
    updateIgnoreMouse();
  }

  Nest.onCabinetToggle = (open) => applySidebar(open, true, false);
  bFold.onclick = () => {
    Nest.room.setCabinet(false);
    applySidebar(false, true, false);
  };

  // 贴边和侧边栏空白处拖动桌面窗口，并处理透明空白区鼠标穿透。
  function initWindowDrag(cvs, isHandBusy) {
    if (!desk) return;
    let edgePointer = null;
    window.addEventListener('mousemove', (ev) => {
      lastPtrX = ev.clientX;
      if (edgePointer === null && !isHandBusy()) updateIgnoreMouse(ev.clientX);
    });
    window.addEventListener('blur', () => {
      if (!sidebarOpen && desk.setIgnoreMouse) {
        lastIgnore = true;
        desk.setIgnoreMouse(true);
      }
    });
    const startDrag = (el, ev) => {
      edgePointer = ev.pointerId;
      if (desk.setIgnoreMouse) { lastIgnore = false; desk.setIgnoreMouse(false); }
      try { el.setPointerCapture(ev.pointerId); } catch {}
      desk.grab(ev.screenX, ev.screenY);
    };
    const moveDrag = (el, ev) => {
      if (edgePointer === ev.pointerId && el.hasPointerCapture(ev.pointerId)) desk.drag(ev.screenX, ev.screenY);
    };
    const endDrag = (ev) => {
      if (ev.pointerId !== edgePointer) return;
      edgePointer = null;
      desk.release();
    };

    cvs.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || !Nest.onEdge(ev) || edgePointer !== null) return;
      startDrag(cvs, ev);
    });
    cvs.addEventListener('pointermove', (ev) => moveDrag(cvs, ev));
    cvs.addEventListener('lostpointercapture', endDrag);

    bar.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || ev.target.closest('button') || edgePointer !== null) return;
      startDrag(bar, ev);
    });
    bar.addEventListener('pointermove', (ev) => moveDrag(bar, ev));
    bar.addEventListener('lostpointercapture', endDrag);
  }

  registerTips({
    bNet: '看看梯子稳不稳，连在哪边，断网防漏也归这管。',
    bLog: '记小毛病的本子，空的就说明一切安稳。',
    bBot: 'Discord 那边的开关，主动追问和频道权限都在这。',
    bWardrobe: '物品图鉴。',
    bHealth: '看两只饿不饿，困不困，晃屋里罐子就能喂。',
    bEgg: '节日的彩蛋都收在这，没到日子也能先翻。',
    bManage: '置顶，开机自启，查更新和关掉小窝都在这。',
    bFold: '把左边木条收回去，鱼缸下小柜子跟着一块合上。',
  });

  if (desk && desk.getSidebar) {
    desk.getSidebar().then((open) => {
      Nest.room.setCabinet(open, true);
      applySidebar(open, false, true);
    }).catch(() => {});
  }

  Nest.ui = {
    registerGroup,
    showPanel,
    closePanels,
    toggleHome,
    registerTips,
    bindTip,
    refreshTip,
    setCustomTip,
    clearCustomTip,
    bindHoverTip,
    bindLeaveClear,
    clearTipIfNotHovered,
    showNote,
    hideNote,
    setTile,
    setTag,
    drawTileIcon,
    paginate,
    hasOpenPanel: () => panels.some((p) => !p.hidden),
    applySidebar,
    initWindowDrag,
    setNetAlert: (on) => { bNet.classList.toggle('alert', !!on); syncBarEdges(); },
    syncBarEdges,
    barScroll: () => ({ y: barScrollY, max: barMaxScroll(), stops: barStops() }),
  };
})();
