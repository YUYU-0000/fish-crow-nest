// 鼠标：按住窗口四边拖窗口，右键菜单（置顶、自启、更新、退出）；开着的项字是金色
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

  mPin.onclick = async () => mPin.classList.toggle('on', await desk.togglePin());
  mAuto.onclick = async () => mAuto.classList.toggle('on', await desk.toggleAutoStart());
  document.getElementById('mQuit').onclick = () => desk.quit();
  mUpdate.onclick = async () => {
    if (mUpdate.disabled) return;
    mUpdate.disabled = true;
    mUpdate.textContent = '更新中…';
    const r = await desk.update();
    if (r.ok) { mUpdate.textContent = '好了，重开'; return; }
    note.textContent = `更新失败：${r.msg}（截图给眠眠，点这里关掉）`;
    note.hidden = false;
    mUpdate.textContent = '更新失败';
    setTimeout(() => { mUpdate.textContent = '更新'; mUpdate.disabled = false; }, 3000);
  };
})();
