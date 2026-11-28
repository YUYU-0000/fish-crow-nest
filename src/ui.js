// 鼠标：按住窗口四边拖窗口，右键菜单（置顶、自启、更新、记录、退出）；开着的项字是金色
// 记录：一张纸条，一页三条，翻页看，不出滚动条；复制给眠眠、清空（点两下才清）、收起
(() => {
  const desk = window.desk;      // 预览时没有
  if (!desk) return;

  // 只有贴着窗口四边（hand.js 里的 Nest.onEdge）才拖窗口；屋里归 hand.js
  const cvs = document.getElementById('room');
  const onEdge = Nest.onEdge;
  cvs.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || !onEdge(ev)) return;
    cvs.setPointerCapture(ev.pointerId);
    desk.grab(ev.screenX, ev.screenY);
  });
  cvs.addEventListener('pointermove', (ev) => {
    if (cvs.hasPointerCapture(ev.pointerId)) desk.drag(ev.screenX, ev.screenY);
    else cvs.classList.toggle('edge', onEdge(ev));
  });
  cvs.addEventListener('lostpointercapture', () => desk.release());

  const menu = document.getElementById('menu');
  const mPin = document.getElementById('mPin');
  const mAuto = document.getElementById('mAuto');
  const mUpdate = document.getElementById('mUpdate');
  const note = document.getElementById('note');
  note.onclick = () => { note.hidden = true; };

  window.addEventListener('contextmenu', async (ev) => {
    ev.preventDefault();
    menu.hidden = false;
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.min(ev.clientX, innerWidth - r.width - 2) + 'px';
    menu.style.top = Math.min(ev.clientY, innerHeight - r.height - 2) + 'px';
    mPin.classList.toggle('on', await desk.isPinned());
    mAuto.classList.toggle('on', await desk.isAutoStart());
  });
  window.addEventListener('pointerdown', (ev) => {
    if (!menu.contains(ev.target)) menu.hidden = true;
  });

  // ---------- 记录 ----------
  const log = document.getElementById('log');
  const logList = document.getElementById('logList');
  const [prev, next, copy, clear] = ['logPrev', 'logNext', 'logCopy', 'logClear'].map((id) => document.getElementById(id));
  const PER_PAGE = 3;
  let page = 0;
  function showLog() {
    const all = Nest.log.list(), pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
    page = Math.min(page, pages - 1);
    logList.replaceChildren(...(all.length ? all.slice(page * PER_PAGE, (page + 1) * PER_PAGE).map((r) => {
      const row = document.createElement('div');
      row.className = 'logRow';
      const head = document.createElement('b');
      head.textContent = `${r.time} ${r.kind}${r.times > 1 ? `，又出了 ${r.times - 1} 次` : ''}`;
      const body = document.createElement('span');
      body.textContent = r.text;
      row.append(head, body);
      return row;
    }) : [Object.assign(document.createElement('div'), { className: 'logRow empty', textContent: '没有记录，两只都好好的' })]));
    prev.disabled = page === 0;
    next.disabled = page >= pages - 1;
  }
  const closeLog = () => { log.hidden = true; clear.textContent = '清空'; };
  document.getElementById('mLog').onclick = () => {
    menu.hidden = true;
    page = 0;
    showLog();
    log.hidden = false;
  };
  prev.onclick = () => { page--; showLog(); };
  next.onclick = () => { page++; showLog(); };
  copy.onclick = async () => {                              // 复制成功按钮变"好啦"，没成功变"哎呀"
    let ok = false;
    try { ok = await desk.copy(Nest.log.text() || '没有记录'); } catch (e) { Nest.log.error(e); }
    copy.textContent = ok ? '好啦' : '哎呀';
    setTimeout(() => { copy.textContent = '复制'; }, 1200);
  };
  clear.onclick = () => {                                   // 点两下才清：第一下变"确定"，两秒内再点就清空
    if (clear.textContent !== '确定') {
      clear.textContent = '确定';
      return setTimeout(() => { clear.textContent = '清空'; }, 2000);
    }
    Nest.log.clear();
    clear.textContent = '清空';
    showLog();
  };
  document.getElementById('logClose').onclick = closeLog;
  // 点纸条外面收起来，这一下不算点到屋里的鱼和乌鸦
  window.addEventListener('pointerdown', (ev) => {
    if (log.hidden || log.contains(ev.target)) return;
    ev.stopPropagation();
    closeLog();
  }, true);

  mPin.onclick = async () => mPin.classList.toggle('on', await desk.togglePin());
  mAuto.onclick = async () => mAuto.classList.toggle('on', await desk.toggleAutoStart());
  document.getElementById('mQuit').onclick = () => desk.quit();
  mUpdate.onclick = async () => {
    if (mUpdate.disabled) return;
    mUpdate.disabled = true;
    mUpdate.textContent = '收拾';
    const r = await desk.update();
    if (r.ok) { mUpdate.textContent = '好啦'; return; }
    note.textContent = `更新失败：${r.msg}（截图给眠眠，点这里关掉）`;
    note.hidden = false;
    mUpdate.textContent = '哎呀';
    setTimeout(() => { mUpdate.textContent = '更新'; mUpdate.disabled = false; }, 3000);
  };
})();
