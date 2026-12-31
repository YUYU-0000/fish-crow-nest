// 帽子相关的五组互动，前四组按帽子资料表通用执行，挂袜子挂在圣诞帽专属彩蛋下。
(() => {
  const { rnd, clamp, drawRows } = Nest;
  const seq = (...a) => Nest.acts.seq(...a);
  const floorPose = { floor: true };
  const waterPose = { water: true };
  const back = (w) => w.idle();

  // 空中掉落或飞行的帽子，待上缸沿的双人锁，以及圣诞帽专属彩蛋用的袜子和临时亮片。
  let airHat = null;
  let sockFx = null;
  let pendingRim = null;

  const SOCK_ROWS = [
    '.ooo..',
    'oYYYo.',
    'oRRRo.',
    'oRRRo.',
    'oRRRRo',
    '.oRRRo',
    '..ooo.',
  ];
  const SOCK_PAL = { o: '#5A2A1E', R: '#D8333A', Y: '#FFFFFF' };
  const SOCK_X = 14, SOCK_Y = 25;

  function clearOwnedAir(who, restore = true) {
    if (!airHat) return;
    if (airHat.owner === who || airHat.target === who) {
      if (restore && airHat.restoreOnDrop && airHat.hatId) {
        Nest.hats.set(airHat.restoreOnDrop, airHat.hatId);
      }
      airHat = null;
    }
  }

  function clearPendingRim(who) {
    if (!pendingRim) return;
    if (pendingRim.crow !== who && pendingRim.fish !== who) return;
    const { token, crow: c, fish: f } = pendingRim;
    pendingRim = null;
    if (c.pair === token) c.pair = null;
    if (f.pair === token) f.pair = null;
    if (f.state === 'swim') f.swimFor = Math.min(f.swimFor, f.t + 3);
  }

  function onDrop(who) {
    clearOwnedAir(who, true);
    clearPendingRim(who);
    if (sockFx && (sockFx.crow === who || sockFx.fish === who)) sockFx = null;
  }

  // 一，戴上反应，拖到头顶或上方松手后帽子自动落下，乌鸦甩头叹气后偷偷脸红，小鱼缩一下再开心蹦两下。
  function wearReact(who, hatId, opts = {}) {
    if (airHat && airHat.kind === 'drop' && airHat.owner === who && airHat.hatId === hatId) return;
    const prevHat = Nest.hats.get(who);
    if (prevHat === hatId) {
      who.sqv += 2;
      return;
    }
    clearOwnedAir(who, false);
    if (!who.isFree()) {
      Nest.hats.set(who, hatId);
      who.sqv += 2.5;
      Nest.fx.heart(who.x - 2, who.y - who.img.height - 8);
      return;
    }
    who.task++;
    who.then = null;
    who.busy = null;
    who.pair = null;

    const isCrow = who === Nest.crow;
    const baseY = isCrow ? who.floor - 19 : who.floor - 16;
    const dropY = opts && typeof opts.dropY === 'number' ? opts.dropY : null;
    const startY = dropY !== null ? Math.min(baseY - 14, Math.max(2, Math.round(dropY - 3))) : baseY - 14;
    const dropDist = Math.max(14, baseY - startY);
    const dropDur = clamp(0.4 + (dropDist - 14) / 80, 0.4, 0.85);
    const flip = who.face !== who.nativeFace;
    who.hat = null;
    who.hatTilt = false;
    const drop = {
      kind: 'drop',
      hatId,
      variant: isCrow ? 'crowAir' : 'fishAir',
      owner: who,
      restoreOnDrop: who,
      x: who.x - 8,
      y: startY,
      flip,
    };
    airHat = drop;

    const landHat = (w) => {
      if (airHat !== drop) return;
      airHat = null;
      Nest.hats.set(w, hatId);
    };

    if (isCrow) {
      seq(who, [
        {
          d: dropDur, img: 'crow',
          tick: (t, dt, w) => {
            if (!airHat) return;
            const k = clamp(t / dropDur, 0, 1);
            const d = Math.round((1 - k * k) * dropDist);
            airHat.x = w.x - 8;
            airHat.y = w.floor - 19 - d;
            airHat.flip = w.face !== w.nativeFace;
          },
        },
        { d: 0.2, img: 'crow_shut', dy: 1, on: landHat },
        { d: 0.2, img: 'crow', dy: 0 },
        { d: 0.1, img: 'crow_shut' },
        { d: 0.1, img: 'crow' },
        {
          d: 0.7, img: 'crow_shut',
          tick: (t, dt, w) => { w.wig = Math.floor(t / 0.1) % 2 === 0 ? 1 : -1; },
        },
        {
          d: 0.6, img: 'crow',
          on: (w) => { w.wig = 0; Nest.fx.sigh(w.x + w.face * 9, w.y - 12, w.face); },
        },
        { d: 1.1, img: 'crow', blush: true },
      ], floorPose, (w) => { w.wig = 0; w.idle(); });
    } else {
      seq(who, [
        {
          d: dropDur, img: 'fish',
          tick: (t, dt, w) => {
            if (!airHat) return;
            const k = clamp(t / dropDur, 0, 1);
            const d = Math.round((1 - k * k) * dropDist);
            airHat.x = w.x - 8;
            airHat.y = w.floor - 16 - d;
            airHat.flip = w.face !== w.nativeFace;
          },
        },
        { d: 0.4, img: 'fish_push', dy: 1, on: landHat },
        {
          d: 0.35, img: 'fish_happy',
          tick: (t, dt, w) => { w.pose.dy = -Math.round(Math.sin(clamp(t / 0.35, 0, 1) * Math.PI) * 5); },
        },
        {
          d: 0.3, img: 'fish_happy',
          tick: (t, dt, w) => { w.pose.dy = -Math.round(Math.sin(clamp(t / 0.3, 0, 1) * Math.PI) * 3); },
        },
        {
          d: 1.75, img: 'fish_happy', dy: 0,
          on: (w) => Nest.fx.heart(w.x - 2, w.y - 20),
        },
      ], floorPose, back);
    }
  }

  function equip(who, hatId, opts = {}) {
    if (!who || !hatId || !Nest.HATS[hatId]) return;
    const isNew = Nest.hats.get(who) !== hatId;
    wearReact(who, hatId, opts);
    if (isNew) Nest.wardrobe?.playAnim?.(who, 'wear', hatId, opts?.stageDropDy);
  }

  function unequip(who) {
    if (!who) return;
    const had = !!Nest.hats.get(who);
    clearOwnedAir(who, false);
    Nest.hats.set(who, null);
    who.sqv += 1.5;
    if (had) Nest.wardrobe?.playAnim?.(who, 'remove');
  }

  // 二，扶帽子，小鱼戴着任何帽子时触发，乌鸦走近用嘴碰正她歪掉的帽子后脸红转身走开。
  function hatAdjust(m, s = 1) {
    const c = Nest.crow, f = Nest.fish;
    if (!f.hat) return;
    const dir = s >= 0 ? 1 : -1;
    const cx0 = dir > 0 ? clamp(m - 12, 18, 76) : clamp(m + 12, 44, 102);
    const fx0 = cx0 + 24 * dir;
    Nest.meet.gather(cx0, fx0, (cAlive, fAlive) => {
      if (!f.hat) { c.idle(); f.idle(); return; }
      c.face = dir; f.face = -dir;
      f.hatTilt = true;
      const cs = c.x;

      seq(c, [
        { d: 0.35, img: 'crow', tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        { d: 0.12, img: 'crow_shut', tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        { d: 0.23, img: 'crow', tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        {
          d: 0.9, img: 'crow',
          tick: (t, dt, w) => {
            const k = clamp(t / 0.9, 0, 1);
            w.x = cs + 10 * dir * k;
            w.pose.dy = Math.floor(t * 9) % 2 ? -1 : 0;
            if (!fAlive()) w.act.dur = 0;
          },
        },
        { d: 0.1, img: 'crow', dy: 0, tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        {
          d: 0.45, img: 'crow', dx: dir,
          on: () => { f.hatTilt = false; },
          tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; },
        },
        { d: 0.35, img: 'crow', dx: 0, tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        {
          d: 0.7, img: 'crow', face: -dir,
          tick: (t, dt, w) => {
            const k = clamp(t / 0.7, 0, 1);
            const targetX = clamp(cs + 4 * dir, w.xMin, w.xMax);
            w.x = (cs + 10 * dir) + (targetX - (cs + 10 * dir)) * k;
            w.pose.dy = Math.floor(t * 9) % 2 ? -1 : 0;
            if (t > 0.4) w.pose.img = 'crow_soft';
          },
        },
        { d: 2.2, img: 'crow_soft', dy: 0 },
      ], floorPose, back);

      seq(f, [
        { d: 1.75, img: 'fish', tick: (t, dt, w) => { if (!cAlive()) w.act.dur = 0; } },
        {
          d: 0.65, img: 'fish_stunned',
          on: (w) => { w.hatTilt = false; },
          tick: (t, dt, w) => {
            w.pose.dy = t >= 0.15 && t < 0.45 ? -Math.round(Math.sin((t - 0.15) / 0.3 * Math.PI)) : 0;
            if (!cAlive()) w.act.dur = 0;
          },
        },
        { d: 1.1, img: 'fish_happy', dy: 0, tick: (t, dt, w) => { if (!cAlive()) w.act.dur = 0; } },
        {
          d: 0.4, img: 'fish_happy',
          on: (w) => Nest.fx.heart(w.x - 2, w.y - 19),
          tick: (t, dt, w) => { w.pose.dy = -Math.round(Math.sin(clamp(t / 0.4, 0, 1) * Math.PI) * 2); },
        },
        { d: 1.5, img: 'fish_happy', dy: 0 },
      ], floorPose, (w) => { w.hatTilt = false; w.idle(); });
    });
  }

  // 三，帽子飞走，仅乌鸦戴帽时触发，乌鸦一蹦帽子飞出去扣到小鱼头上，乌鸦愣住后脸红走开。
  function hatSlip(m, s = 1) {
    const c = Nest.crow, f = Nest.fish;
    if (!c.hat || f.hat) return;
    const dir = s >= 0 ? 1 : -1;
    const cx0 = dir > 0 ? clamp(m - 11, 20, 78) : clamp(m + 11, 42, 100);
    const fx0 = cx0 + 22 * dir;
    Nest.meet.gather(cx0, fx0, (cAlive, fAlive) => {
      const hatId = c.hat;
      if (!hatId || f.hat) { c.idle(); f.idle(); return; }
      c.face = dir; f.face = -dir;
      const cs = c.x, fs = f.x;
      let slipAir = null;

      seq(c, [
        { d: 0.25, img: 'crow', tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        { d: 0.12, img: 'crow_shut', tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        { d: 0.13, img: 'crow', tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        {
          d: 0.2, img: 'crow',
          tick: (t, dt, w) => {
            w.pose.dy = -Math.round(Math.sin(clamp(t / 0.4, 0, 1) * Math.PI) * 5);
            if (!fAlive()) w.act.dur = 0;
          },
        },
        {
          d: 0.2, img: 'crow',
          on: (w) => {
            if (w.hat !== hatId) return;
            w.hat = null;
            slipAir = {
              kind: 'arc',
              hatId,
              owner: c,
              target: f,
              restoreOnDrop: c,
              x0: cs - 8,
              y0: c.floor - 24,
              x1: fs - 8,
              y1: f.floor - 16,
              x: cs - 8,
              y: c.floor - 24,
              t: 0,
              dur: 0.8,
              variant: 'crowAir',
              flip: c.face !== c.nativeFace,
              cFlip: c.face !== c.nativeFace,
              fFlip: f.face !== f.nativeFace,
            };
            airHat = slipAir;
          },
          tick: (t, dt, w) => {
            w.pose.dy = -Math.round(Math.sin(clamp((t + 0.2) / 0.4, 0, 1) * Math.PI) * 5);
            if (!fAlive()) w.act.dur = 0;
          },
        },
        { d: 0.6, img: 'crow', dy: 0, tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        { d: 0.9, img: 'crow_puzzled', tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        {
          d: 0.7, img: 'crow', face: -dir,
          tick: (t, dt, w) => {
            const k = clamp(t / 0.7, 0, 1);
            const targetX = clamp(cs - 6 * dir, w.xMin, w.xMax);
            w.x = cs + (targetX - cs) * k;
            w.pose.dy = Math.floor(t * 9) % 2 ? -1 : 0;
            if (t > 0.3) w.pose.img = 'crow_soft';
          },
        },
        { d: 1.9, img: 'crow_soft', dy: 0 },
      ], floorPose, back);

      seq(f, [
        { d: 1.5, img: 'fish', tick: (t, dt, w) => { if (!cAlive()) w.act.dur = 0; } },
        {
          d: 0.1, img: 'fish_push', dy: 1,
          on: (w) => {
            if (!slipAir || airHat !== slipAir) return;
            airHat = null;
            Nest.hats.set(c, null, { save: false });
            Nest.hats.set(w, hatId);
          },
        },
        { d: 0.5, img: 'fish_push', dy: 0 },
        { d: 0.5, img: 'fish' },
        {
          d: 0.4, img: 'fish_happy',
          on: () => Nest.fx.heart((cs + fs) / 2, f.floor - 20),
          tick: (t, dt, w) => { w.pose.dy = -Math.round(Math.sin(clamp(t / 0.4, 0, 1) * Math.PI) * 2); },
        },
        { d: 2.0, img: 'fish_happy', dy: 0 },
      ], floorPose, back);
    });
  }

  // 四，帽尖碰碰，两只都戴帽且小鱼在缸里时触发，有尖的帽子帽尖碰乌鸦嘴，没尖的改帽檐轻碰。
  function hatBoop(c, f) {
    if (!c.hat || !f.hat || f.state !== 'swim') return false;
    const B = Nest.BOWL;
    const token = {};
    c.pair = f.pair = token;
    pendingRim = { token, crow: c, fish: f };
    f.swimFor = Math.max(f.swimFor, f.t + 12);
    const cAlive = c.guard(() => true);
    const fAlive = f.guard(() => true);
    const hasTip = !!(Nest.HATS[c.hat]?.hasTip || Nest.HATS[f.hat]?.hasTip);
    const riseY = hasTip ? B.y + 2 : B.y + 1;

    c.onRim(() => {
      if (pendingRim && pendingRim.token === token) pendingRim = null;
      if (!fAlive() || f.state !== 'swim' || !c.hat || !f.hat) {
        if (c.pair === token) c.pair = null;
        if (f.pair === token) f.pair = null;
        return c.offRim();
      }
      c.pair = f.pair = null;
      const cx = c.x, cy = c.y;
      let fx0 = B.x, fy0 = B.y + 6;

      seq(f, [
        {
          d: 0.6, img: 'fish', face: 1,
          tick: (t, dt, w) => {
            w.x += (B.x + Math.sin(t * 3) - w.x) * Math.min(1, dt * 8);
            w.y += (B.y + 6 - w.y) * Math.min(1, dt * 8);
            if (!cAlive()) w.act.dur = 0;
          },
        },
        {
          d: 1.0, img: 'fish', face: 1,
          on: (w) => { fx0 = w.x; fy0 = w.y; },
          tick: (t, dt, w) => {
            let k = clamp(t / 1.0, 0, 1);
            k = k * k * (3 - 2 * k);
            w.x = fx0 + (B.x - 1 - fx0) * k;
            w.y = fy0 + (riseY - fy0) * k;
            if (!cAlive()) w.act.dur = 0;
          },
        },
        {
          d: 0.7, img: 'fish_stunned', face: 1,
          tick: (t, dt, w) => {
            w.x = B.x - 1;
            w.y = riseY - Math.round(Math.sin(Math.min(1, t / 0.4) * Math.PI) * 3);
            if (!cAlive()) w.act.dur = 0;
          },
        },
        {
          d: 0.7, img: 'fish_push', face: -1,
          tick: (t, dt, w) => {
            const k = clamp(t / 0.7, 0, 1);
            w.x = B.x - 1;
            w.y = riseY + (B.y + 5 - riseY) * k;
          },
        },
        {
          d: 1.4, img: 'fish_push', face: -1,
          tick: (t, dt, w) => {
            w.x = B.x - 1 + Math.sin(t * 3);
            w.y = B.y + 5;
          },
        },
      ], waterPose, (w) => { w.setState('swim'); w.swimFor = rnd(2, 4); });

      seq(c, [
        { d: 0.3, img: 'crow', face: -1, tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        { d: 0.1, img: 'crow_shut', tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        { d: 1.3, img: 'crow', tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        {
          d: 0.25, img: 'crow_shut',
          on: () => Nest.fx.heart(cx - 12, cy - 22),
          tick: (t, dt, w) => { w.pose.dy = -Math.round(Math.sin(clamp(t / 0.25, 0, 1) * Math.PI) * 3); },
        },
        { d: 0.35, img: 'crow', dy: 0 },
        {
          d: 2.1, img: 'crow_soft', face: 1,
          tick: (t, dt, w) => {
            const k = clamp(t / 0.25, 0, 1);
            w.x = cx + 2 * k;
          },
        },
      ], {}, (w) => w.offRim());
    });
    return true;
  }

  // 五，圣诞帽专属彩蛋，两只都戴圣诞帽时乌鸦理毛叼出袜子挂到窗框，亮片落进鱼缸再收回翅膀。
  function santaSock(c, f) {
    if (c.hat !== 'santa' || f.hat !== 'santa' || f.state !== 'swim' || !c.canCarry()) return false;
    const B = Nest.BOWL;
    const token = {};
    c.pair = f.pair = token;
    pendingRim = { token, crow: c, fish: f };
    f.swimFor = Math.max(f.swimFor, f.t + 14);
    const cAlive = c.guard(() => true);
    const fAlive = f.guard(() => true);

    c.onRim(() => {
      if (pendingRim && pendingRim.token === token) pendingRim = null;
      if (!fAlive() || f.state !== 'swim' || c.hat !== 'santa' || f.hat !== 'santa') {
        if (c.pair === token) c.pair = null;
        if (f.pair === token) f.pair = null;
        return c.offRim();
      }
      c.pair = f.pair = null;
      const cx = c.x, cy = c.y;
      const bxk = cx - 12, byk = cy - 11;
      const preenTick = (t, dt, w) => {
        w.pose.img = Math.floor(t / 0.15) % 2 === 0 ? 'crow_preen' : 'crow_preen2';
        if (!fAlive()) w.act.dur = 0;
      };

      sockFx = { crow: c, fish: f, t: 0, bxk, byk, bx: B.x, by: B.y };

      seq(f, [
        {
          d: 2.0, img: 'fish', face: 1,
          tick: (t, dt, w) => {
            w.x += (B.x + Math.sin(t * 1.6) * 1.5 - w.x) * Math.min(1, dt * 8);
            w.y += (B.y + 6 - w.y) * Math.min(1, dt * 8);
            if (!cAlive()) w.act.dur = 0;
          },
        },
        {
          d: 2.0, img: 'fish_stunned', face: 1,
          tick: (t, dt, w) => {
            w.x = B.x + Math.sin((t + 2.0) * 1.6) * 1.5;
            w.y = B.y + 6;
            if (!cAlive()) w.act.dur = 0;
          },
        },
        {
          d: 1.4, img: 'fish_happy', face: 1,
          on: () => {
            Nest.fx.splash(B.x - 3, B.y - B.r + 3, 5);
            Nest.fx.heart(B.x - 6, B.y - 11);
          },
          tick: (t, dt, w) => {
            w.x += (B.x + Math.sin((t + 4.0) * 1.6) * 1.5 - w.x) * Math.min(1, dt * 10);
            w.y += (B.y + 4 - w.y) * Math.min(1, dt * 10);
            if (!cAlive()) w.act.dur = 0;
          },
        },
        {
          d: 1.6, img: 'fish_grin', face: 1,
          tick: (t, dt, w) => {
            w.x += (B.x + Math.sin((t + 5.4) * 1.6) * 1.5 - w.x) * Math.min(1, dt * 10);
            w.y += (B.y + 6 - w.y) * Math.min(1, dt * 10);
          },
        },
      ], waterPose, (w) => { sockFx = null; w.setState('swim'); w.swimFor = rnd(2, 4); });

      seq(c, [
        { d: 0.2, img: 'crow', face: -1, tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        { d: 0.1, img: 'crow_shut', tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        { d: 0.2, img: 'crow', tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        { d: 0.3, img: 'crow_mid', tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        { d: 0.8, img: 'crow_preen', tick: preenTick },
        { d: 0.2, img: 'crow_mid', tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        { d: 2.2, img: 'crow', tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        { d: 1.2, img: 'crow_soft', tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        { d: 0.6, img: 'crow', tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        { d: 0.2, img: 'crow_mid', tick: (t, dt, w) => { if (!fAlive()) w.act.dur = 0; } },
        { d: 0.6, img: 'crow_preen', tick: preenTick },
        { d: 0.4, img: 'crow' },
      ], {}, (w) => { sockFx = null; w.offRim(); });
    });
    return true;
  }

  const EXCLUSIVE_RIM = { santaSock };
  const EXCLUSIVE_GROUND = {};

  function update(dt) {
    if (airHat && airHat.kind === 'arc') {
      airHat.t += dt;
      const k = clamp(airHat.t / airHat.dur, 0, 1);
      airHat.x = airHat.x0 + (airHat.x1 - airHat.x0) * k;
      airHat.y = airHat.y0 + (airHat.y1 - airHat.y0) * k - Math.sin(k * Math.PI) * 12;
      if (k < 0.33) { airHat.variant = 'crowAir'; airHat.flip = airHat.cFlip; }
      else if (k < 0.66) { airHat.variant = 'crowAir'; airHat.flip = !airHat.cFlip; }
      else { airHat.variant = 'fishAir'; airHat.flip = airHat.fFlip; }
    }
    if (sockFx) {
      sockFx.t += dt;
      if (sockFx.t > 7.2) sockFx = null;
    }
  }

  function drawSequin(ctx, x, y) {
    const blink = Math.floor(Nest.clock * 6) % 2;
    const rx = Math.round(x), ry = Math.round(y);
    ctx.fillStyle = '#FFE27A';
    ctx.fillRect(rx, ry, 2, 2);
    if (blink) {
      ctx.fillStyle = '#FFF6C8';
      for (const [dx, dy] of [[-1, -1], [2, -1], [-1, 2], [2, 2]]) ctx.fillRect(rx + dx, ry + dy, 1, 1);
    }
  }

  function drawBack(ctx) {
    if (!sockFx) return;
    const { t, bx, by } = sockFx;
    if (t >= 3.0 && t < 5.2) {
      ctx.fillStyle = '#5A2A1E';
      ctx.fillRect(SOCK_X + 2, SOCK_Y - 1, 1, 1);
      drawRows(ctx, SOCK_ROWS, SOCK_PAL, SOCK_X, SOCK_Y);
    }
    if (t >= 4.0 && t < 6.8) {
      ctx.save();
      ctx.globalAlpha = 0.82;
      drawSequin(ctx, bx - 3, by + 1);
      ctx.restore();
    }
  }

  function drawFront(ctx) {
    if (airHat) {
      Nest.hats.drawAir(ctx, airHat.hatId, airHat.variant, airHat.x, airHat.y, airHat.flip);
    }
    if (!sockFx) return;
    const { t, bxk, byk, bx, by } = sockFx;
    if (t >= 1.8 && t < 2.6) {
      drawRows(ctx, SOCK_ROWS, SOCK_PAL, bxk, byk);
    } else if (t >= 2.6 && t < 3.0) {
      const k = clamp((t - 2.6) / 0.4, 0, 1);
      drawRows(ctx, SOCK_ROWS, SOCK_PAL, bxk + (SOCK_X - bxk) * k, byk + (SOCK_Y - byk) * k);
    } else if (t >= 5.2 && t < 5.6) {
      const k = clamp((t - 5.2) / 0.4, 0, 1);
      drawRows(ctx, SOCK_ROWS, SOCK_PAL, SOCK_X + (bxk - SOCK_X) * k, SOCK_Y + (byk - SOCK_Y) * k);
    } else if (t >= 5.6 && t < 5.8) {
      drawRows(ctx, SOCK_ROWS, SOCK_PAL, bxk, byk);
    }

    if (t >= 3.0 && t < 3.4) {
      const k = clamp((t - 3.0) / 0.4, 0, 1);
      drawSequin(ctx, SOCK_X + 2, SOCK_Y - 1 - Math.round(k * 3));
    } else if (t >= 3.4 && t < 4.0) {
      const k = clamp((t - 3.4) / 0.6, 0, 1);
      const sx = SOCK_X + 2 + (bx - 3 - (SOCK_X + 2)) * k;
      const sy = SOCK_Y - 4 + (by + 1 - (SOCK_Y - 4)) * k - Math.sin(k * Math.PI) * 6;
      drawSequin(ctx, sx, sy);
    }
  }

  // 接到 acts.js 预留的帽子筛选口子，地面碰面与缸沿看鱼按戴帽情况自动进入池子。
  Nest.meet.hatGroundPool = (m, s) => {
    const c = Nest.crow, f = Nest.fish;
    const pool = [];
    if (f.hat) pool.push([() => hatAdjust(m, s), 1.3]);
    if (c.hat && !f.hat) pool.push([() => hatSlip(m, s), 1.4]);
    if (c.hat && c.hat === f.hat) {
      const spec = Nest.HATS[c.hat];
      for (const name of spec?.exclusiveGround || []) {
        if (EXCLUSIVE_GROUND[name]) pool.push([() => EXCLUSIVE_GROUND[name](m, s), 1.3]);
      }
    }
    return pool;
  };

  Nest.meet.hatRimHook = (c, f) => {
    if (!c.hat || !f.hat) return false;
    const opts = [[() => hatBoop(c, f), 2], [() => false, 1]];
    if (c.hat === f.hat) {
      const spec = Nest.HATS[c.hat];
      for (const name of spec?.exclusiveRim || []) {
        if (EXCLUSIVE_RIM[name]) opts.push([() => EXCLUSIVE_RIM[name](c, f), 2]);
      }
    }
    const chosen = Nest.pick(opts);
    return !!chosen();
  };

  Nest.hatActs = {
    equip, unequip, onDrop, update, drawBack, drawFront,
    demo: { wearReact, hatAdjust, hatSlip, hatBoop, santaSock },
  };
})();
