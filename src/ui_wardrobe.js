(() => {
  const { clamp, drawRows } = Nest;
  const ui = Nest.ui;
  const stage = Nest.wardrobeStage;
  const shows = Nest.wardrobeShows;
  const $ = (id) => document.getElementById(id);

  const bWardrobe = $('bWardrobe');
  const panel = $('wardrobe');
  const wTabs = $('wTabs');
  const stageBox = $('wStageBox');
  const wGrid = $('wGrid');
  const wPrev = $('wPrev');
  const wNext = $('wNext');
  const wPage = $('wPage');
  const wPager = panel.querySelector('.wPager');

  const PER_PAGE = 6;
  let curTab = 'hat';
  const pageByTab = { hat: 0, sound: 0, food: 0, find: 0 };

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

  function onHatClick(hatId) {
    const oldCrowHat = Nest.hats.get(Nest.crow);
    const oldFishHat = Nest.hats.get(Nest.fish);
    const bothSame = oldCrowHat === hatId && oldFishHat === hatId;
    const hasOther = (oldCrowHat && oldCrowHat !== hatId) || (oldFishHat && oldFishHat !== hatId);
    const action = bothSame ? 'off' : hasOther ? 'swap' : 'on';
    const nextHat = bothSame ? null : hatId;

    Nest.hatActs.setPair(nextHat);
    stage.triggerHat({ action, hatId, oldCrowHat, oldFishHat });
    stage.draw();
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
    if (item.curio) {
      Nest.roomShows?.toggleCurio?.(item.id);
      renderGrid();
      return;
    }
    stage.triggerItem(item.id);
    stage.draw();
  }

  function makePlaceBtn(entry) {
    const inTent = Nest.room?.theme === 'tent';
    const on = inTent && Nest.roomShows?.getPlacedSnack?.() === entry.id;
    const btn = document.createElement('span');
    btn.className = 'wPlaceBtn' + (on ? ' on' : '') + (!inTent ? ' off' : '');
    btn.dataset.place = entry.id;
    const cv = document.createElement('canvas');
    cv.width = 5;
    cv.height = 5;
    drawRows(cv.getContext('2d'), ['..x..', '..x..', 'x.x.x', '.xxx.', '..x..'], { x: on ? '#ffcf4a' : '#f6e7d2' }, 0, 0);
    btn.appendChild(cv);
    const tipText = !inTent ? '去帐篷小屋才能摆进屋里。' : on ? '从地毯收起来。' : '摆进屋里。';
    btn.addEventListener('mouseenter', (ev) => { ev.stopPropagation(); ui.setCustomTip(tipText); });
    btn.addEventListener('mouseleave', (ev) => { ev.stopPropagation(); ui.clearCustomTip(tipText); });
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (Nest.room?.theme !== 'tent') {
        ui.setCustomTip('去帐篷小屋才能摆进屋里。');
        return;
      }
      const placed = Nest.roomShows?.toggleSnack?.(entry.id);
      if (placed) ui.closePanels();
      else renderGrid();
    });
    return btn;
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
    const crowHat = isHat ? Nest.hats.get(Nest.crow) : null;
    const fishHat = isHat ? Nest.hats.get(Nest.fish) : null;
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
        const bothOn = crowHat === entry.id && fishHat === entry.id;
        cell.className = 'wSlot' + (bothOn ? ' placed' : '');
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
        ui.bindTip(cell, `${entry.name}。`);
        cell.onclick = () => onHatClick(entry.id);
      } else {
        const placed = entry.id === 'gramo'
          ? Nest.gramo.isPlaced()
          : entry.curio
            ? !!Nest.roomShows?.isCurioPlaced?.(entry.id)
            : false;
        cell.className = 'wSlot' + (placed ? ' placed' : '');
        cell.dataset.item = entry.id;
        const cv = makeIconCanvas(entry);
        if (cv) cell.appendChild(cv);
        if (entry.snack) {
          cell.appendChild(makePlaceBtn(entry));
          cell.oncontextmenu = (ev) => {
            ev.preventDefault();
            if (Nest.room?.theme !== 'tent') {
              ui.setCustomTip('去帐篷小屋才能摆进屋里。');
              return;
            }
            const placed = Nest.roomShows?.toggleSnack?.(entry.id);
            if (placed) ui.closePanels();
            else renderGrid();
          };
        }
        ui.bindTip(cell, `${entry.name}，${entry.desc}`);
        cell.onclick = () => onItemClick(entry, cell);
      }
      wGrid.appendChild(cell);
    }
    stage.draw();
  }

  function renderAll() {
    renderTabs();
    renderGrid();
  }

  stageBox.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    const bodyWho = stage.hitCreature(ev.clientX, ev.clientY);
    if (bodyWho) {
      stage.playAnim(bodyWho, 'poke');
      stage.draw();
    }
  });

  stageBox.addEventListener('pointermove', (ev) => {
    stage.setPointerHover(stage.hitCreature(ev.clientX, ev.clientY));
  });
  stageBox.addEventListener('pointerleave', () => {
    stage.setPointerHover(null);
  });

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

  ui.registerGroup(bWardrobe, [panel], (except) => {
    if (except !== panel) {
      stage.reset();
      Nest.gramo?.endPanel?.();
      Nest.roomShows?.endPanel?.();
    }
  });

  ui.registerTips({
    wStageBox: '戳戳它们。',
    wPrev: '上一页。',
    wNext: '下一页。',
  });

  bWardrobe.onclick = () => {
    if (!ui.toggleHome(panel)) return;
    Nest.gramo?.beginPanel?.();
    Nest.roomShows?.beginPanel?.();
    stage.reset();
    stage.syncClock();
    stage.playAnim(Nest.fish, 'greet');
    stage.playAnim(Nest.crow, 'greet');
    renderAll();
  };

  Nest.hats.onChange(() => {
    if (!panel.hidden) renderGrid();
  });

  Nest.wardrobe = {
    draw: stage.draw,
    refresh: renderAll,
    playAnim: stage.playAnim,
    playShow: stage.playShow,
    playCustom: stage.playCustom,
    triggerItem: stage.triggerItem,
    triggerHat: stage.triggerHat,
    cancelItem: stage.cancelItem,
    selectTab(id) {
      if (!shows.TABS.some((t) => t.id === id)) return;
      curTab = id;
      renderAll();
    },
  };
})();
