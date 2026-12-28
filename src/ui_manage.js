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
  let appVer = (mVer.textContent || '').replace(/^v/, '') || '0.2.18';

  function resetClearBtn() {
    if (clearTimer) { clearTimeout(clearTimer); clearTimer = null; }
    clear.textContent = '清空';
  }

  ui.registerGroup(bManage, [manage]);
  ui.registerGroup(bLog, [log], (except) => {
    if (except !== log) resetClearBtn();
  });

  ui.registerTips({
    mHeadRow: '这里看小窝当前版本，也能管置顶，开机自启，查更新和退出。',
    pPin: '亮金色时小窝一直浮在最上层，不会被挡住。',
    pAuto: '亮金色时开机自动打开小窝，不用每次手点。',
    pUpdate: '去仓库查有没有新版小窝，有的话自动下完重开。',
    pQuit: '先把小窝关掉，放心，不会把你电脑网络锁住。',
    logHeadRow: '小窝平时记下的报错或卡住记录，空的就是两只好好的。',
    logPrev: '看上一页记录。',
    logNext: '看下一页记录。',
    logCopy: '把这些记录复制到剪贴板，方便发给我排查。',
    logClear: '点两下确认清空当前记下的小毛病。',
  });

  function renderManageInfo() {
    if (appVer) mVer.textContent = `v${appVer}`;
    ui.setTile(pPinT, pPinS, {
      titleCls: curPin ? 'gold' : '',
      sub: curPin ? '已开 浮在最上层' : '已关 正常叠放',
      subCls: curPin ? 'gold' : '',
    });
    ui.setTile(pAutoT, pAutoS, {
      titleCls: curAuto ? 'gold' : '',
      sub: curAuto ? '已开 随电脑启动' : '已关 仅手动打开',
      subCls: curAuto ? 'gold' : '',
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
    pUpdate.textContent = '正在查';
    try {
      const r = await desk.update();
      if (r && r.ok) {
        pUpdate.textContent = r.latest ? '已是最新' : '准备重开';
        if (r.latest) setTimeout(() => { pUpdate.textContent = '检查更新'; pUpdate.disabled = false; }, 2200);
        return;
      }
      ui.showNote(`没更上，${(r && r.msg) || '请稍后再试'}，点这里关掉。`);
    } catch (e) {
      Nest.log.error(e);
      ui.showNote('没更上，检查更新时出了错，点这里关掉。');
    }
    pUpdate.textContent = '没更上';
    setTimeout(() => { pUpdate.textContent = '检查更新'; pUpdate.disabled = false; }, 3000);
  };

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
    }) : [Object.assign(document.createElement('div'), { className: 'logRow empty', textContent: '没有记录，两只都好好的' })]));
    ui.refreshTip();
  }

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
