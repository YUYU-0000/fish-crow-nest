// 房间：跟电脑时间换天色（慢慢过渡），点窗帘拉开合上，点台灯开关（很快地过渡）
// 还有鱼缸和窝的位置：鱼缸用来判断掉没掉进水里，窝的前沿要盖在睡着的两只前面
// 给别的文件用的：Nest.room 的 curt、lamp、time、darkFor、update、draw、drawBasketFront、click、setLamp、setCurtain；
//   Nest.BOWL、Nest.inBowl、Nest.inNestCatch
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

  // 鱼缸（art/room.py 的 bx, by, r）
  Nest.BOWL = { x: 25, y: 39, r: 11 };
  Nest.inBowl = (x, y) => (x - 25) ** 2 + (y - 39) ** 2 <= 10 ** 2 && y > 39 - 6;

  // 窝的前沿（art/sleep.py 的 basket_mask），每一列从哪行盖到哪行
  const BASKET = [];
  for (let x = 88; x < 116; x++) {
    const e = ((x - 101.5) / 13.5) ** 2;
    if (e > 1) continue;
    let top = 54 + Math.round(e * 1.2);
    const bot = 64 - Math.round(e * 1.5);
    if (x >= 94 && x < 106) top = Math.min(top, 54);
    BASKET.push([x, top, bot - top + 1]);
  }

  // 丢下来时窝接得住的范围：窝口那一截，脚从上面穿过窝沿那一行（57）就算接住
  Nest.inNestCatch = (x, yBefore, yNow) => x >= 90 && x <= 113 && yBefore < 57 && yNow >= 57;

  const room = { curt: 'open', lamp: 'on', time: null, prev: null, fade: 1, fadeDur: 1, darkFor: 0 };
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
    const t = timeKey(Nest.minutes() / 60);
    if (room.time === null) room.time = t;
    if (t !== room.time) change(() => { room.time = t; }, TIME_FADE);
    if (room.fade < 1) room.fade = Math.min(1, room.fade + dt / room.fadeDur);
    // 白天窗帘拉着多久了：太久了乌鸦会去拽开（chores.js）
    room.darkFor = room.curt === 'closed' && ['morning', 'day', 'dusk'].includes(room.time) ? room.darkFor + dt : 0;
  };

  // 点到了窗帘或台灯就换，返回有没有点中
  room.click = (x, y) => {
    if (inside(CURTAIN, x, y)) {
      room.setCurtain(room.curt === 'open' ? 'closed' : 'open', CLICK_FADE);
      return true;
    }
    if (inside(LAMP, x, y)) {
      room.setLamp(room.lamp === 'on' ? 'off' : 'on', CLICK_FADE);
      return true;
    }
    return false;
  };

  // 开关灯：晚上关灯它们会早点睡；睡觉时间开灯会把睡着的晃到（life.js）
  // by 是谁开的：'user' 是你，不然是它们自己（chores.js）
  room.setLamp = (lamp, fade, by = 'user') => {
    if (lamp === room.lamp) return;
    change(() => { room.lamp = lamp; }, fade);
    if (lamp === 'off') Nest.life.lampOff();
    else Nest.life.lampOn(by);
  };
  room.setCurtain = (curt, fade) => change(() => { room.curt = curt; }, fade);

  room.draw = (ctx) => {
    if (room.fade < 1) {
      ctx.drawImage(Nest.img[room.prev], 0, 0);
      ctx.globalAlpha = room.fade;
    }
    ctx.drawImage(Nest.img[name()], 0, 0);
    ctx.globalAlpha = 1;
  };

  // 把窝的前沿从房间图上抠下来，盖在睡在窝里的两只前面
  room.drawBasketFront = (ctx, bg) => {
    for (const [x, y, h] of BASKET) ctx.drawImage(bg, x, y, 1, h, x, y, 1, h);
  };

  Nest.room = room;
})();
