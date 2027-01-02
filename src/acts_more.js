// 九组日常扩展互动与鼠标感知通道，依托窝里小物和亮片模块运行。
(() => {
  const { rnd, chance, clamp } = Nest;
  const P = () => Nest.place;
  const hasPlace = (...k) => Nest.hasPlace(...k);
  const seq = (...a) => Nest.acts.seq(...a);
  const watch = (...a) => Nest.acts.watch(...a);
  const floorPose = { floor: true };
  const nestPose = { nest: true };
  const back = (w) => w.idle();
  const moveX = (who, from, to, t, dur) => { who.x = from + (to - from) * clamp(t / dur, 0, 1); };

  let jealousCoolUntil = 0;
  let sneakCoolUntil = 5;
  let giftCoolUntil = 18;
  let nearCrowT = 0;
  let roomStillT = 0;

  // 一，鼠标专道，乌鸦吃醋护小鱼，给鼠标送礼物，装不在意鼠标。
  function jealous(c, f, forceMark = null) {
    const token = {};
    c.pair = f.pair = token;
    jealousCoolUntil = Nest.clock + 14;
    const cAlive = c.guard(() => true);
    const fAlive = f.guard(() => true);
    const mx = Nest.hand.inRoom ? Nest.hand.x : f.x + 14;
    const dir = mx >= f.x ? 1 : -1;
    const shieldX = clamp(f.x + dir * 12, Math.max(22, c.xMin), 98);
    const fishBack = clamp(shieldX - dir * 14, Math.max(14, f.xMin), 106);

    const fishDy0 = (f.state === 'act' && f.pose && f.pose.dy) || 0;
    seq(f, [
      {
        d: 0.4, img: 'fish_shut',
        tick: watch(cAlive, (t, dt, w) => {
          w.sq = 0.08; w.sqv = 0;
          w.pose.dy = fishDy0 ? Math.round(fishDy0 * Math.max(0, 1 - t / 0.15)) : 0;
        }),
      },
      { d: 6.5, img: 'fish_shut', dy: 0, tick: watch(cAlive) },
    ], floorPose, back);

    c.face = f.x >= c.x ? 1 : -1;
    seq(c, [
      { d: 0.55, on: (w) => Nest.fx.exclaim(w.x + 1, w.y - 21), tick: watch(fAlive) },
    ], floorPose, (w) => {
      if (!fAlive()) return w.idle();
      w.goTo(shieldX, () => {
        if (!fAlive()) return w.idle();
        w.pair = f.pair = null;
        f.face = dir;
        const markKind = forceMark || Nest.pick([['angry', 1], ['smoke', 1]]);
        const showMark = (x) => {
          if (markKind === 'angry') Nest.fx.angry(x.x + dir * 3, x.y - 19);
          else Nest.fx.smoke(x.x, x.y - 22);
        };
        const fromX = f.x;
        seq(f, [
          {
            d: 0.4, img: null,
            tick: watch(cAlive, (t, dt, x) => {
              const k = clamp(t / 0.4, 0, 1);
              x.x = fromX + (fishBack - fromX) * k;
              x.pose.dy = -Math.round(Math.sin(k * Math.PI) * 3);
            }),
          },
          { d: 1.9, img: null, dy: 0, tick: watch(cAlive) },
          { d: 1.0, img: 'fish_happy', tick: watch(cAlive) },
        ], floorPose, back);
        seq(w, [
          { d: 0.35, img: 'crow_puff', face: dir, kick: -2.4, tick: watch(fAlive) },
          { d: 0.85, img: 'crow_puff', dx: dir, on: showMark, tick: watch(fAlive) },
          { d: 0.85, img: 'crow_puff', dx: dir, on: (x) => { if (markKind === 'angry') showMark(x); }, tick: watch(fAlive) },
          { d: 0.35, img: 'crow', dx: 0, kick: 1.6 },
          { d: 1.0, img: 'crow_soft', face: -dir, on: (x) => Nest.fx.heart((x.x + f.x) / 2, x.y - 19) },
        ], floorPose, (x) => { if (fAlive()) Nest.spendEnergy?.([x, f], 1); back(x); });
      });
    });
    return true;
  }

  const PECK_REACH = 14;
  const PECK_WALK_TOL = 2;
  const PECK_ALIGN_TOL = 3;

  function handInReach(w, maxX = 42) {
    const h = Nest.hand;
    return h.inRoom && Math.abs(h.x - w.x) <= maxX && h.y >= w.floor - 22 && h.y <= w.floor + 6;
  }

  function peckSpot(w, hx) {
    let dir = hx >= w.x ? 1 : -1;
    let stand = hx - dir * PECK_REACH;
    if (stand < w.xMin || stand > w.xMax) {
      dir = -dir;
      stand = clamp(hx - dir * PECK_REACH, w.xMin, w.xMax);
    }
    return { dir, stand };
  }

  function gift(c, forceKind = null, forceEnding = null) {
    const T = Nest.trinkets;
    if (T.getActive() || !c.canCarry()) return false;
    const tr = T.pickForGift(forceKind);
    if (!tr) return false;

    giftCoolUntil = Nest.clock + rnd(75, 130);
    roomStillT = 0;
    T.setActive(tr);
    tr.thanked = false;
    c.claim(tr);

    const clearIfMine = () => { if (T.getActive() === tr) T.setActive(null); };

    // 放下礼物前核对最新鼠标位置，鼠标离开屋里时直接叼回窝里。
    const deliverToHand = (w, tries = 0) => {
      if (T.getActive() !== tr || tr.state !== 'beak' || tr.by !== w) { clearIfMine(); return w.idle(); }
      if (!forceEnding && !Nest.hand.inRoom) return T.returnToNest(w, tr);
      const targetX = clamp(Nest.hand.inRoom ? Nest.hand.x : 88, Math.max(22, w.xMin), 98);
      let dirDrop = targetX >= w.x ? 1 : -1;
      let standDrop = targetX - dirDrop * 8;
      const loDrop = Math.max(16, w.xMin);
      if (standDrop < loDrop || standDrop > 104) {
        dirDrop = -dirDrop;
        standDrop = clamp(targetX - dirDrop * 8, loDrop, 104);
      }
      w.goTo(standDrop, () => {
        if (T.getActive() !== tr || tr.state !== 'beak' || tr.by !== w) { clearIfMine(); return w.idle(); }
        if (!forceEnding && !Nest.hand.inRoom) return T.returnToNest(w, tr);
        if (!forceEnding && Nest.hand.inRoom && Math.abs(clamp(Nest.hand.x, 22, 98) - targetX) > 7 && tries < 2) {
          return deliverToHand(w, tries + 1);
        }
        w.face = dirDrop;
        const giftX = clamp(w.x + dirDrop * 8, 14, 106);
        seq(w, [
          { d: 0.2, img: 'crow_lean', dy: 1, kick: -1.4 },
          {
            d: 0.22, img: 'crow_lean_open', dy: 0, kick: 1.4,
            on: () => { if (T.getActive() === tr && tr.state === 'beak') T.release(tr, 'waiting', { x: giftX, y: T.FLOOR_Y }); },
          },
          {
            d: 3.4, img: 'crow',
            on: (x) => Nest.fx.dots(x.x, x.y - 17),
            tick: (t, dt, x) => {
              if (T.getActive() !== tr || tr.state !== 'waiting') { x.act.dur = 0; return; }
              if (forceEnding === 'thanks' && t >= 1.1) tr.thanked = true;
              if (tr.thanked) { x.act.dur = 0; return; }
              x.pose.dy = t > 1.4 && t < 1.65 ? -2 : 0;
            },
          },
        ], floorPose, (x) => {
          if (T.getActive() !== tr || tr.state !== 'waiting') { clearIfMine(); return x.idle(); }
          if (tr.thanked) {
            const gx = tr.x, gy = tr.y;
            seq(x, [
              {
                d: 0.45, img: 'crow_happy',
                tick: (t, dt, u) => { u.pose.dy = -Math.round(Math.sin(t / 0.45 * Math.PI) * 4); },
                on: (u) => { Nest.fx.heart(u.x - 1, u.y - 19); Nest.fx.sparkle(gx, gy - 2, 0.4); },
              },
              {
                d: 0.9, img: 'crow_soft', dy: 0, kick: 1.6,
                on: () => {
                  if (tr.state === 'waiting') T.release(tr, 'floor', { thanked: false });
                  clearIfMine();
                },
              },
            ], floorPose, back);
            return;
          }
          // 没人理，低头叹气叼回窝里放好。
          seq(x, [
            { d: 0.7, img: 'crow_sulk', on: (u) => Nest.fx.sigh(u.x + dirDrop * 8, u.y - 10, dirDrop) },
            { d: 0.2, img: 'crow_lean_open', dy: 1, kick: -1.4 },
            { d: 0.25, img: 'crow_lean', dy: 0, on: () => { if (tr.state === 'waiting') T.take(x, tr); } },
          ], floorPose, (u) => {
            if (tr.state === 'beak' && tr.by === u) T.returnToNest(u, tr);
            else { clearIfMine(); u.idle(); }
          });
        });
      });
    };

    const pickSeq = (pose, expectState, after) => seq(c, [
      { d: 0.12, kick: 1.6 },
      { d: 0.22, img: 'crow_lean_open', dy: 1, kick: -1.4 },
      { d: 0.22, img: 'crow_lean', dy: 0, kick: 1.4, on: () => { if (tr.state === expectState) T.take(c, tr); } },
      { d: 0.16, img: 'crow_peck' },
    ], pose, after);

    if (tr.state === 'nest') {
      c.intoNest(() => {
        if (T.getActive() !== tr || tr.state !== 'nest' || !c.canCarry(tr)) { clearIfMine(); return c.outOfNest(); }
        c.face = c.nest.face;
        pickSeq(nestPose, 'nest', (w) => w.outOfNest(() => deliverToHand(w, 0)));
      });
      return true;
    }

    const dirPick = tr.x >= c.x ? 1 : -1;
    c.goTo(clamp(tr.x - dirPick * 8, Math.max(14, c.xMin), 106), () => {
      if (T.getActive() !== tr || tr.state !== 'floor' || !c.canCarry(tr)) { clearIfMine(); return c.idle(); }
      c.face = dirPick;
      pickSeq(floorPose, 'floor', (w) => deliverToHand(w, 0));
    });
    return true;
  }

  // 装不在意鼠标，探嘴前核对最新鼠标位置，移远或离开窗口直接收手。
  function sneak(c, forcePeck = false) {
    sneakCoolUntil = Nest.clock + rnd(35, 60);
    nearCrowT = 0;
    const curX = () => (Nest.hand.inRoom ? Nest.hand.x : clamp(c.x + 24, 24, 100));
    const dir0 = curX() >= c.x ? 1 : -1;
    c.face = -dir0;

    const retreat = (w, awayDir) => w.goTo(clamp(w.x - awayDir * 16, w.xMin, w.xMax), () => w.idle());

    const tryPeck = (x, tries) => {
      if (!forcePeck && !handInReach(x, 42)) return retreat(x, x.face);
      const { dir, stand } = peckSpot(x, curX());
      if (!forcePeck && Math.abs(stand - x.x) > PECK_WALK_TOL) {
        if (tries < 2) return x.goTo(stand, () => tryPeck(x, tries + 1));
        return retreat(x, dir);
      }
      const aligned = (u) => handInReach(u, 36) && Math.abs(u.x + dir * PECK_REACH - Nest.hand.x) <= PECK_ALIGN_TOL;
      let aborted = false;
      seq(x, [
        {
          d: 0.16, img: null, face: dir,
          tick: (t, dt, u) => { if (!forcePeck && !aligned(u)) { aborted = true; u.act.dur = 0; } },
        },
      ], floorPose, (u) => {
        if (aborted || (!forcePeck && !aligned(u))) return retreat(u, dir);
        const fxX = forcePeck ? u.x + dir * 11 : Nest.hand.x - dir * 3;
        const fxY = forcePeck ? u.y - 10 : clamp(Nest.hand.y, u.y - 13, u.y - 5);
        seq(u, [
          {
            d: 0.32, img: 'crow_peck', face: dir, dx: dir * 3, kick: -1.8,
            on: () => {
              for (const [ox, oy] of [[0, -2], [2 * dir, 0], [0, 2]]) {
                Nest.fx.add({ x: fxX + ox, y: fxY + oy, vy: -2, life: 0.25, color: '#FFFFFF' });
              }
            },
          },
          { d: 0.25, img: null, dx: 0 },
        ], floorPose, (v) => v.goTo(clamp(v.x - dir * 20, v.xMin, v.xMax), () => v.idle()));
      });
    };

    const freezeAndPeck = (w, tries) => {
      if (!forcePeck && !handInReach(w, 42)) return w.idle();
      const { dir, stand } = peckSpot(w, curX());
      if (!forcePeck && Math.abs(stand - w.x) > PECK_WALK_TOL && tries < 2) {
        return w.goTo(stand, () => freezeAndPeck(w, tries + 1));
      }
      w.face = -dir;
      seq(w, [
        {
          d: 0.9, img: null, dy: 0,
          on: (x) => {
            x.sq = 0.12; x.sqv = 0;
            Nest.after(0.3, () => Nest.fx.dots(x.x - dir * 2, x.y - 17), x);
          },
          tick: (t, dt, x) => { if (!forcePeck && !handInReach(x, 42)) x.act.dur = 0; },
        },
      ], floorPose, (x) => tryPeck(x, tries));
    };

    seq(c, [
      {
        d: 1.0, img: 'crow_shut',
        tick: (t, dt, w) => {
          w.sq = Math.floor(t * 2) % 2 ? 0.03 : 0; w.sqv = 0;
          if (!forcePeck && !handInReach(w, 42)) w.act.dur = 0;
        },
      },
    ], floorPose, (w) => {
      if (!forcePeck && !handInReach(w, 42)) return w.idle();
      const { stand } = peckSpot(w, curX());
      if (Math.abs(stand - w.x) > 1) return w.goTo(stand, () => freezeAndPeck(w, 0));
      freezeAndPeck(w, 0);
    });
    return true;
  }

  // 二，前因与鱼缸联动，小鱼撒娇讨喂食，生闷气与和好，小鱼打嗝撞背。
  function feedFishBeg(c) {
    if (!hasPlace('bowl')) return false;
    const f = Nest.fish;
    const { SURF, byId, cx, lidOf, free, crowHelpers } = Nest.propsKit;
    if (!crowHelpers || !c.canCarry()) return false;
    const jar = byId('fishfood');
    if (f.state !== 'swim' || !free(jar) || !['stand', 'desk'].includes(jar.on) || !hasPlace(jar.on)) return false;
    const { onDesk, offDesk, onStand, offStand, openJar, backDown, pickSteps, holdingProp, pourFishFood, deskPose } = crowHelpers;

    c.claim(jar, lidOf(jar));
    const cAlive = c.guard(() => true);
    const B = Nest.BOWL;
    let fed = false;

    seq(f, [{
      d: 18, img: 'fish_hungry',
      tick: (t, dt, w) => {
        if (!cAlive()) { w.setState('swim'); w.swimFor = rnd(2, 4); return; }
        w.face = -1;
        w.x += (B.x - w.x) * Math.min(1, dt * 8);
        w.y += (B.y + 4 + Math.sin(t * 3) * 0.6 - w.y) * Math.min(1, dt * 8);
        if (Math.random() < 0.9 * dt) Nest.fx.bubble(w.x - 5, B.y - 7);
        if (fed) w.act.dur = 0;
      },
    }], { water: true }, (w) => {
      if (!fed) { w.setState('swim'); w.swimFor = rnd(2, 4); return; }
      w.ateAt = Nest.clock;
      Nest.feed?.eat?.(w, 24);
      seq(w, [
        {
          d: 1.5, img: 'fish_sly',
          on: (x) => Nest.fx.heart(x.x - 2, B.y - 16),
          tick: (t, dt, x) => { x.y = B.y + 6 - Math.round(Math.abs(Math.sin(t * 6))); },
        },
      ], { water: true }, (x) => { x.setState('swim'); x.swimFor = rnd(2, 4); });
    });

    const leaveSurf = jar.on === 'stand' ? offStand : offDesk;
    const openAndCarry = (w) => openJar(w, jar, (q) => {
      if (!free(jar) || !q.canCarry(jar)) return backDown(q);
      seq(q, pickSteps(jar, q), deskPose, (m) => (holdingProp(m, jar) ? pourFishFood(m, jar, leaveSurf, () => { fed = true; }) : backDown(m)));
    });

    c.face = -1;
    seq(c, [{ d: 0.65, on: (w) => Nest.fx.dots(w.x - 3, w.y - 17) }], floorPose, (w) => {
      if (!free(jar)) return w.idle();
      if (jar.on === 'stand') onStand(w, SURF.stand.x1 + 6, openAndCarry);
      else onDesk(w, Math.max(SURF.desk.x0 + 6, Math.round(cx(jar) - 9)), openAndCarry);
    });
    return true;
  }

  function sulk(m, s = 1) {
    const c = Nest.crow, f = Nest.fish;
    c.annoyedAt = -999;
    const dir = s >= 0 ? 1 : -1;
    const minX = Math.max(c.xMin, f.xMin);
    const cx0 = dir > 0 ? clamp(m - 9, Math.max(24, minX), 86) : clamp(m + 9, Math.max(34, minX + 18), 96);
    Nest.meet.gather(cx0, cx0 + 18 * dir, (cAlive, fAlive) => {
      c.face = -dir; f.face = -dir;
      const cs = c.x, fs = f.x;
      const c1 = clamp(cs - 5 * dir, c.xMin, c.xMax);
      const c2 = clamp(cs - 10 * dir, c.xMin, c.xMax);
      const f1 = clamp(cs + 11 * dir, f.xMin, f.xMax);
      const f2 = clamp(c1 + 11 * dir, f.xMin, f.xMax);
      const cHug = clamp(f2 - 12 * dir, c.xMin, c.xMax);
      seq(c, [
        { d: 0.9, img: 'crow_shut', tick: watch(fAlive, (t, dt, w) => { w.sq = 0.05; w.sqv = 0; }) },
        { d: 0.35, img: 'crow_shut', tick: watch(fAlive, (t, dt, w) => moveX(w, cs, c1, t, 0.35)) },
        { d: 0.7, img: 'crow_shut', tick: watch(fAlive) },
        { d: 0.35, img: 'crow_shut', tick: watch(fAlive, (t, dt, w) => moveX(w, c1, c2, t, 0.35)) },
        { d: 1.5, img: 'crow_shut', on: (w) => Nest.fx.dots(w.x - 4 * dir, w.y - 17), tick: watch(fAlive) },
        { d: 0.9, img: 'crow', face: dir, tick: watch(fAlive, (t, dt, w) => { w.sq = 0; }) },
        { d: 0.55, img: 'crow', face: dir, tick: watch(fAlive, (t, dt, w) => moveX(w, c2, cHug, t, 0.55)) },
        {
          d: 1.5, img: 'crow_soft', face: dir,
          on: (w) => Nest.fx.heart((w.x + f.x) / 2, w.y - 19),
          tick: watch(fAlive, (t, dt, w) => { w.pose.dx = Math.round(Math.sin(t * 8)); }),
        },
      ], floorPose, (w) => { if (fAlive()) Nest.spendEnergy?.([w, f], 1); back(w); });

      seq(f, [
        {
          d: 0.7, img: null,
          tick: watch(cAlive, (t, dt, w) => {
            moveX(w, fs, f1, t, 0.7);
            w.pose.dy = -Math.round(Math.sin((t % 0.35) / 0.35 * Math.PI) * 4);
          }),
        },
        { d: 0.35, img: 'fish_push', dx: -dir, dy: 0, kick: -1.6, tick: watch(cAlive) },
        {
          d: 0.65, img: null, dx: 0,
          tick: watch(cAlive, (t, dt, w) => {
            moveX(w, f1, f2, t, 0.65);
            w.pose.dy = -Math.round(Math.sin((t % 0.32) / 0.32 * Math.PI) * 4);
          }),
        },
        { d: 0.35, img: 'fish_push', dx: -dir, dy: 0, kick: -1.6, tick: watch(cAlive) },
        { d: 1.4, img: 'fish_cry', dx: 0, tick: watch(cAlive, (t, dt, w) => { w.pose.dy = Math.floor(t * 6) % 2 === 0 ? -1 : 0; }) },
        { d: 1.65, img: 'fish_wilt', dy: 1, tick: watch(cAlive) },
        { d: 1.65, img: 'fish_sly', dy: 0, tick: watch(cAlive, (t, dt, w) => { w.pose.dy = Math.floor(t * 4) % 2 === 0 ? -1 : 0; }) },
      ], floorPose, back);
    });
  }

  function hiccup(m, s = 1) {
    const c = Nest.crow, f = Nest.fish;
    f.ateAt = -999;
    const dir = s >= 0 ? 1 : -1;
    const minX = Math.max(c.xMin, f.xMin);
    const cx0 = dir > 0 ? clamp(m - 10, Math.max(18, minX), 70) : clamp(m + 10, Math.max(50, minX + 20), 102);
    Nest.meet.gather(cx0, cx0 + 20 * dir, (cAlive, fAlive) => {
      c.face = dir; f.face = -dir;
      const cs = c.x;
      const behindX = clamp(f.x + 16 * dir, c.xMin, c.xMax);
      const leaveX = clamp(behindX + 8 * dir, c.xMin, c.xMax);
      seq(f, [
        { d: 0.35, tick: watch(cAlive) },
        {
          d: 0.45, img: 'fish_stunned',
          on: (w) => Nest.fx.bubble(w.x + w.face * 5, w.y - 10),
          tick: watch(cAlive, (t, dt, w) => { w.pose.dy = -Math.round(Math.sin(t / 0.45 * Math.PI) * 2); }),
        },
        { d: 0.65, img: null, dy: 0, tick: watch(cAlive) },
        {
          d: 0.45, img: 'fish_push',
          on: (w) => { Nest.fx.bubble(w.x + w.face * 5, w.y - 10); Nest.fx.bubble(w.x + w.face * 7, w.y - 13); },
          tick: watch(cAlive, (t, dt, w) => { w.pose.dy = -Math.round(Math.sin(t / 0.45 * Math.PI) * 2); }),
        },
        { d: 0.75, img: null, dy: 0, tick: watch(cAlive) },
        { d: 0.35, img: 'fish_shut', dx: -dir, kick: 1.4, tick: watch(cAlive) },
        { d: 0.2, img: 'fish_shut', dx: 0, tick: watch(cAlive) },
        { d: 0.35, img: 'fish_shut', dx: -dir, kick: 1.4, tick: watch(cAlive) },
        { d: 0.35, img: null, dx: 0, tick: watch(cAlive) },
        { d: 1.5, img: 'fish_happy', on: (w) => Nest.fx.heart(w.x - 2, w.y - 16), tick: watch(cAlive) },
      ], floorPose, back);

      seq(c, [
        { d: 0.9, img: null, tick: watch(fAlive) },
        { d: 0.2, img: 'crow_shut', tick: watch(fAlive) },
        { d: 1.2, img: 'crow', tick: watch(fAlive, (t, dt, w) => { moveX(w, cs, behindX, t, 1.2); w.pose.dy = Math.floor(t * 8) % 2 ? -1 : 0; }) },
        { d: 0.35, img: 'crow', face: -dir, dy: 0, tick: watch(fAlive) },
        { d: 0.35, img: 'crow_shut', dx: -2 * dir, kick: -1.4, tick: watch(fAlive) },
        { d: 0.2, img: 'crow_shut', dx: 0, tick: watch(fAlive) },
        { d: 0.35, img: 'crow_shut', dx: -2 * dir, kick: -1.4, tick: watch(fAlive) },
        { d: 0.35, img: 'crow', dx: 0, tick: watch(fAlive) },
        { d: 1.5, img: 'crow_soft', face: dir, tick: (t, dt, w) => moveX(w, behindX, leaveX, t, 0.7) },
      ], floorPose, back);
    });
  }

  // 三，亮片联动，踩背够亮片，藏宝被翻出装作送她。
  function stack() {
    if (!hasPlace('nest') || !P().nest.stack) return false;
    const c = Nest.crow, f = Nest.fish;
    const { S, setState, onFloorAt, carry } = Nest.shineActs.kit;
    if (!S() || S().state !== 'hidden' || !c.isFree() || !f.isFree()) return false;
    const np = P().nest;
    const st = np.stack;
    Nest.meet.setCool();
    setState('rim', { x: np.rimSpot.x, y: np.rimSpot.y });
    Nest.meet.gather(st.crowStart, st.fishStart, (cAlive, fAlive) => {
      if (!S() || S().state !== 'rim') { c.idle(); f.idle(); return; }
      c.face = 1; f.face = -1;
      const cs = c.x, fs = f.x;
      const span = st.backX - st.jumpX;
      seq(f, [
        { d: 0.4, tick: watch(cAlive) },
        { d: 0.4, img: 'fish_push', tick: watch(cAlive, (t, dt, w) => { w.pose.dy = -Math.round(Math.sin(t / 0.4 * Math.PI) * 6); }) },
        { d: 0.15, dy: 0, tick: watch(cAlive) },
        { d: 0.4, img: 'fish_push', tick: watch(cAlive, (t, dt, w) => { w.pose.dy = -Math.round(Math.sin(t / 0.4 * Math.PI) * 6); }) },
        {
          d: 0.5, img: null, face: -1,
          tick: watch(cAlive, (t, dt, w) => {
            const k = clamp(t / 0.5, 0, 1);
            moveX(w, fs, st.jumpX, t, 0.5);
            w.pose.dy = -Math.round(Math.sin(k * Math.PI) * 5);
            w.sq = -0.1 * Math.sin(k * Math.PI); w.sqv = 0;
          }),
        },
        { d: 0.6, dy: 0, face: 1, on: (w) => { w.sq = 0.18; w.sqv = 0; }, tick: watch(cAlive) },
        {
          d: 0.5, face: 1,
          tick: watch(cAlive, (t, dt, w) => {
            const k = clamp(t / 0.5, 0, 1);
            w.x = st.jumpX + span * k;
            w.pose.dy = -Math.round(9 * k + Math.sin(k * Math.PI) * 7);
            w.pose.noShadow = Math.abs(w.x - c.x) < 9;
            w.sq = -0.12 * Math.sin(k * Math.PI); w.sqv = 0;
          }),
        },
        {
          d: 0.5, img: 'fish_happy', face: -1, dy: -9, noShadow: true,
          on: (w) => { w.sq = 0.16; w.sqv = 0; if (S() && S().state === 'rim') setState('fishcarry'); },
          tick: watch(cAlive, (t, dt, w) => { if (S() && S().state === 'fishcarry') carry(t, dt, w); }),
        },
        {
          d: 0.5, img: 'fish_happy', face: -1,
          tick: (t, dt, w) => {
            const k = clamp(t / 0.5, 0, 1);
            w.x = st.backX - span * k;
            w.pose.dy = -Math.round(9 * (1 - k) + Math.sin(k * Math.PI) * 6);
            w.pose.noShadow = Math.abs(w.x - c.x) < 9;
            w.sq = -0.1 * Math.sin(k * Math.PI); w.sqv = 0;
            if (S() && S().state === 'fishcarry') carry(t, dt, w);
          },
        },
        {
          d: 1.1, img: 'fish_happy', dy: 0, noShadow: false,
          on: (w) => {
            w.sq = 0.2; w.sqv = 0;
            if (S() && S().state === 'fishcarry') onFloorAt(w.x - 8);
            Nest.fx.heart(w.x - 2, w.y - 16);
          },
        },
      ], floorPose, (w) => {
        if (S() && S().state === 'fishcarry') onFloorAt(w.x - 8);
        w.idle();
      });

      seq(c, [
        { d: 1.5, img: null, tick: watch(fAlive) },
        { d: 0.65, img: 'crow', tick: watch(fAlive, (t, dt, w) => { moveX(w, cs, st.backX, t, 0.65); w.pose.dy = Math.floor(t * 8) % 2 ? -1 : 0; }) },
        { d: 1.85, img: 'crow_tuck', face: -1, dy: 0, tick: watch(fAlive) },
        { d: 0.4, img: 'crow', tick: (t, dt, w) => { w.wig = Math.floor(t * 20) % 2 ? 1 : -1; } },
        { d: 0.7, img: 'crow_soft', tick: (t, dt, w) => { w.wig = 0; } },
      ], floorPose, (w) => { if (fAlive()) Nest.spendEnergy?.([w, f], 1); back(w); });
    });
    return true;
  }

  function hideCaught(c, f) {
    if (!hasPlace('nest')) return f.idle();
    const { S, setState, carry, sit } = Nest.shineActs.kit;
    if (!S() || S().state !== 'hidden' || !f.canCarry(S())) return f.sitDown(2);
    const token = {};
    c.pair = f.pair = token;
    const cAlive = c.guard(() => true);
    const fAlive = f.guard(() => true);

    f.face = f.nest.face;
    seq(f, [
      { d: 0.7, img: null, tick: watch(cAlive, (t, dt, w) => { w.pose.dy = Math.round(Math.abs(Math.sin(t / 0.3 * Math.PI)) * 2); }) },
      {
        d: 1.2, img: 'fish_stunned', dy: 0, kick: -2.0,
        on: () => { if (S() && S().state === 'hidden') setState('fishcarry'); },
        tick: watch(cAlive, (t, dt, w) => { if (S() && S().state === 'fishcarry') carry(t, dt, w); }),
      },
      {
        d: 1.3, img: 'fish_happy',
        on: (w) => Nest.fx.heart(w.x - 2, w.y - 16),
        tick: watch(cAlive, (t, dt, w) => { if (S() && S().state === 'fishcarry') carry(t, dt, w); }),
      },
      { d: 0.4, img: 'fish_happy', on: () => { const hs = P().nest.hideSpot; if (S() && S().state === 'fishcarry') setState('hidden', { x: hs.x, y: hs.y }); } },
    ], nestPose, (w) => {
      const hs = P().nest.hideSpot;
      if (S() && S().state === 'fishcarry') setState('hidden', { x: hs.x, y: hs.y });
      w.pair = null;
      sit(2)(w);
    });

    c.goTo(P().nest.watchHideX, () => {
      if (!fAlive()) return c.idle();
      c.pair = null;
      c.face = -1;
      const cs = c.x;
      seq(c, [
        { d: 0.6, img: 'crow', tick: watch(fAlive) },
        { d: 0.9, img: 'crow', face: 1, on: (w) => Nest.fx.dots(w.x, w.y - 17), tick: watch(fAlive) },
        { d: 0.5, img: 'crow_soft', face: 1, tick: (t, dt, w) => { w.x = cs + 5 * clamp(t / 0.5, 0, 1); w.pose.dy = Math.floor(t * 8) % 2 ? -1 : 0; } },
        { d: 1.0, img: 'crow_soft', dy: 0 },
      ], floorPose, back);
    });
  }

  // 四，地面双人池扩充，乌鸦学吐泡泡掉羽毛。
  function bubble(m, s = 1) {
    const c = Nest.crow, f = Nest.fish;
    const dir = s >= 0 ? 1 : -1;
    const minX = Math.max(c.xMin, f.xMin);
    const cx0 = dir > 0 ? clamp(m - 10, Math.max(18, minX), 84) : clamp(m + 10, Math.max(36, minX + 20), 102);
    Nest.meet.gather(cx0, cx0 + 20 * dir, (cAlive, fAlive) => {
      c.face = dir; f.face = -dir;
      const blow = (w) => Nest.fx.bubble(w.x + w.face * 8, w.y - 6);
      seq(f, [
        { d: 0.35, img: 'fish_shut', on: blow, tick: watch(cAlive) },
        { d: 0.35, img: 'fish_shut', on: blow, tick: watch(cAlive) },
        { d: 0.45, img: 'fish_shut', on: blow, tick: watch(cAlive) },
        { d: 1.35, img: null, tick: watch(cAlive) },
        {
          d: 1.8, img: 'fish_grin',
          on: (w) => { blow(w); Nest.after(0.45, () => blow(w), w); },
          tick: watch(cAlive, (t, dt, w) => { w.pose.dy = t < 1.1 ? -Math.round(Math.abs(Math.sin(t / 0.25 * Math.PI))) : 0; }),
        },
      ], floorPose, back);

      seq(c, [
        { d: 0.9, img: null, tick: watch(fAlive) },
        { d: 0.15, img: 'crow_shut', tick: watch(fAlive) },
        { d: 0.35, img: 'crow', tick: watch(fAlive) },
        { d: 0.9, img: 'crow_shut', tick: watch(fAlive, (t, dt, w) => { w.pose.dy = Math.floor(t / 0.12) % 2 === 0 ? -1 : 0; }) },
        { d: 0.7, img: 'crow', dy: 0, on: (w) => Nest.fx.feather(w.x + dir * 8, w.y - 11, dir), tick: watch(fAlive) },
        { d: 1.1, img: 'crow_soft', face: -dir, dx: -2 * dir },
        { d: 0.2, img: 'crow_soft', dx: 0 },
      ], floorPose, back);
    });
  }

  // 鼠标感知，区分在乌鸦面前逗和停在屋里发呆两条触发。
  function update(dt) {
    if (Nest.visitors?.isPrepping?.() || Nest.roomShows?.isBusy?.() || Nest.updateLetter?.isActive?.()) return;
    const c = Nest.crow;
    const h = Nest.hand;
    if (!h.inRoom || h.holding || h.pending || Nest.trinkets.getActive() || Nest.ui?.hasOpenPanel?.()) {
      nearCrowT = 0;
      roomStillT = 0;
      return;
    }
    if (!c.isFree() || Nest.life.sleepy(c) || Nest.alert.awake(c)) {
      nearCrowT = 0;
      roomStillT = 0;
      return;
    }
    const distCrow = Math.hypot(h.x - c.x, h.y - (c.y - 7));
    if (distCrow <= 26 && h.y >= c.floor - 22 && h.y <= c.floor + 6) {
      nearCrowT += dt;
      roomStillT = 0;
      if (nearCrowT >= 1.2 && Nest.clock >= sneakCoolUntil) sneak(c);
      return;
    }
    nearCrowT = Math.max(0, nearCrowT - dt * 2);
    if (h.y >= 34 && h.y <= 82 && h.x >= 16 && h.x <= 104 && Nest.clock - h.movedAt >= 1.5) {
      roomStillT += dt;
      if (roomStillT >= 0.8 && Nest.clock >= giftCoolUntil && chance(0.25 * dt)) gift(c);
    } else {
      roomStillT = 0;
    }
  }

  Nest.onDrop(() => {
    const s = Nest.shine;
    const hs = P().nest?.hideSpot;
    if (s && s.state === 'rim' && hs) Nest.shineActs.kit.setState('hidden', { x: hs.x, y: hs.y });
  });

  Nest.actsMore = {
    update, stack, hideCaught, feedFishBeg,
    trinkets: Nest.trinkets.items,
    tidyTrinket: Nest.trinkets.tidy,
    onCrowPoke() {
      const ag = Nest.trinkets.getActive();
      if (ag && ag.state === 'waiting') { ag.thanked = true; return true; }
      return false;
    },
    onClick(x, y) {
      const ag = Nest.trinkets.getActive();
      if (ag && ag.state === 'waiting' && Math.hypot(x - ag.x, y - ag.y) <= 10) {
        ag.thanked = true;
        return true;
      }
      return false;
    },
    onFishPoke(f) {
      const c = Nest.crow;
      if (!c.isFree() || Nest.life.sleepy(c) || Nest.alert.awake(c) || f.inNest()) return false;
      if (Nest.clock < jealousCoolUntil) return false;
      return jealous(c, f);
    },
    groundPool(m, s) {
      const mealBoost = Nest.clock - (Nest.fish.ateAt || -999) < 45;
      const sulkBoost = Nest.clock - (Nest.crow.annoyedAt || -999) < 60;
      return [
        [() => bubble(m, s), 1.1],
        [() => hiccup(m, s), mealBoost ? 3.5 : 0.8],
        [() => sulk(m, s), sulkBoost ? 2.5 : 0.45],
      ];
    },
    demo: {
      jealous: (mark) => jealous(Nest.crow, Nest.fish, mark || 'angry'),
      giftThanks: (kind) => gift(Nest.crow, kind || 'flower', 'thanks'),
      giftIgnored: (kind) => gift(Nest.crow, kind || 'pebble', 'ignored'),
      sneak: () => sneak(Nest.crow, true),
      feedfish: () => {
        const f = Nest.fish, b = Nest.BOWL;
        if (!b) return false;
        f.x = b.x; f.y = b.y + 6; f.setState('swim'); f.swimFor = 20;
        return feedFishBeg(Nest.crow);
      },
      sulk: () => sulk(62),
      hiccup: () => hiccup(62),
      stack: () => {
        const hs = P().nest?.hideSpot;
        if (!hs) return false;
        Nest.shineActs.kit.setState('hidden', { x: hs.x, y: hs.y });
        Nest.crow.idle(10); Nest.fish.idle(10);
        return stack();
      },
      hide: () => {
        const hs = P().nest?.hideSpot;
        if (!hs) return false;
        Nest.shineActs.kit.setState('hidden', { x: hs.x, y: hs.y });
        const f = Nest.fish;
        f.x = f.nest.x; f.y = f.nest.y; f.setState('sit'); f.sitFor = 20;
        Nest.crow.x = 84; Nest.crow.idle(10);
        return hideCaught(Nest.crow, f);
      },
      bubble: () => bubble(62),
    },
  };
})();
