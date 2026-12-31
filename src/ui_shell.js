// 左侧木条工具栏，弹窗面板切换，底部说明条，提醒条和窗口拖拽。
(() => {
  const desk = window.desk;
  const bar = document.getElementById('bar');
  const bNet = document.getElementById('bNet');
  const bFold = document.getElementById('bFold');
  const tip = document.getElementById('tip');
  const note = document.getElementById('note');
  note.onclick = () => { note.hidden = true; };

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
    bWardrobe: {
      rows: [
        '.........',
        '.ooo.ooo.',
        'oFFoSoFFo',
        'oFFFFFFFo',
        'ooFFFFFoo',
        '.oFFFFFo.',
        '.oSSSSSo.',
        '.ooooooo.',
        '.........',
      ],
      pal: { o: '#2a1a10', F: '#f6e7d2', S: '#ffcf4a' },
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
      '....F....',
      '..o.F.o..',
      '.o..F..o.',
      'o...F...o',
      'o.......o',
      'o.......o',
      '.o.....o.',
      '..ooooo..',
      '.........',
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
      '..ooo....',
      '.oFFFo...',
      'oFF.FFo..',
      'oF...Fo..',
      'oFF.FFo..',
      '.oFFFoo..',
      '..ooo.oo.',
      '......oo.',
      '.......o.',
    ],
    nSetup: [
      '.........',
      '..oooo...',
      '.oFFFFo..',
      '.oF..Fooo',
      '.oFFFFoSo',
      '..oooo.o.',
      '.........',
      '.........',
      '.........',
    ],
    botCh: [
      '.........',
      '..F..F...',
      '.FFFFFFF.',
      '..F..F...',
      '..F..F...',
      '.FFFFFFF.',
      '..F..F...',
      '..F..F...',
      '.........',
    ],
    botPro: [
      '.ooooooo.',
      'oFFFoFFFo',
      'oFFFoFFFo',
      'oFFFoFFFo',
      'oFFFFFFFo',
      'oFFFoFFFo',
      '.ooooooo.',
      '..oFo....',
      '..oo.....',
    ],
    botUse: [
      '.........',
      '..ooooo..',
      '.oSSSSSo.',
      '..ooooo..',
      '.oSSSSSo.',
      '..ooooo..',
      '.oSSSSSo.',
      '..ooooo..',
      '.........',
    ],
    botRestart: [
      '.........',
      '..oFFFo..',
      '.oF...oS.',
      'oF....SSS',
      'oF.......',
      'oF.....Fo',
      '.oF...oF.',
      '..oFFFo..',
      '.........',
    ],
    pPin: [
      '...ooo...',
      '..oSSSo..',
      '..oSSSo..',
      '.ooSSSoo.',
      'oSSSSSSSo',
      '.ooooooo.',
      '....o....',
      '....o....',
      '....o....',
    ],
    pAuto: [
      '.ooooooo.',
      'oFFFFFFFo',
      'oF.....Fo',
      'oF..S..Fo',
      'oF.....Fo',
      'oFFFFFFFo',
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

  // 左侧按钮顺序读写与拖动排序。
  const BAR_ORDER_KEY = 'nest.barOrder';
  const barTop = document.getElementById('barTop');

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
      const anchor = id === 'bEgg' ? document.getElementById('bHealth') : null;
      if (anchor && anchor.parentNode === barTop) anchor.after(el);
      else barTop.appendChild(el);
    }
  }

  function saveBarOrder() {
    if (!barTop) return;
    Nest.store.set(BAR_ORDER_KEY, [...barTop.children].map((el) => el.id));
  }

  applySavedBarOrder();

  let barDrag = null;
  let suppressBarClickUntil = 0;
  const shellEl = document.getElementById('shell');

  if (barTop && shellEl) {
    const HOLD_MS = 220;
    const DRAG_START_MOVE = 4;
    const HYST = 2;

    const cleanupBarDrag = (save = false) => {
      if (!barDrag) return;
      clearTimeout(barDrag.timer);
      const { btn, ghost, active, pid } = barDrag;
      barDrag = null;
      try { if (barTop.hasPointerCapture(pid)) barTop.releasePointerCapture(pid); } catch {}
      if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
      if (btn) btn.classList.remove('dragSlot');
      if (!active) return;
      clearCustomTip('上下挪好顺序松手就行，我替你记着。');
      if (save) saveBarOrder();
      suppressBarClickUntil = performance.now() + 80;
    };

    const activateBarDrag = (st) => {
      if (barDrag !== st || st.active) return;
      clearTimeout(st.timer);
      const items = [...barTop.children];
      if (items.length < 2) return;
      const sr = shellEl.getBoundingClientRect();
      const rects = items.map((el) => el.getBoundingClientRect());
      const curIdx = items.indexOf(st.btn);
      if (curIdx < 0) return;

      st.active = true;
      st.shellTop = sr.top;
      st.slotTops = rects.map((r) => r.top - sr.top);
      st.slotLeft = rects[0].left - sr.left;
      st.minTop = st.slotTops[0] - 2;
      st.maxTop = st.slotTops[st.slotTops.length - 1] + 2;
      st.grabOffY = st.sy - rects[curIdx].top;
      st.idx = curIdx;

      const ghost = document.createElement('div');
      ghost.className = 'barGhost';
      const srcCv = st.btn.querySelector('canvas');
      if (srcCv) {
        const cv = document.createElement('canvas');
        cv.width = srcCv.width;
        cv.height = srcCv.height;
        cv.getContext('2d').drawImage(srcCv, 0, 0);
        ghost.appendChild(cv);
      }
      const gy = Nest.clamp(st.cy - st.shellTop - st.grabOffY, st.minTop, st.maxTop);
      ghost.style.left = `${Math.round(st.slotLeft)}px`;
      ghost.style.top = `${Math.round(gy)}px`;
      shellEl.appendChild(ghost);
      st.ghost = ghost;
      st.btn.classList.add('dragSlot');
      try { barTop.setPointerCapture(st.pid); } catch {}
      setCustomTip('上下挪好顺序松手就行，我替你记着。');
    };

    const updateBarDragPos = (st, clientY) => {
      const gy = Nest.clamp(clientY - st.shellTop - st.grabOffY, st.minTop, st.maxTop);
      st.ghost.style.top = `${Math.round(gy)}px`;

      const centerY = gy + 12;
      let target = st.idx;
      while (target > 0 && centerY < st.slotTops[target - 1] + 12 + (st.slotTops[target] - st.slotTops[target - 1]) / 2 - HYST) {
        target--;
      }
      while (target < st.slotTops.length - 1 && centerY > st.slotTops[target] + 12 + (st.slotTops[target + 1] - st.slotTops[target]) / 2 + HYST) {
        target++;
      }
      if (target !== st.idx) {
        const ref = target > st.idx ? barTop.children[target + 1] || null : barTop.children[target];
        barTop.insertBefore(st.btn, ref);
        st.idx = target;
      }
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
      };
      st.timer = setTimeout(() => activateBarDrag(st), HOLD_MS);
      barDrag = st;
    });

    window.addEventListener('pointermove', (ev) => {
      if (!barDrag || ev.pointerId !== barDrag.pid) return;
      barDrag.cx = ev.clientX;
      barDrag.cy = ev.clientY;
      if (!barDrag.active) {
        // 按住不动满时间，或者按下立刻拖动超过四像素，都马上起拖不落空。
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

  function registerGroup(btn, panelList, onClose, allowOutside) {
    groups.push({ btn, panels: panelList, allowOutside });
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

  // 点击面板外部收起当前弹窗，若面板允许点外部抓帽子则放行。
  window.addEventListener('pointerdown', (ev) => {
    const openPanel = panels.find((p) => !p.hidden);
    if (!openPanel || openPanel.contains(ev.target) || bar.contains(ev.target)) return;
    const grp = groups.find((g) => g.panels.includes(openPanel));
    if (grp && typeof grp.allowOutside === 'function' && grp.allowOutside(ev)) return;
    ev.stopPropagation();
    closePanels();
  }, true);

  let noteTimer = null;
  function showNote(msg, autoHideMs = 4500) {
    if (noteTimer) { clearTimeout(noteTimer); noteTimer = null; }
    note.textContent = msg;
    note.hidden = false;
    if (autoHideMs > 0) {
      noteTimer = setTimeout(() => { note.hidden = true; noteTimer = null; }, autoHideMs);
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
    bWardrobe: '给两只换帽子的衣柜。左边这些图标按住能自己调顺序。',
    bHealth: '看两只饿不饿，困不困，晃屋里罐子就能喂。',
    bEgg: '节日彩蛋收藏册，攒着两只在特别日子演过的小戏。',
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
    refreshTip,
    clearCustomTip,
    bindHoverTip,
    bindLeaveClear,
    clearTipIfNotHovered,
    showNote,
    setTile,
    setTag,
    drawTileIcon,
    paginate,
    hasOpenPanel: () => panels.some((p) => !p.hidden),
    applySidebar,
    initWindowDrag,
    setNetAlert: (on) => bNet.classList.toggle('alert', !!on),
  };
})();
