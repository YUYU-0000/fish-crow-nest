// 小屋管理卡片和运行记录纸条。
(() => {
  const desk = window.desk;
  const ui = Nest.ui;
  const $ = (id) => document.getElementById(id);

  // 小屋管理面板。
  const bManage = $('bManage');
  const manage = $('manage');
  const mVer = $('mVer');
  const pPin = $('pPin'), pPinT = $('pPinT'), pPinS = $('pPinS');
  const pAuto = $('pAuto'), pAutoT = $('pAutoT'), pAutoS = $('pAutoS');
  const pUpdate = $('pUpdate');
  const pQuit = $('pQuit');

  // 运行记录面板。
  const bLog = $('bLog');
  const log = $('log');
  const logCount = $('logCount');
  const logList = $('logList');
  const prev = $('logPrev'), next = $('logNext'), copy = $('logCopy'), clear = $('logClear');

  const PER_PAGE = 3;
  let page = 0;
  let clearTimer = null;
  let curPin = true;
  let curAuto = true;
  let appVer = (mVer.textContent || '').replace(/^v/, '') || '0.2.34';
  let pendingUpdate = null;

  function resetClearBtn() {
    if (clearTimer) { clearTimeout(clearTimer); clearTimer = null; }
    clear.textContent = '清空';
  }

  ui.registerGroup(bManage, [manage]);
  ui.registerGroup(bLog, [log], (except) => {
    if (except !== log) resetClearBtn();
  });

  ui.registerTips({
    mHeadRow: '版本，置顶，自启和更新都在这。',
    pPin: '亮着就一直浮在最上面，省得被别的窗口盖住。',
    pAuto: '亮着就随电脑自己打开，不用你每次手点。',
    pUpdate: () => (pendingUpdate ? '有新版本到了，点一下才开始下载，下完自己重开。' : '查查仓库有没有新版，有就下完自己重开。'),
    pQuit: '先关掉小窝，放心，不会把你网锁住。',
    logHeadRow: '出岔子或者卡住会记在这，空的就说明两只都好好的。',
    logPrev: '上一页。',
    logNext: '下一页。',
    logCopy: '复制出来发我，我来查。',
    logClear: '点两下清掉旧记录。',
  });

  function renderUpdateBadge() {
    bManage.classList.toggle('hasUpdate', !!pendingUpdate);
    if (pendingUpdate) {
      ui.setTag(mVer, `有新版本 v${pendingUpdate.version}`, '');
      if (!pUpdate.disabled) pUpdate.textContent = '现在更新';
      pUpdate.classList.add('hasUpdate');
    } else {
      ui.setTag(mVer, `v${appVer}`, 'dim');
      if (!pUpdate.disabled) pUpdate.textContent = '检查更新';
      pUpdate.classList.remove('hasUpdate');
    }
  }

  function setPendingUpdate(ver) {
    const clean = ver ? String(ver).replace(/^v/i, '').trim() : '';
    pendingUpdate = clean ? { version: clean } : null;
    renderUpdateBadge();
    ui.refreshTip();
  }

  function renderManageInfo() {
    renderUpdateBadge();
    ui.setTile(pPinT, pPinS, {
      titleCls: curPin ? 'gold' : '',
      sub: curPin ? '已开 浮在最上层' : '已关 正常叠放',
      subCls: '',
    });
    ui.setTile(pAutoT, pAutoS, {
      titleCls: curAuto ? 'gold' : '',
      sub: curAuto ? '已开 随电脑启动' : '已关 仅手动打开',
      subCls: '',
    });
  }

  async function syncManageFlags() {
    if (!desk) {
      renderManageInfo();
      return;
    }
    const [pinned, autoStart, ver] = await Promise.all([
      desk.isPinned(),
      desk.isAutoStart(),
      desk.getVersion ? desk.getVersion() : Promise.resolve(''),
    ]);
    curPin = pinned;
    curAuto = autoStart;
    if (ver) appVer = ver;
    renderManageInfo();
  }

  bManage.onclick = () => {
    if (!ui.toggleHome(manage)) return;
    syncManageFlags().catch(() => {});
  };

  pPin.onclick = async () => {
    curPin = desk ? await desk.togglePin() : !curPin;
    renderManageInfo();
  };

  pAuto.onclick = async () => {
    curAuto = desk ? await desk.toggleAutoStart() : !curAuto;
    renderManageInfo();
  };

  pQuit.onclick = () => {
    if (desk && desk.quit) desk.quit();
  };

  if (desk && desk.onUpdateStatus) {
    desk.onUpdateStatus((s) => {
      if (!s) return;
      if (s.state === 'checking') pUpdate.textContent = '正在查';
      else if (s.state === 'downloading') pUpdate.textContent = `下载 ${s.pct || 0}%`;
      else if (s.state === 'installing') pUpdate.textContent = '正在装';
    });
  }

  pUpdate.onclick = async () => {
    if (!desk || !desk.update || pUpdate.disabled) return;
    pUpdate.disabled = true;
    pUpdate.textContent = pendingUpdate ? '准备下' : '正在查';
    try {
      const r = await desk.update();
      if (r && r.ok) {
        if (r.latest) {
          setPendingUpdate(null);
          Nest.updateLetter?.cancel?.();
          pUpdate.textContent = '已是最新';
          setTimeout(() => { pUpdate.disabled = false; renderUpdateBadge(); }, 2200);
        } else {
          pUpdate.textContent = '准备重开';
        }
        return;
      }
      ui.showNote(`没更上，${(r && r.msg) || '待会儿再试'}，点这关掉。`);
    } catch (e) {
      Nest.log.error(e);
      ui.showNote('没更上，查更新出了岔子，点这关掉。');
    }
    pUpdate.textContent = '没更上';
    setTimeout(() => { pUpdate.disabled = false; renderUpdateBadge(); }, 3000);
  };

  function makeEmptyLogRow() {
    const row = document.createElement('div');
    row.className = 'logRow empty';
    const crowIm = Nest.img && Nest.img.crow_shut;
    const fishIm = Nest.img && Nest.img.fish_shut;
    if (crowIm && fishIm) {
      const cv = document.createElement('canvas');
      cv.className = 'logNap';
      cv.width = 30;
      cv.height = 16;
      const g = cv.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(crowIm, 0, 16 - crowIm.height);
      g.drawImage(fishIm, 30 - fishIm.width, 16 - fishIm.height);
      row.appendChild(cv);
    }
    const label = document.createElement('span');
    label.textContent = '没出过岔子，两只都好好的';
    row.appendChild(label);
    return row;
  }

  function showLog() {
    const all = Nest.log.list();
    const paged = ui.paginate(all, page, PER_PAGE, prev, next);
    page = paged.page;
    ui.setTag(logCount, all.length ? `共 ${all.length} 条` : '暂无毛病', all.length ? 'alert' : 'dim');
    logList.replaceChildren(...(all.length ? paged.slice.map((r) => {
      const row = document.createElement('div');
      row.className = 'logRow';
      const head = document.createElement('b');
      head.textContent = `${r.time} ${r.kind}${r.times > 1 ? `，又出了 ${r.times - 1} 次` : ''}`;
      const body = document.createElement('span');
      body.textContent = r.text;
      row.append(head, body);
      return row;
    }) : [makeEmptyLogRow()]));
    ui.refreshTip();
  }

  function openForUpdate(ver) {
    if (ver) setPendingUpdate(ver);
    ui.showPanel(manage);
    syncManageFlags().catch(() => {});
  }

  Nest.manageUi = {
    setPendingUpdate,
    openForUpdate,
    getPendingUpdate: () => pendingUpdate,
  };

  bLog.onclick = () => {
    if (!ui.toggleHome(log)) return;
    page = 0;
    showLog();
  };
  prev.onclick = () => { page--; showLog(); };
  next.onclick = () => { page++; showLog(); };

  copy.onclick = async () => {
    const text = Nest.log.text() || '没有记录';
    let ok = false;
    try {
      if (desk && desk.copy) ok = await desk.copy(text);
      else if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch (e) {
      if (desk) Nest.log.error(e);
    }
    copy.textContent = ok ? '好啦' : '没成';
    setTimeout(() => { copy.textContent = '复制'; }, 1200);
  };

  clear.onclick = () => {
    if (clear.textContent !== '确定') {
      clear.textContent = '确定';
      if (clearTimer) clearTimeout(clearTimer);
      clearTimer = setTimeout(resetClearBtn, 2000);
      return;
    }
    Nest.log.clear();
    resetClearBtn();
    showLog();
  };
})();
