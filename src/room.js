// 房间：跟电脑时间换天色，换时间段时慢慢过渡；窗帘和台灯的状态也在这
(() => {
  const FADE_SEC = 40;

  // 深夜0-4 凌晨4-6 早晨6-9 白天9-16 傍晚16-19 晚上19-24
  function timeKey(h) {
    if (h < 4) return 'deep';
    if (h < 6) return 'dawn';
    if (h < 9) return 'morning';
    if (h < 16) return 'day';
    if (h < 19) return 'dusk';
    return 'night';
  }

  const room = { curt: 'open', lamp: 'on', time: null, prev: null, fade: 1 };
  const bg = (t) => Nest.img[`room_${t}_${room.curt}_${room.lamp}`];

  room.update = (dt) => {
    const t = timeKey(Nest.hour());
    if (room.time === null) room.time = t;
    if (t !== room.time) { room.prev = room.time; room.time = t; room.fade = 0; }
    if (room.fade < 1) room.fade = Math.min(1, room.fade + dt / FADE_SEC);
  };

  room.draw = (ctx) => {
    if (room.fade < 1) {
      ctx.drawImage(bg(room.prev), 0, 0);
      ctx.globalAlpha = room.fade;
    }
    ctx.drawImage(bg(room.time), 0, 0);
    ctx.globalAlpha = 1;
  };

  Nest.room = room;
})();
