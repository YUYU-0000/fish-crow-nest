// 房间：跟电脑时间换天色（慢慢过渡），点窗帘拉开合上，点台灯开关（很快地过渡）
(() => {
  const TIME_FADE = 40;      // 换时间段
  const CLICK_FADE = 0.25;   // 点窗帘、台灯

  // 深夜0-4 凌晨4-6 早晨6-9 白天9-16 傍晚16-19 晚上19-24
  function timeKey(h) {
    if (h < 4) return 'deep';
    if (h < 6) return 'dawn';
    if (h < 9) return 'morning';
    if (h < 16) return 'day';
    if (h < 19) return 'dusk';
    return 'night';
  }

  // 能点的地方（画布坐标），对着 art/room.py 里画的位置
  const CURTAIN = { x0: 3, x1: 47, y0: 3, y1: 27 };     // 窗户上半截，下半截是鱼缸
  const LAMP = { x0: 52, x1: 67, y0: 16, y1: 35 };
  const inside = (r, x, y) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;

  const room = { curt: 'open', lamp: 'on', time: null, prev: null, fade: 1, fadeDur: 1 };
  const name = () => `room_${room.time}_${room.curt}_${room.lamp}`;

  // 记下换之前的样子，从它淡到新的
  function change(apply, dur) {
    const before = name();
    apply();
    if (name() === before) return;
    room.prev = before;
    room.fade = 0;
    room.fadeDur = dur;
  }

  room.update = (dt) => {
    const t = timeKey(Nest.hour());
    if (room.time === null) room.time = t;
    if (t !== room.time) change(() => { room.time = t; }, TIME_FADE);
    if (room.fade < 1) room.fade = Math.min(1, room.fade + dt / room.fadeDur);
  };

  // 点到了窗帘或台灯就换，返回有没有点中
  room.click = (x, y) => {
    if (inside(CURTAIN, x, y)) {
      change(() => { room.curt = room.curt === 'open' ? 'closed' : 'open'; }, CLICK_FADE);
      return true;
    }
    if (inside(LAMP, x, y)) {
      change(() => { room.lamp = room.lamp === 'on' ? 'off' : 'on'; }, CLICK_FADE);
      return true;
    }
    return false;
  };

  room.draw = (ctx) => {
    if (room.fade < 1) {
      ctx.drawImage(Nest.img[room.prev], 0, 0);
      ctx.globalAlpha = room.fade;
    }
    ctx.drawImage(Nest.img[name()], 0, 0);
    ctx.globalAlpha = 1;
  };

  Nest.room = room;
})();
