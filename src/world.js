// 房间天色，按位置算明暗，屋里自己会动的小东西，还有小粒子。
(() => {
  const { rnd, chance } = Nest;
  const P = () => Nest.place;
  const hasPlace = (...k) => Nest.hasPlace(...k);

  // 房间天色，窗帘和台灯开关，鱼缸和窝的位置。
  const TIME_FADE = 40;
  const CLICK_FADE = 0.25;
  const THEME_FADE = 0.42;
  const ROOM_KEY = 'nest.room';

  // 按小时切分六个房间时段。
  function timeKey(h) {
    if (h < 4) return 'deep';
    if (h < 6) return 'dawn';
    if (h < 9) return 'morning';
    if (h < 16) return 'day';
    if (h < 19) return 'dusk';
    return 'night';
  }

  const inside = (r, x, y) => !!r && x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;

  Object.defineProperty(Nest, 'BOWL', { get: () => P().bowl, configurable: true });
  Nest.inBowl = (x, y) => {
    const b = P().bowl;
    return !!b && (x - b.x) ** 2 + (y - b.y) ** 2 <= b.catchR ** 2 && y > b.y - b.catchTopOff;
  };

  let basketSrc = null;
  let basketCols = [];
  function getBasket() {
    const spec = P().nest?.basket || null;
    if (spec === basketSrc) return basketCols;
    basketSrc = spec;
    basketCols = [];
    if (!spec) return basketCols;
    for (let x = spec.x0; x < spec.x1; x++) {
      const e = ((x - spec.cx) / spec.rx) ** 2;
      if (e > 1) continue;
      let top = spec.top + Math.round(e * 1.2);
      const bot = spec.bot - Math.round(e * 1.5);
      if (x >= spec.flatX0 && x < spec.flatX1) top = Math.min(top, spec.top);
      basketCols.push([x, top, bot - top + 1]);
    }
    return basketCols;
  }

  Nest.inNestCatch = (x, yBefore, yNow) => {
    const c = P().nest?.catch;
    return !!c && x >= c.x0 && x <= c.x1 && yBefore < c.y && yNow >= c.y;
  };

  const rooms = () => Nest.ROOMS || [{ id: 'home', prefix: 'room', thumb: 'scene_home', tip: '默认小屋。' }];
  const findRoom = (id) => rooms().find((r) => r.id === id) || rooms()[0];
  const savedRoom = Nest.store.get(ROOM_KEY, null);
  const initRoom = findRoom(typeof savedRoom === 'string' ? savedRoom : null);
  if (savedRoom !== null && initRoom.id !== savedRoom) Nest.store.set(ROOM_KEY, initRoom.id);
  Nest.place = Nest.placeOf(initRoom.id);

  const room = {
    theme: initRoom.id,
    curt: 'open', lamp: 'on', time: null, prev: null, fade: 1, fadeDur: 1, darkFor: 0,
    cabinet: false, cabFade: 0, heartState: 'normal',
    sleepOrder: 'fishOuter', nightOrder: null, bedFightSleep: false,
  };
  const roomState = () => ({
    theme: room.theme,
    prefix: findRoom(room.theme).prefix,
    time: room.time,
    curt: room.curt,
    lamp: room.lamp,
  });
  const roomAsset = (st) => `${st.prefix}_${st.time}_${st.curt}_${st.lamp}`;
  const roomLook = (st) => `${st.time}_${st.curt}_${st.lamp}`;

  const maskRunsCache = new Map();
  function getMaskRuns(name) {
    let runs = maskRunsCache.get(name);
    if (runs) return runs;
    const im = Nest.img[name];
    if (!im) return [];
    const src = readImgPixels(im);
    runs = [];
    for (let y = 0; y < src.h; y++) {
      let x = 0;
      while (x < src.w) {
        while (x < src.w && !src.data[(y * src.w + x) * 4 + 3]) x++;
        const x0 = x;
        while (x < src.w && src.data[(y * src.w + x) * 4 + 3]) x++;
        if (x > x0) runs.push([x0, y, x - x0]);
      }
    }
    maskRunsCache.set(name, runs);
    return runs;
  }

  room.drawMask = (ctx, bg, name) => {
    for (const [x, y, w] of getMaskRuns(name)) ctx.drawImage(bg, x, y, w, 1, x, y, w, 1);
  };

  room.resetNightOrder = () => {
    room.nightOrder = null;
    room.sleepOrder = 'fishOuter';
    room.bedFightSleep = false;
  };
  room.resolveSleepOrder = (who) => {
    if (!P().nest?.crowOuter) { room.sleepOrder = 'fishOuter'; return 'fishOuter'; }
    if (!room.nightOrder) {
      if (who === 'both') room.nightOrder = Math.random() < 0.5 ? 'fishOuter' : 'crowOuter';
      else if (who === Nest.crow) room.nightOrder = 'crowOuter';
      else if (who === Nest.fish) room.nightOrder = 'fishOuter';
    }
    room.sleepOrder = room.nightOrder || 'fishOuter';
    return room.sleepOrder;
  };
  room.setSleepOrder = (order) => {
    if (order !== 'fishOuter' && order !== 'crowOuter') return;
    room.nightOrder = order;
    room.sleepOrder = order;
    room.syncTentSleepPos();
  };
  room.isCrowOuterActive = () =>
    !!P().nest?.crowOuter && room.sleepOrder === 'crowOuter' && !!Nest.crow?.inNest() && !!Nest.fish?.inNest();
  room.isBedFightSleepActive = () => {
    if (!room.bedFightSleep) return false;
    if (room.theme === 'tent' && Nest.crow?.asleepInNest?.() && Nest.fish?.asleepInNest?.()) return true;
    room.bedFightSleep = false;
    room.syncTentSleepPos();
    return false;
  };
  room.nestSlot = (c, forceOrder = null) => {
    const np = P().nest;
    if (!np) return null;
    const base = np[c.name];
    const useCrowOuter = !!np.crowOuter && (forceOrder === 'crowOuter' || (!forceOrder && room.isCrowOuterActive()));
    if (!useCrowOuter) return base;
    return { ...base, ...np.crowOuter[c.name] };
  };
  room.syncTentSleepPos = () => {
    if (!P().nest?.crowOuter || !Nest.crow || !Nest.fish) return;
    if (room.bedFightSleep) {
      if (room.theme === 'tent' && Nest.crow.asleepInNest() && Nest.fish.asleepInNest()) return;
      room.bedFightSleep = false;
    }
    for (const c of Nest.creatures) {
      if (!c.inNest() || c.state === 'jump') continue;
      const sl = room.nestSlot(c);
      if (sl) { c.x = sl.x; c.y = sl.y; }
    }
  };
  Nest.onDrop((who, isPickUp) => {
    if (isPickUp && room.bedFightSleep) {
      room.bedFightSleep = false;
      room.syncTentSleepPos();
    }
  });

  // 鱼缸下的推拉小木柜，拉开时左门滑进右门后面。
  const CABINET_CLOSED_ART = {
    rows: [
      'hhhhhhhhhhvHHHHHHHHHHH',
      'mmmmmmmmmmvLDDDDDDDDDD',
      'mmmmmmmmPmvLDPDDDDDDDD',
      'mmmmmmmmQmvLDQDDDDDDDD',
      'mmmmmmmmmmvLDDDDDDDDDD',
    ],
    pal: {
      h: '#5C331B', m: '#7F4F2F', v: '#5C331B',
      H: '#6A4026', D: '#8A5533', L: '#A06B43',
      P: '#F0CE86', Q: '#C9994A',
    },
  };
  const CABINET_OPEN_ART = {
    rows: [
      'ttttttttttdHHHHHHHHHHH',
      'bbbbbbbbbbdLDDDDDDDDDD',
      'bEFFFEbbbbdLDPDDDDDDDD',
      'bFEWEFbYGbdLDQDDDDDDDD',
      'sFFFFFsyYsdLDDDDDDDDDD',
    ],
    pal: {
      t: '#27140B', b: '#3B2114', s: '#51311E', d: '#2E190E',
      H: '#6A4026', D: '#8A5533', L: '#A06B43',
      P: '#F0CE86', Q: '#C9994A',
      F: '#F6E7D2', E: '#DFCBAF', W: '#F07A8E',
      Y: '#FFCF4A', G: '#FFF4C2', y: '#D69B32',
    },
  };
  // 墙上相框爱心不同网络状态的贴图。
  const HEART_ART = {
    drift: {
      rows: [
        'CCCCCCCCCCC',
        'CSCooCooCCC',
        'CCoPPoPPoCC',
        'CCoPPPPPoCC',
        'CCCoPPPoCCC',
        'CCCCoPoCCCS',
        'CCCCCCCCCCC',
      ],
      pal: { C: '#F6E7CC', o: '#2B5B7D', P: '#7CC0E8', S: '#FFE27A' },
    },
    alert: {
      rows: [
        'CCCCCCCCCCC',
        'CCCooCooCCC',
        'CCoWWoWWoCC',
        'CCoWWWWWoCC',
        'CCCoWWWoCCC',
        'CCCCoWoCCCC',
        'CCCCCCCCCCC',
      ],
      pal: { C: '#F6E7CC', o: '#8A7A6C', W: '#FFFFFF' },
    },
  };

  function changeRoom(apply, dur) {
    const before = roomState();
    apply();
    const after = roomState();
    if (!before.time || roomAsset(after) === roomAsset(before)) return;
    room.prev = before;
    room.fade = 0;
    room.fadeDur = dur;
  }

  room.update = (dt) => {
    const t = timeKey(Nest.minutes() / 60);
    if (room.time === null) room.time = t;
    if (t !== room.time) changeRoom(() => { room.time = t; }, TIME_FADE);
    if (room.fade < 1) room.fade = Math.min(1, room.fade + dt / room.fadeDur);
    const cabGoal = room.cabinet ? 1 : 0;
    if (room.cabFade !== cabGoal) {
      const step = dt / CLICK_FADE;
      room.cabFade = cabGoal > room.cabFade ? Math.min(1, room.cabFade + step) : Math.max(0, room.cabFade - step);
    }
    // 白天拉着窗帘太久，乌鸦会自己去拽开。
    room.darkFor = hasPlace('window') && room.curt === 'closed' && ['morning', 'day', 'dusk'].includes(room.time) ? room.darkFor + dt : 0;
  };

  room.click = (x, y) => {
    const pl = P();
    if (Nest.visitors?.clickFront?.(x, y)) return true;
    if (Nest.notes?.click?.(x, y)) return true;
    if (Nest.visitors?.click?.(x, y)) return true;
    if (Nest.roomShows?.click?.(x, y)) return true;
    if (inside(pl.window?.hit, x, y)) {
      room.setCurtain(room.curt === 'open' ? 'closed' : 'open', CLICK_FADE);
      return true;
    }
    if (inside(pl.lamp?.hit, x, y)) {
      room.setLamp(room.lamp === 'on' ? 'off' : 'on', CLICK_FADE);
      return true;
    }
    if (inside(pl.cabinet?.hit, x, y)) {
      room.setCabinet(!room.cabinet);
      Nest.onCabinetToggle?.(room.cabinet);
      return true;
    }
    if (inside(pl.heart?.hit, x, y)) {
      Nest.onHeartClick?.();
      return true;
    }
    return false;
  };
  room.isHotspot = (x, y) => {
    const pl = P();
    return inside(pl.cabinet?.hit, x, y) || inside(pl.heart?.hit, x, y) || !!Nest.notes?.hit?.(x, y) || !!Nest.visitors?.isHotspot?.(x, y) || !!Nest.roomShows?.isHotspot?.(x, y);
  };

  room.setCabinet = (open, instant = false) => {
    room.cabinet = !!open;
    if (instant) room.cabFade = room.cabinet ? 1 : 0;
  };
  room.setHeartState = (state) => {
    room.heartState = state === 'drift' || state === 'alert' ? state : 'normal';
  };

  const themeHooks = [];
  room.onThemeChange = (fn) => { if (typeof fn === 'function') themeHooks.push(fn); };
  room.setTheme = (id, dur = THEME_FADE) => {
    const next = rooms().find((r) => r.id === id);
    if (!next) return false;
    const oldTheme = room.theme;
    const changed = next.id !== oldTheme;
    if (changed) {
      const snapSleep = (c) => (c ? {
        inBed: c.inBed(),
        napping: c.napping,
        napTarget: c.napTarget,
        napId: c.napId,
        night: c.night,
        sleepImg: c.sleepImg,
      } : null);
      const savedSleep = { crow: snapSleep(Nest.crow), fish: snapSleep(Nest.fish) };

      if (Nest.hand) {
        Nest.hand.holding = null;
        Nest.hand.pending = null;
        Nest.hand.press = null;
      }
      Nest.blanket = null;
      Nest.visitors?.onRoomLeave?.();
      Nest.roomShows?.onRoomLeave?.();
      Nest.updateLetter?.onRoomLeave?.();
      if (Nest.crow) Nest.crow.clearActive(false);
      if (Nest.fish) Nest.fish.clearActive(false);
      Nest.props?.saveRoom?.(oldTheme);
      Nest.gramo?.saveRoom?.(oldTheme);
      Nest.shineActs?.saveRoom?.(oldTheme);
      Nest.trinkets?.saveRoom?.(oldTheme);
      Nest.feed?.clearTreats?.();

      const apply = () => {
        room.theme = next.id;
        Nest.place = Nest.placeOf(next.id);
      };
      if (dur > 0) changeRoom(apply, dur);
      else { apply(); room.prev = null; room.fade = 1; }

      room.resetNightOrder();
      Nest.props?.loadRoom?.(next.id);
      Nest.gramo?.loadRoom?.(next.id);
      Nest.shineActs?.loadRoom?.(next.id);
      Nest.trinkets?.loadRoom?.(next.id);
      Nest.notes?.loadRoom?.(next.id);
      Nest.roomShows?.loadRoom?.(next.id);
      Nest.updateLetter?.onRoomEnter?.(next.id);

      const cSleep = savedSleep.crow?.inBed;
      const fSleep = savedSleep.fish?.inBed;
      if (cSleep && fSleep && P().nest?.crowOuter) room.resolveSleepOrder('both');

      for (const c of Nest.creatures || []) {
        const ss = savedSleep[c.name];
        c.vx = c.vy = c.sq = c.sqv = c.wig = 0;
        c.act = null;
        c.pose = null;
        c.jump = null;
        c.then = null;
        c.busy = null;
        c.pair = null;
        if (ss && ss.inBed && hasPlace('nest')) {
          const sl = room.nestSlot(c, cSleep && fSleep ? room.sleepOrder : 'fishOuter');
          c.x = sl.x;
          c.y = sl.y;
          c.face = sl.face;
          c.floorBed = false;
          c.napping = ss.napping;
          c.napTarget = ss.napTarget;
          c.napId = ss.napId;
          c.night = ss.night;
          c.sleepImg = ss.sleepImg;
          c.setState('sleep');
        } else {
          const pl = P()[c.name];
          c.x = pl.x;
          c.y = pl.floor;
          c.face = c.nativeFace;
          c.floorBed = false;
          c.napping = false;
          c.napTarget = 0;
          c.sleepImg = null;
          c.idle(rnd(1, 2.5));
        }
      }
      Nest.wardrobe?.refresh?.();
    }
    Nest.store.set(ROOM_KEY, room.theme);
    if (changed) {
      for (const fn of themeHooks) fn(room.theme);
    }
    return changed;
  };

  room.setLamp = (lamp, fade, by = 'user') => {
    if (!hasPlace('lamp') || lamp === room.lamp) return;
    changeRoom(() => { room.lamp = lamp; }, fade);
    if (lamp === 'off') Nest.life.lampOff();
    else Nest.life.lampOn(by);
  };
  room.setCurtain = (curt, fade) => {
    if (!hasPlace('window')) return;
    changeRoom(() => { room.curt = curt; }, fade);
  };

  const cabBuf = document.createElement('canvas');
  cabBuf.width = 22; cabBuf.height = 5;
  const cabCtx = cabBuf.getContext('2d');
  const lookBuf = document.createElement('canvas');
  lookBuf.width = 120; lookBuf.height = 90;
  const lookCtx = lookBuf.getContext('2d', { alpha: false });
  const cleanRoomCache = new Map();

  // 首次读取开窗底图时抹平静态云，窗帘与天色过渡由动态云层负责。
  function roomImg(st) {
    const name = roomAsset(st);
    const raw = Nest.img[name] || Nest.img[`${rooms()[0].prefix}_${st.time}_${st.curt}_${st.lamp}`];
    if (!raw) return raw;
    const baked = st.prefix === 'room' && st.curt === 'open' ? BAKED[st.time] : null;
    if (!baked) return raw;
    let cv = cleanRoomCache.get(name);
    if (cv) return cv;
    cv = document.createElement('canvas');
    cv.width = raw.width; cv.height = raw.height;
    const c = cv.getContext('2d');
    c.drawImage(raw, 0, 0);
    for (const [x, y] of baked) {
      if (glassAt(x, y)) c.drawImage(raw, 23, y, 1, 1, x, y, 1, 1);
    }
    cleanRoomCache.set(name, cv);
    return cv;
  }

  function paintRoomLayer(ctx, st) {
    const img = roomImg(st);
    if (!img) return;
    ctx.globalAlpha = 1;
    ctx.drawImage(img, 0, 0);
    const pl = Nest.placeOf(st.theme);
    if (st.curt === 'open' && pl.window && !pl.window.staticSky) drawOpenWindow(ctx, img, st.time);
  }

  // 小木柜先按单一光影合成开合状态，再跟着房间渐变过渡明暗。
  function drawCabinetForLook(ctx, look, alpha) {
    const cab = P().cabinet;
    if (!cab) return;
    if (cab.openImg) {
      if (room.cabFade <= 0) return;
      const im = Nest.img[cab.openImg];
      if (!im) return;
      ctx.globalAlpha = alpha * room.cabFade;
      ctx.drawImage(litImage(cab.openImg, im, cab.x, cab.y, look), cab.x, cab.y);
      return;
    }
    cabCtx.clearRect(0, 0, 22, 5);
    cabCtx.globalAlpha = 1;
    cabCtx.drawImage(litSprite('cabinet_closed', CABINET_CLOSED_ART, cab.x, cab.y, look), 0, 0);
    if (room.cabFade > 0) {
      cabCtx.globalAlpha = room.cabFade;
      cabCtx.drawImage(litSprite('cabinet_open', CABINET_OPEN_ART, cab.x, cab.y, look), 0, 0);
      cabCtx.globalAlpha = 1;
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(cabBuf, cab.x, cab.y);
  }

  const HEART_PIX_COL = { drift: '#7CC0E8', alert: '#FFFFFF' };

  const roomLooks = () => {
    const now = `${room.time}_${room.curt}_${room.lamp}`;
    if (room.fade < 1 && room.prev) {
      const prevLook = roomLook(room.prev);
      if (prevLook !== now) return [[prevLook, 1], [now, room.fade]];
    }
    return [[now, 1]];
  };
  room.looks = roomLooks;

  room.draw = (ctx) => {
    const cur = roomState();
    const themeFade = room.fade < 1 && room.prev && room.prev.theme !== room.theme ? room.fade : 1;
    if (room.fade < 1 && room.prev) {
      paintRoomLayer(ctx, room.prev);
      paintRoomLayer(lookCtx, cur);
      ctx.globalAlpha = room.fade;
      ctx.drawImage(lookBuf, 0, 0);
    } else {
      paintRoomLayer(ctx, cur);
    }
    const heartArt = HEART_ART[room.heartState];
    const ht = P().heart;
    for (const [look, alpha] of roomLooks()) {
      drawCabinetForLook(ctx, look, alpha * themeFade);
      if (ht && ht.pixels) {
        const col = HEART_PIX_COL[room.heartState];
        if (col) {
          const [time, curt, lamp] = look.split('_');
          const rgb = hex(col);
          ctx.globalAlpha = alpha * themeFade;
          for (const [px, py] of ht.pixels) {
            const [r, g, b] = lightPx(rgb, px, py, time, curt, lamp);
            ctx.fillStyle = `rgb(${r},${g},${b})`;
            ctx.fillRect(px, py, 1, 1);
          }
        }
      } else if (heartArt && ht) {
        ctx.globalAlpha = alpha * themeFade;
        ctx.drawImage(litSprite(`heart_${room.heartState}`, heartArt, ht.x, ht.y, look), ht.x, ht.y);
      }
    }
    ctx.globalAlpha = 1;
  };

  room.drawBasketFront = (ctx, bg) => {
    for (const [x, y, h] of getBasket()) ctx.drawImage(bg, x, y, 1, h, x, y, 1, h);
  };

  Nest.room = room;

  // 屋里的明暗，按房间同款灯光给小物件逐格上色。
  const AMB = {
    deep: [0.42, 0.45, 0.7], dawn: [0.62, 0.62, 0.8], morning: [1, 0.95, 0.93],
    day: [1.02, 0.99, 0.95], dusk: [1, 1, 1], night: [0.5, 0.54, 0.78],
  };

  function lightPx(rgb, x, y, time, curt, lamp) {
    let [r, g, b] = rgb;
    const lp = P().lamp?.pos;
    const d = lp ? Math.hypot(x - lp.x, y - lp.y) : 999;
    if (lamp === 'on') {
      const k = Math.max(0, 1 - d / 60) ** 1.6 * 0.55;
      r = r * (1 + k * 0.62) + k * 6;
      g = g * (1 + k * 0.5) + k * 3;
      b *= 1 + k * 0.3;
      const top = Math.max(r, g, b);
      const cap = top > 250 ? 250 / top : 1;
      r = Math.floor(r * cap);
      g = Math.floor(g * cap);
      b = Math.floor(b * cap);
    }
    let amb = AMB[time];
    if ((time === 'night' || time === 'deep') && lamp === 'off') amb = [0.3, 0.33, 0.52];
    if (time === 'dusk' && lamp === 'off') amb = [0.78, 0.76, 0.86];
    const open = amb;
    if (curt === 'closed') amb = amb.map((a) => a * (['morning', 'day', 'dusk'].includes(time) ? 0.72 : 0.75));
    const lift = lamp === 'on' && open[0] < 1 ? Math.max(0, 1 - d / 70) ** 0.9 : 0;
    const m = amb.map((a, i) => a + Math.max(0, 1 - open[i]) * lift * 0.85);
    r = Math.min(255, Math.floor(r * m[0]));
    g = Math.min(255, Math.floor(g * m[1]));
    b = Math.min(255, Math.floor(b * m[2]));
    if (!P().window?.staticSky && time === 'day' && curt === 'open' && y >= 62) {
      const t = y - 62;
      if (14 + t * 1.1 <= x && x <= 40 + t * 1.6) {
        r = Math.min(255, Math.floor(r * 1.18));
        g = Math.min(255, Math.floor(g * 1.12));
      }
    }
    return [r, g, b];
  }

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const spriteCache = new Map();
  const imgDataCache = new WeakMap();

  function readImgPixels(im) {
    let rec = imgDataCache.get(im);
    if (rec) return rec;
    const w = im.width, h = im.height;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    c.drawImage(im, 0, 0);
    rec = { w, h, data: c.getImageData(0, 0, w, h).data };
    imgDataCache.set(im, rec);
    return rec;
  }

  function litImage(id, im, x0, y0, look, strength = 1) {
    const key = `im|${room.theme}|${id}|${x0}|${y0}|${look}|${strength}`;
    let cv = spriteCache.get(key);
    if (cv) return cv;
    if (spriteCache.size > 400) spriteCache.clear();
    const [time, curt, lamp] = look.split('_');
    const src = readImgPixels(im);
    cv = document.createElement('canvas');
    cv.width = src.w; cv.height = src.h;
    const c = cv.getContext('2d'), out = c.createImageData(src.w, src.h);
    const sd = src.data, od = out.data;
    for (let y = 0; y < src.h; y++) {
      for (let x = 0; x < src.w; x++) {
        const i = (y * src.w + x) * 4;
        if (!sd[i + 3]) continue;
        const [lr, lg, lb] = lightPx([sd[i], sd[i + 1], sd[i + 2]], x0 + x, y0 + y, time, curt, lamp);
        if (strength < 1) {
          od[i] = Math.round(sd[i] + (lr - sd[i]) * strength);
          od[i + 1] = Math.round(sd[i + 1] + (lg - sd[i + 1]) * strength);
          od[i + 2] = Math.round(sd[i + 2] + (lb - sd[i + 2]) * strength);
        } else {
          od[i] = lr; od[i + 1] = lg; od[i + 2] = lb;
        }
        od[i + 3] = sd[i + 3];
      }
    }
    c.putImageData(out, 0, 0);
    spriteCache.set(key, cv);
    return cv;
  }

  function drawLitImage(ctx, id, im, x0, y0, alpha = 1, strength = 1) {
    if (!im || alpha <= 0.01) return;
    const rx = Math.round(x0), ry = Math.round(y0);
    const prev = ctx.globalAlpha;
    if (alpha >= 0.99 || room.fade >= 1 || !room.prev) {
      for (const [look, a] of roomLooks()) {
        ctx.globalAlpha = prev * alpha * a;
        ctx.drawImage(litImage(id, im, rx, ry, look, strength), rx, ry);
      }
    } else {
      ctx.globalAlpha = prev * alpha;
      ctx.drawImage(litImage(id, im, rx, ry, `${room.time}_${room.curt}_${room.lamp}`, strength), rx, ry);
    }
    ctx.globalAlpha = prev;
  }

  function litSprite(id, art, x0, y0, look) {
    const key = `${room.theme}|${id}|${x0}|${y0}|${look}`;
    let cv = spriteCache.get(key);
    if (cv) return cv;
    if (spriteCache.size > 400) spriteCache.clear();
    const [time, curt, lamp] = look.split('_');
    const w = art.rows[0].length, h = art.rows.length;
    cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const c = cv.getContext('2d'), im = c.createImageData(w, h);
    art.rows.forEach((row, y) => {
      for (let x = 0; x < w; x++) {
        const col = art.pal[row[x]];
        if (!col) continue;
        const [r, g, b] = lightPx(hex(col), x0 + x, y0 + y, time, curt, lamp);
        const i = (y * w + x) * 4;
        im.data[i] = r; im.data[i + 1] = g; im.data[i + 2] = b; im.data[i + 3] = 255;
      }
    });
    c.putImageData(im, 0, 0);
    spriteCache.set(key, cv);
    return cv;
  }

  function shadowLum(x, y) {
    const sample = (look) => {
      const [time, curt, lamp] = look.split('_');
      const [r, g, b] = lightPx([255, 255, 255], x, y, time, curt, lamp);
      return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    };
    const cur = `${room.time}_${room.curt}_${room.lamp}`;
    const curL = sample(cur);
    if (room.fade < 1 && room.prev) {
      const prevLook = roomLook(room.prev);
      if (prevLook !== cur) return sample(prevLook) * (1 - room.fade) + curL * room.fade;
    }
    return curL;
  }

  function drawShadow(ctx, cx, gy, opts = null) {
    const lift = Math.max(0, opts?.lift || 0);
    if (lift > 24) return;
    const baseHalf = opts?.half || 4;
    const alphaMul = opts?.alpha ?? 1;
    if (alphaMul <= 0.01) return;

    const x = Math.round(cx);
    const y = Math.round(gy);
    const liftScale = Math.max(0.35, 1 - lift * 0.045);
    const liftFade = Math.max(0.25, 1 - lift * 0.035);
    const h = Math.max(2, Math.round(baseHalf * liftScale));

    const hasWin = hasPlace('window');
    const hasLamp = hasPlace('lamp') && room.lamp === 'on';
    const sunOn = hasWin && room.curt === 'open' && (['morning', 'day'].includes(room.time) || (room.time === 'dusk' && !hasLamp));
    const lampOn = !sunOn && hasLamp;
    const lum = shadowLum(x, y);

    let r1L = x - h;
    let r1R = x + h;
    let r2L = null;
    let r2R = null;
    let a1;

    if (sunOn) {
      const win = P().window;
      const winX = win?.hit ? (win.hit.x0 + win.hit.x1) / 2 : 25;
      const dir = winX <= 60 ? 1 : -1;
      const drag = Math.max(1, Math.round(3 * liftScale));
      if (dir > 0) r1R = x + h + drag;
      else r1L = x - h - drag;
      r2L = r1L + dir * drag;
      r2R = r1R + dir * drag;
      a1 = Nest.clamp(0.14 + lum * 0.21, 0.14, 0.42);
    } else if (lampOn) {
      const lp = P().lamp?.pos;
      const lampX = lp ? lp.x : 61;
      const dx = x - lampX;
      const adx = Math.abs(dx);
      const dir = dx >= 0 ? 1 : -1;
      const rawStretch = adx < 6 ? Math.round(adx * 0.5) : Math.min(7, Math.round(2.5 + adx / 7));
      const stretch = Math.round(rawStretch * liftScale);
      if (stretch > 0) {
        if (dir > 0) {
          r1R = x + h + stretch;
          r2L = r1L + Math.min(3, stretch);
          r2R = r1R + 1;
        } else {
          r1L = x - h - stretch;
          r2L = r1L - 1;
          r2R = r1R - Math.min(3, stretch);
        }
      } else {
        r2L = x - Math.max(1, h - 1);
        r2R = x + Math.max(1, h - 1);
      }
      const distFade = Math.max(0.55, 1 - adx / 75);
      a1 = Nest.clamp((0.22 + lum * 0.35) * distFade, 0.14, 0.42);
    } else {
      a1 = Nest.clamp(0.10 + lum * 0.26, 0.14, 0.26);
    }

    const finalA1 = a1 * liftFade * alphaMul;
    ctx.fillStyle = `rgba(20,10,6,${finalA1.toFixed(3)})`;
    if (opts?.exact) {
      ctx.fillRect(Math.round(opts.x), y, Math.max(1, Math.round(opts.w)), 1);
      return;
    }
    ctx.fillRect(r1L, y, Math.max(1, r1R - r1L), 1);
    if (r2L !== null && r2R > r2L) {
      ctx.fillStyle = `rgba(20,10,6,${(finalA1 * 0.5).toFixed(3)})`;
      ctx.fillRect(r2L, y + 1, r2R - r2L, 1);
    }
  }

  Nest.light = { lightPx, sprite: litSprite, image: litImage, drawImage: drawLitImage, shadow: drawShadow };
  Nest.drawShadow = drawShadow;

  // 屋里自己会动的小东西，包括阳光灰，鱼缸泡泡，热气，窗外云鸟流星，窗帘和相框。
  const isDay = () => ['morning', 'day', 'dusk'].includes(room.time);

  function glassAt(x, y) {
    if (x < 10 || x > 39 || y < 10 || y > 28) return false;
    if (x === 24 || x === 25 || y === 24 || y === 25) return false;
    const w = y < 22 ? 8 : Math.max(4, 8 - Math.floor((y - 22) / 6));
    if (x < 5 + w || x > 44 - w) return false;
    const b = P().bowl;
    return !b || (x - b.x) ** 2 + (y - b.y) ** 2 > b.r * b.r;
  }
  const dot = (ctx, x, y, color) => { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const glassDot = (ctx, x, y, color) => { if (glassAt(Math.round(x), Math.round(y))) dot(ctx, x, y, color); };
  const copy = (ctx, bg, sx, sy, dx, dy, w = 1, h = 1) => ctx.drawImage(bg, sx, sy, w, h, dx, dy, w, h);

  // 阳光里的灰。
  const motes = [];
  const beamX = (y) => (y < 62 ? [12 + (y - 44) * 0.1, 38 + (y - 44) * 0.1] : [14 + (y - 62) * 1.1, 40 + (y - 62) * 1.6]);
  const inBeam = (x, y) => { const [a, b] = beamX(y); return x >= a && x <= b; };
  function updateMotes(dt) {
    const on = hasPlace('window') && !P().window.staticSky && room.time === 'day' && room.curt === 'open';
    while (on && motes.length < 9) {
      const y = rnd(46, 86), [a, b] = beamX(y);
      motes.push({ x: rnd(a, b), y, vx: rnd(-1, 1.5), vy: rnd(-1.2, 0.6), ph: rnd(0, 6) });
    }
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      m.x += m.vx * dt; m.y += m.vy * dt; m.ph += dt;
      if (!on || !inBeam(m.x, m.y) || m.y < 44 || m.y > 88) motes.splice(i, 1);
    }
  }
  function drawMotes(ctx) {
    for (const m of motes) {
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(m.ph * 2);
      dot(ctx, m.x, m.y, '#FFF3D0');
    }
    ctx.globalAlpha = 1;
  }

  // 鱼缸里的泡泡和摆动水草。
  const bubbles = [];
  let bubbleWait = rnd(1, 3);
  function updateBowl(dt) {
    const bub = P().bowl?.bubble;
    if (!bub) { bubbles.length = 0; return; }
    bubbleWait -= dt;
    if (bubbleWait <= 0) {
      bubbleWait = rnd(2, 4);
      const n = 2 + Math.floor(Math.random() * 2);
      for (let k = 0; k < n; k++) bubbles.push({ x: bub.x, y: bub.y + k * 2, wob: rnd(0, 6) });
    }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.y -= 6 * dt; b.wob += dt * 4;
      if (b.y < bub.top) bubbles.splice(i, 1);
    }
  }
  function drawBowl(ctx, bg) {
    const weed = P().bowl?.weed;
    if (!weed) return;
    const sway = Math.round(Math.sin(Nest.clock * 1.3));
    if (sway) {
      for (const [x, y] of weed) {
        copy(ctx, bg, x - sway, y, x, y);
        copy(ctx, bg, x, y, x + sway, y);
      }
    }
    for (const b of bubbles) dot(ctx, b.x + Math.round(Math.sin(b.wob) * 0.6), b.y, '#E6F3F6');
  }

  // 杯子冒热气。
  const steam = [];
  let steamWait = 1;
  function updateSteam(dt) {
    const cup = P().cup;
    if (!cup) { steam.length = 0; return; }
    steamWait -= dt;
    const often = ['morning', 'dusk'].includes(room.time);
    if (steamWait <= 0) {
      steamWait = often ? rnd(0.8, 1.6) : rnd(2, 4);
      steam.push({ x: cup.x, y: cup.y, age: 0, ph: rnd(0, 6) });
    }
    for (let i = steam.length - 1; i >= 0; i--) {
      const s = steam[i];
      s.age += dt; s.y -= 4 * dt;
      if (s.age > 1.6) steam.splice(i, 1);
    }
  }
  function drawSteam(ctx) {
    for (const s of steam) {
      ctx.globalAlpha = 0.5 * (1 - s.age / 1.6);
      dot(ctx, s.x + Math.round(Math.sin(s.ph + s.age * 4) * 0.8), s.y, '#FFFFFF');
    }
    ctx.globalAlpha = 1;
  }

  // 窗外的云，小鸟，星星和流星。
  const BAKED = {
    day: [[15, 15], [31, 19]].flatMap(([x, y]) => [
      ...[0, 1, 2, 3, 4, 5].flatMap((dx) => [[x + dx, y], [x + dx, y + 1]]), [x + 1, y - 1], [x + 2, y - 1], [x + 3, y - 1],
    ]),
    morning: [[13, 16], [14, 16], [15, 16], [16, 16], [17, 16], [18, 16], [14, 15], [15, 15], [16, 15]],
  };
  const BIG_CLOUD = ['...###.....', '.######.##.', '###########', '.#########.'];
  const SMALL_CLOUD = ['..###...', '.######.', '########'];
  const clouds = [
    { shape: BIG_CLOUD, x: 12, y: 13, speed: 0.8 },
    { shape: SMALL_CLOUD, x: 30, y: 18, speed: 1.3 },
  ];
  const CLOUD_TONES = {
    deep: ['#4A5488', '#262E58', '#1C2246'],
    dawn: ['#E8B8C8', '#8A7AA8', '#6E6290'],
    morning: ['#FFF4EC', '#FBE0D0', '#EEC6B8'],
    day: ['#FFFFFF', '#FFFFFF', '#E3EEF8'],
    dusk: ['#FFE0B0', '#F6C0A8', '#E0A090'],
    night: ['#5A649A', '#2E3868', '#232C58'],
  };
  let bird = null, birdWait = rnd(15, 40);
  let shoot = null, shootWait = rnd(60, 180);
  const STARS = {
    night: [[14, 13], [33, 15], [19, 18], [29, 12], [12, 20], [36, 21], [22, 12], [31, 19]],
    deep: [[14, 13], [33, 15], [19, 18], [29, 12], [12, 20], [36, 21], [22, 12], [31, 19], [11, 15], [27, 17], [37, 12], [17, 22], [34, 25]],
    dawn: [[14, 12], [29, 11]],
  };
  function updateWindow(dt) {
    if (!hasPlace('window') || P().window.staticSky) { bird = null; shoot = null; return; }
    for (const c of clouds) {
      c.x += c.speed * dt;
      if (c.x > 42) c.x = 10 - c.shape[0].length;
    }
    if (isDay()) {
      birdWait -= dt;
      if (!bird && birdWait <= 0) { bird = { x: 8, y: rnd(14, 22), dir: 1 }; birdWait = rnd(20, 60); }
    }
    if (bird) { bird.x += 14 * dt; bird.y += Math.sin(bird.x / 3) * 0.05; if (bird.x > 42) bird = null; }
    if (room.time === 'night' || room.time === 'deep') {
      shootWait -= dt;
      if (!shoot && shootWait <= 0) {
        shoot = { x: rnd(14, 30), y: 11, age: 0 };
        shootWait = rnd(90, 240);
        if (room.curt === 'open') Nest.ambient.onShoot?.();
        Nest.alert.sawStar();
      }
    }
    if (shoot) { shoot.age += dt; shoot.x += 26 * dt; shoot.y += 13 * dt; if (shoot.age > 0.6) shoot = null; }
  }
  function drawOpenWindow(ctx, baseImg, time) {
    const stars = STARS[time];
    if (stars) {
      stars.forEach(([x, y], i) => {
        if (Math.sin(Nest.clock * 1.7 + i * 2.3) > 0.85 && glassAt(x, y)) copy(ctx, baseImg, x + 1, y, x, y);
      });
    }
    if (shoot && (time === 'night' || time === 'deep')) {
      for (let k = 0; k < 3; k++) {
        ctx.globalAlpha = (1 - shoot.age / 0.6) * (1 - k * 0.3);
        glassDot(ctx, shoot.x - k * 2, shoot.y - k, '#FFF6D8');
      }
      ctx.globalAlpha = 1;
    }
    const tones = CLOUD_TONES[time];
    if (tones) {
      for (const c of clouds) {
        c.shape.forEach((row, dy) => {
          for (let dx = 0; dx < row.length; dx++) {
            if (row[dx] !== '#') continue;
            const lit = dy === 0 || c.shape[dy - 1][dx] !== '#';
            glassDot(ctx, c.x + dx, c.y + dy, lit ? tones[0] : dy === c.shape.length - 1 ? tones[2] : tones[1]);
          }
        });
      }
    }
    if (bird && ['morning', 'day', 'dusk'].includes(time)) {
      const up = Math.floor(Nest.clock * 6) % 2;
      const shape = up ? [[0, 0], [1, 1], [2, 0]] : [[0, 1], [1, 1], [2, 1]];
      for (const [dx, dy] of shape) glassDot(ctx, bird.x + dx, bird.y + dy, '#3A3040');
    }
  }

  // 窗帘下摆被风吹晃一下。
  let breeze = 0, breezeWait = rnd(15, 40);
  function updateCurtain(dt) {
    if (!hasPlace('window') || P().window.staticSky) { breeze = 0; return; }
    breezeWait -= dt;
    if (breezeWait <= 0) { breeze = 0.8; breezeWait = rnd(15, 40); }
    breeze = Math.max(0, breeze - dt);
  }
  function drawCurtain(ctx, bg) {
    if (!hasPlace('window') || P().window.staticSky || !breeze) return;
    const push = Math.round(Math.sin((0.8 - breeze) / 0.8 * Math.PI));
    if (!push) return;
    copy(ctx, bg, 5, 40, 5 + push, 40, 6, 6);
    copy(ctx, bg, 39, 40, 39 - push, 40, 6, 6);
  }

  // 墙上爱心相框偶尔闪一下。
  let glint = 0, glintWait = rnd(8, 20);
  function updateFrame(dt) {
    if (!hasPlace('heart')) { glint = 0; return; }
    glintWait -= dt;
    if (glintWait <= 0) { glint = 0.35; glintWait = rnd(10, 25); }
    glint = Math.max(0, glint - dt);
  }
  function drawFrame(ctx) {
    const gl = P().heart?.glint;
    if (!gl || !glint || room.heartState === 'alert') return;
    dot(ctx, gl[0][0], gl[0][1], '#FFFFFF');
    if (glint > 0.15) for (let i = 1; i < gl.length; i++) dot(ctx, gl[i][0], gl[i][1], '#FFF6C8');
  }

  Nest.ambient = {
    demo() {
      bird = { x: 8, y: 18, dir: 1 }; shoot = { x: 16, y: 11, age: 0 };
      breeze = 0.8; glint = 0.35; bubbleWait = 0;
    },
    starSoon() { shootWait = Math.min(shootWait, rnd(2, 6)); },
    onShoot: null,
    flutter() { breeze = 0.8; },
    update(dt) {
      updateMotes(dt); updateBowl(dt); updateSteam(dt);
      updateWindow(dt); updateCurtain(dt); updateFrame(dt);
    },
    draw(ctx, bg) {
      drawCurtain(ctx, bg); drawFrame(ctx);
      drawSteam(ctx); drawBowl(ctx, bg); drawMotes(ctx);
    },
  };

  // 小粒子，包括灰，水花，泡泡，水珠，表情符号，泪珠和小像素贴图。
  const fxList = [];
  const GLYPH = {
    z: [[0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2]],
    heart: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
    heartBubble: [[1, 0], [2, 0], [4, 0], [5, 0], [0, 1], [3, 1], [6, 1], [0, 2], [6, 2], [1, 3], [5, 3], [2, 4], [4, 4], [3, 5]],
    angry: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
    exclaim: [[0, 0], [0, 1], [0, 2], [0, 4]],
    question: [[0, 0], [1, 0], [2, 0], [2, 1], [1, 2], [1, 4]],
    dots: [[0, 0], [2, 0], [4, 0]],
    tilde: [[0, 1], [1, 0], [2, 1], [3, 0]],
  };
  const FX_ART = {
    smokeBig: { rows: ['.ooo.', 'ooooo', 'ooooo', '.sss.'], pal: { o: '#ECECF0', s: '#BEBEC8' } },
    smokeSmall: { rows: ['.oo.', 'oooo', '.ss.'], pal: { o: '#ECECF0', s: '#BEBEC8' } },
    sigh: { rows: ['.oo.', 'oooo', '.oo.'], pal: { o: '#EEEEEE' } },
    feather: { rows: ['.oo.', 'oHBo', 'oBo.', 'oo..'], pal: { o: '#0B0C12', H: '#59638C', B: '#2A2E46' } },
  };

  const EMO_GLYPH_H = { heart: 3, angry: 3, exclaim: 5, question: 5, dots: 1, tilde: 2 };
  function hatLiftAt(x, y, glyph) {
    const gh = EMO_GLYPH_H[glyph];
    if (!gh || !Nest.creatures || !Nest.hats?.topLift) return 0;
    for (const c of Nest.creatures) {
      if (c.state === 'held' || !c.img) continue;
      const lift = Nest.hats.topLift(c);
      if (!lift) continue;
      const topY = c.y - c.img.height;
      const gap = topY - (y + gh);
      if (Math.abs(x - c.x) <= 10 && gap >= -1 && gap <= 4) return lift;
    }
    return 0;
  }

  function addFx(p) {
    const dy = p.glyph ? hatLiftAt(p.x, p.y, p.glyph) : 0;
    fxList.push({ vx: 0, vy: 0, g: 0, age: 0, sway: 0, ...p, y: p.y - dy });
  }
  function updateFx(dt) {
    for (const p of fxList) {
      p.age += dt;
      p.vy += p.g * dt;
      p.x += p.vx * dt + (p.sway ? Math.sin(p.age * 3) * p.sway : 0);
      p.y += p.vy * dt;
    }
    for (let i = fxList.length - 1; i >= 0; i--) if (fxList[i].age >= fxList[i].life) fxList.splice(i, 1);
  }
  function drawFx(ctx) {
    for (const p of fxList) {
      if (p.img) {
        const im = Nest.img[p.img];
        if (!im) continue;
        const r = p.age / p.life;
        ctx.globalAlpha = p.fade === false ? 1 : Math.max(0, r > 0.5 ? (1 - r) / 0.5 : 1);
        ctx.drawImage(im, Math.round(p.x), Math.round(p.y));
        ctx.globalAlpha = 1;
        continue;
      }
      if (p.art) {
        const a = FX_ART[p.art];
        if (!a) continue;
        ctx.globalAlpha = p.fade === false ? 1 : Math.max(0, 1 - p.age / p.life);
        Nest.drawRows(ctx, a.rows, a.pal, p.x, p.y);
        ctx.globalAlpha = 1;
        continue;
      }
      ctx.fillStyle = p.color;
      if (!p.glyph) {
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
        continue;
      }
      if (p.glyph === 'heart') {
        const k = p.age / p.life;
        const rx = Math.round(p.x), ry = Math.round(p.y);
        if (k < 0.6) {
          for (const [dx, dy] of GLYPH.heart) ctx.fillRect(rx + dx, ry + dy, 1, 1);
        } else if (k < 0.8) {
          const im = Nest.img.heart_small;
          if (im) ctx.drawImage(im, rx, ry + 1);
          else for (const [dx, dy] of [[0, 1], [2, 1], [1, 2]]) ctx.fillRect(rx + dx, ry + dy, 1, 1);
        } else {
          const im = Nest.img.heart_dot;
          if (im) ctx.drawImage(im, rx + 1, ry + 1);
          else ctx.fillRect(rx + 1, ry + 1, 1, 1);
        }
        continue;
      }
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      for (const [dx, dy] of GLYPH[p.glyph]) ctx.fillRect(Math.round(p.x) + dx, Math.round(p.y) + dy, 1, 1);
      ctx.globalAlpha = 1;
    }
  }

  const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
  Nest.fx = {
    add: addFx, update: updateFx, draw: drawFx,
    dust(x, y, n) {
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1;
        addFx({ x: x + side * (3 + Math.random() * 5), y: y - 1, vy: -(3 + Math.random() * 5), life: 0.31, color: '#C9A37A' });
      }
    },
    splash(x, y, n) {
      for (let i = 0; i < n; i++) {
        addFx({ x: x + (Math.random() - 0.5) * 12, y: y - 2, vy: -(10 + Math.random() * 10), life: 0.5, color: pickOne(['#9ad0f0', '#ffffff', '#5a9ad8']) });
      }
    },
    bubble(x, y) { addFx({ x, y, vy: -8, life: 0.85, color: '#E6F3F6' }); },
    drop(x, y) {
      const a = Math.random() * Math.PI;
      addFx({ x, y, vx: Math.cos(a) * (30 + Math.random() * 20), vy: -Math.abs(Math.sin(a)) * 40, g: 260, life: 0.6, color: '#9ad0f0' });
    },
    z(x, y) { addFx({ x, y, vy: -5, life: 2.2, sway: 0.15, glyph: 'z', color: '#E6E6FF' }); },
    heart(x, y) { addFx({ x, y, vy: -5, life: 2.2, sway: 0.15, glyph: 'heart', color: '#F07A8E' }); },
    heartBubble(x, y) { addFx({ x, y, vy: -4, life: 1.8, sway: 0.1, glyph: 'heartBubble', color: '#E6F3F6' }); },
    angry(x, y) { addFx({ x, y, vy: -2, life: 1.4, glyph: 'angry', color: '#E0524A' }); },
    exclaim(x, y) { addFx({ x, y, vy: -2, life: 1.2, glyph: 'exclaim', color: '#FFFFFF' }); },
    question(x, y) { addFx({ x, y, vy: -1.5, life: 1.6, glyph: 'question', color: '#FFFFFF' }); },
    dots(x, y) { addFx({ x, y, vy: -1, life: 2.2, glyph: 'dots', color: '#E6E6FF' }); },
    tilde(x, y) { addFx({ x, y, vy: -3, life: 1.4, sway: 0.1, glyph: 'tilde', color: '#E6E6FF' }); },
    tear(x, y) { addFx({ x, y, vy: 2, g: 14, life: 0.9, color: '#A8DDF0' }); },
    smoke(x, y) {
      addFx({ x: x - 2, y: y + 2, vy: -7, sway: 0.12, life: 0.9, art: 'smokeBig' });
      Nest.after(0.32, () => addFx({ x: x + 3, y: y - 1, vy: -8, sway: -0.1, life: 0.85, art: 'smokeSmall' }));
    },
    sigh(x, y, dir = 1) { addFx({ x, y, vx: dir * 5, vy: -3, life: 0.75, art: 'sigh' }); },
    feather(x, y, dir = 1) { addFx({ x, y, vx: -dir * 1.5, vy: 5.5, sway: 0.35, life: 1.4, art: 'feather', fade: false }); },
    sparkle(x, y, life = 0.38) {
      for (const [dx, dy] of [[-2, -2], [2, -2], [-2, 2], [2, 2], [0, -3]]) {
        addFx({ x: x + dx, y: y + dy, vy: -3, life, color: '#FFF6C8' });
      }
    },
    sequin(ctx, x, y, rate = 4) {
      const rx = Math.round(x), ry = Math.round(y);
      ctx.fillStyle = '#FFE27A';
      ctx.fillRect(rx, ry, 2, 2);
      if (Math.floor(Nest.clock * rate) % 2) {
        ctx.fillStyle = '#FFF6C8';
        for (const [dx, dy] of [[-1, -1], [2, -1], [-1, 2], [2, 2]]) ctx.fillRect(rx + dx, ry + dy, 1, 1);
      }
    },
    miniHeart(ctx, x, y) {
      Nest.drawRows(ctx, ['x.x', 'xxx', '.x.'], { x: '#F07A8E' }, x, y);
    },
    miniBubble(ctx, x, y, big = false) {
      if (big) Nest.drawRows(ctx, ['oo', 'oh'], { o: '#8CCBE6', h: '#E8F7FF' }, x, y);
      else { ctx.fillStyle = '#CFEFFF'; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
    },
  };
})();
