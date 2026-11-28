// 小窝的画面和动作。画布 120x90 原尺寸，CSS 放大 4 倍
// 动作写法参考 cyber-nest（MIT，tweetyluckless），数值照 art/NOTES.md
(() => {
  const W = 120, H = 90;
  const FL = 78;                     // 脚踩的地板行
  const params = new URLSearchParams(location.search);
  const PREVIEW = params.has('preview');

  const cvs = document.getElementById('room');
  const ctx = cvs.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // ---------- 图 ----------
  const img = {};
  function load(name) {
    return new Promise((ok) => {
      const im = new Image();
      im.onload = () => { img[name] = im; ok(); };
      im.src = `assets/${name}.png`;
    });
  }
  const TIMES = ['deep', 'dawn', 'morning', 'day', 'dusk', 'night'];
  const names = ['crow_walk'];
  for (const t of TIMES) for (const c of ['open', 'closed']) for (const l of ['on', 'off']) names.push(`room_${t}_${c}_${l}`);

  // ---------- 时间段 ----------
  // 深夜0-4 凌晨4-6 早晨6-9 白天9-16 傍晚16-19 晚上19-24
  function timeKey(h) {
    if (h < 4) return 'deep';
    if (h < 6) return 'dawn';
    if (h < 9) return 'morning';
    if (h < 16) return 'day';
    if (h < 19) return 'dusk';
    return 'night';
  }
  const hourNow = () => (params.has('hour') ? +params.get('hour') : new Date().getHours());

  const room = { curt: 'open', lamp: 'on', time: timeKey(hourNow()), prev: null, fade: 1 };
  const FADE_SEC = 40;               // 换时间段时慢慢过渡
  const bgName = (t) => `room_${t}_${room.curt}_${room.lamp}`;

  // ---------- 乌鸦 ----------
  // 慢走 = 第一版旋转摇摆：lean 序列 [-2,-1,0,1,2,1,0,-1]，每单位 3.5 度（图集里已经转好）
  // 脚 双脚/左/右 轮换，抬脚帧身子 +1px
  const LEAN = [-2, -1, 0, 1, 2, 1, 0, -1];
  const FEET = [0, 1, 1, 0, 0, 2, 2, 0];   // 0 双脚 1 左 2 右
  const LIFT = [0, 1, 1, 0, 0, 1, 1, 0];
  const CW = 20, CH = 15, FEET_ROW = 13;
  const STEP = 0.11;                 // 每帧秒数
  const SPEED = 12;                  // 像素/秒
  const X_MIN = 12, X_MAX = 108;

  const rnd = (a, b) => a + Math.random() * (b - a);
  const crow = { x: 40, face: 1, mode: 'idle', wait: 1.5, tx: 40, t: 0 };

  function updateCrow(dt) {
    if (crow.mode === 'idle') {
      crow.wait -= dt;
      if (crow.wait <= 0) {
        let tx;
        do { tx = rnd(X_MIN, X_MAX); } while (Math.abs(tx - crow.x) < 15);
        crow.tx = tx;
        crow.face = tx > crow.x ? 1 : -1;
        crow.mode = 'walk';
        crow.t = 0;
      }
      return;
    }
    crow.t += dt;
    crow.x += crow.face * SPEED * dt;
    if ((crow.face > 0 && crow.x >= crow.tx) || (crow.face < 0 && crow.x <= crow.tx)) {
      crow.x = crow.tx;
      crow.mode = 'idle';
      crow.wait = rnd(1.5, 5);
    }
  }

  function drawCrow() {
    const k = crow.mode === 'walk' ? Math.floor(crow.t / STEP) % 8 : 3;
    const col = LEAN[k] + 2, row = FEET[k];
    const lift = crow.mode === 'walk' ? LIFT[k] : 0;
    const x = Math.round(crow.x);
    // 地上的小影子
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x - 5, FL, 10, 1);
    const top = FL - FEET_ROW - 1 - lift;
    ctx.save();
    if (crow.face < 0) {             // 原图朝右，朝左就翻过来
      ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0);
    }
    ctx.drawImage(img.crow_walk, col * CW, row * CH, CW, CH, x - CW / 2, top, CW, CH);
    ctx.restore();
  }

  // ---------- 主循环 ----------
  function update(dt) {
    const t = timeKey(hourNow());
    if (t !== room.time) { room.prev = room.time; room.time = t; room.fade = 0; }
    if (room.fade < 1) room.fade = Math.min(1, room.fade + dt / FADE_SEC);
    updateCrow(dt);
  }

  function render() {
    if (room.prev && room.fade < 1) {
      ctx.globalAlpha = 1;
      ctx.drawImage(img[bgName(room.prev)], 0, 0);
      ctx.globalAlpha = room.fade;
      ctx.drawImage(img[bgName(room.time)], 0, 0);
      ctx.globalAlpha = 1;
    } else {
      ctx.drawImage(img[bgName(room.time)], 0, 0);
    }
    drawCrow();
  }

  // ---------- 右键菜单 ----------
  const menu = document.getElementById('menu');
  const mPin = document.getElementById('mPin');
  const desk = window.desk;
  async function refreshPin() {
    if (desk) mPin.classList.toggle('on', await desk.isPinned());
  }
  window.addEventListener('contextmenu', (ev) => {
    ev.preventDefault();
    refreshPin();
    menu.hidden = false;
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.min(ev.clientX, innerWidth - r.width - 2) + 'px';
    menu.style.top = Math.min(ev.clientY, innerHeight - r.height - 2) + 'px';
  });
  window.addEventListener('pointerdown', (ev) => {
    if (!menu.contains(ev.target)) menu.hidden = true;
  });
  mPin.onclick = async () => { if (desk) mPin.classList.toggle('on', await desk.togglePin()); };
  document.getElementById('mQuit').onclick = () => desk && desk.quit();
  const mUpdate = document.getElementById('mUpdate');
  mUpdate.onclick = async () => {
    if (!desk || mUpdate.disabled) return;
    mUpdate.disabled = true;
    mUpdate.textContent = '更新中…';
    const r = await desk.update();
    if (r.ok) { mUpdate.textContent = '好了，重开'; return; }
    mUpdate.textContent = '更新失败';
    console.warn(r.msg);
    setTimeout(() => { mUpdate.textContent = '更新'; mUpdate.disabled = false; }, 3000);
  };

  // ---------- 拖窗口 ----------
  // 现在按住屋里哪里都是拖窗口；以后能拎鱼和乌鸦了，按在它们身上就改成拎它们
  function hold(el, onMove) {
    el.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || !desk) return;
      el.setPointerCapture(ev.pointerId);
      desk.grab(ev.screenX, ev.screenY);
      const move = (e) => onMove(e.screenX, e.screenY);
      const up = () => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        desk.release();
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
  }
  hold(cvs, (x, y) => desk.drag(x, y));

  // ---------- 启动 ----------
  Promise.all(names.map(load)).then(() => {
    if (PREVIEW) {
      // 预览用：外面一帧一帧推
      window.__step = (dt) => { update(dt); render(); };
      window.__ready = true;
      return;
    }
    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      update(dt);
      render();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
})();
