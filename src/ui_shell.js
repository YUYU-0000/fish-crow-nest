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
    spec.rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const col = spec.pal[row[x]];
        if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
      }
    });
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
    if (!openPanel || openPanel.contains(ev.target) || bar.contains(ev.target)) return;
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
    const cur = Math.max(0, Math.min(page, pages - 1));
    prevBtn.disabled = cur === 0;
    nextBtn.disabled = cur >= pages - 1;
    return { page: cur, slice: all.slice(cur * perPage, (cur + 1) * perPage) };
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
      el.setPointerCapture(ev.pointerId);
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
    bNet: '看梯子连没连上，在哪个国家，也能管开机 TUN 和防断网。',
    bLog: '看小窝记下的小毛病，空的就是两只好好的。',
    bBot: '管本地 Discord 机器人开关，看下次追问和主动时间，也能切频道权限。',
    bManage: '管小窝的置顶，开机自启，查更新和退出。',
    bFold: '把左边木条收起来，鱼缸下的小柜子也会合上。',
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
    paginate,
    applySidebar,
    initWindowDrag,
    setNetAlert: (on) => bNet.classList.toggle('alert', !!on),
  };
})();
