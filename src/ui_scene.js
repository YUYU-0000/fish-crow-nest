(() => {
  const { clamp } = Nest;
  const ui = Nest.ui;
  const $ = (id) => document.getElementById(id);

  const bScene = $('bScene');
  const panel = $('scene');
  const sGrid = $('sGrid');
  const sPrev = $('sPrev');
  const sNext = $('sNext');
  const sPage = $('sPage');
  const sPager = panel ? panel.querySelector('.sPager') : null;

  const PER_PAGE = 2;
  let page = 0;

  function render() {
    if (!panel || !sGrid) return;
    const rooms = Nest.ROOMS || [];
    const activeId = Nest.room.theme;
    const pages = Math.max(1, Math.ceil(rooms.length / PER_PAGE));
    page = clamp(page, 0, pages - 1);
    if (sPrev) sPrev.disabled = page <= 0;
    if (sNext) sNext.disabled = page >= pages - 1;
    if (sPage) sPage.textContent = `${page + 1}/${pages}`;
    if (sPager) sPager.hidden = pages <= 1;

    const slice = rooms.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
    sGrid.innerHTML = '';
    for (let i = 0; i < PER_PAGE; i++) {
      const sc = slice[i];
      if (!sc) {
        const empty = document.createElement('div');
        empty.className = 'sCard empty';
        ui.bindTip(empty, '空的。');
        sGrid.appendChild(empty);
        continue;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sCard' + (sc.id === activeId ? ' active' : '');
      btn.dataset.room = sc.id;
      const cv = document.createElement('canvas');
      cv.width = 120;
      cv.height = 90;
      const im = Nest.img[sc.thumb];
      if (im) {
        const g = cv.getContext('2d');
        g.imageSmoothingEnabled = false;
        g.drawImage(im, 0, 0);
      }
      btn.appendChild(cv);
      ui.bindTip(btn, sc.tip);
      btn.onclick = () => {
        Nest.room.setTheme(sc.id);
        render();
        ui.refreshTip();
      };
      sGrid.appendChild(btn);
    }
  }

  if (sPrev) sPrev.onclick = () => { if (page > 0) { page--; render(); } };
  if (sNext) {
    sNext.onclick = () => {
      const pages = Math.max(1, Math.ceil((Nest.ROOMS || []).length / PER_PAGE));
      if (page + 1 < pages) { page++; render(); }
    };
  }

  ui.registerGroup(bScene, [panel]);
  ui.registerTips({
    bScene: '屋子图鉴。',
    sPrev: '上一页。',
    sNext: '下一页。',
  });

  if (bScene) {
    bScene.onclick = () => {
      if (!ui.toggleHome(panel)) return;
      const rooms = Nest.ROOMS || [];
      const idx = rooms.findIndex((sc) => sc.id === Nest.room.theme);
      page = Math.max(0, Math.floor((idx < 0 ? 0 : idx) / PER_PAGE));
      render();
    };
  }

  Nest.room.onThemeChange(() => {
    if (panel && !panel.hidden) {
      render();
      ui.refreshTip();
    }
  });

  Nest.sceneUi = { render };
})();
