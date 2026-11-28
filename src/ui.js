// 鼠标：按住屋里拖窗口，右键菜单（置顶、更新、退出）
// 以后能拎鱼和乌鸦了，按在它们身上改成拎它们，按空地才拖窗口
(() => {
  const desk = window.desk;      // 预览时没有
  if (!desk) return;

  const cvs = document.getElementById('room');
  cvs.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    cvs.setPointerCapture(ev.pointerId);
    desk.grab(ev.screenX, ev.screenY);
  });
  cvs.addEventListener('pointermove', (ev) => {
    if (cvs.hasPointerCapture(ev.pointerId)) desk.drag(ev.screenX, ev.screenY);
  });
  cvs.addEventListener('lostpointercapture', () => desk.release());

  const menu = document.getElementById('menu');
  const mPin = document.getElementById('mPin');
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
  });
  window.addEventListener('pointerdown', (ev) => {
    if (!menu.contains(ev.target)) menu.hidden = true;
  });

  mPin.onclick = async () => mPin.classList.toggle('on', await desk.togglePin());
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
