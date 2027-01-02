(() => {
  const S = Nest.wardrobeShows;
  const { COL, pyRound, hop, damp, ez, chew, dip, put, rows, heart, emoT, pop, dust, trinketCanvas } = S;

  const SHORT_GAP = 20;
  let lastCancelAt = -999;

  function pickMode(mode) {
    if (mode === 'pop' || mode === 'dust') return mode;
    return Math.random() < 0.5 ? 'pop' : 'dust';
  }

  function createVanishFx(props, mode) {
    const m = pickMode(mode);
    const list = (props || []).filter((p) => p && p.im);
    const dur = m === 'pop' ? 0.75 : 1.85;
    return {
      mode: m,
      dur,
      render(ctx, dt) {
        if (dt < 0 || dt >= dur || !list.length) return;
        if (m === 'pop') {
          const p0 = list[0];
          const cx = p0.cx !== undefined ? p0.cx : pyRound(p0.x + Math.floor((p0.im.width - 1) / 2));
          const cy = p0.cy !== undefined ? p0.cy : pyRound(p0.y + Math.floor((p0.im.height - 1) / 2));
          pop(ctx, dt, cx, cy, !!p0.big);
        } else {
          for (const p of list) dust(ctx, dt, p.im, p.x, p.y);
        }
      },
    };
  }

  function blendPose(actor, from, baseDx, baseDy, s, dur) {
    if (!from) return;
    const ddx = (from.dx || 0) - baseDx;
    const ddy = (from.dy || 0) - baseDy;
    if (!ddx && !ddy) return;
    const span = Math.abs(ddx) > 8 ? Math.max(dur, 0.35) : dur;
    if (s >= span) return;
    const rem = 1 - ez(s, 0, span);
    actor.dx += ddx * rem;
    actor.dy += ddy * rem;
  }

  function createGlideShow(fromPose, nextId, opts = {}) {
    const c0 = fromPose && fromPose.crow ? { dx: fromPose.crow.dx || 0, dy: fromPose.crow.dy || 0 } : { dx: 0, dy: 0 };
    const f0 = fromPose && fromPose.fish ? { dx: fromPose.fish.dx || 0, dy: fromPose.fish.dy || 0 } : { dx: 0, dy: 0 };
    const dur = Math.max(
      Math.abs(c0.dx) > 8 ? 0.35 : 0.2,
      Math.abs(f0.dx) > 8 ? 0.35 : 0.2,
    );
    const initHats = opts.overrideHats
      ? { crow: opts.overrideHats.crow || null, fish: opts.overrideHats.fish || null }
      : { crow: Nest.hats.get(Nest.crow), fish: Nest.hats.get(Nest.fish) };
    let pendingId = nextId;
    let pendingHat = opts.hatReq || null;
    let overrideHats = opts.hatReq ? initHats : null;

    const resolveHatReq = (req) => {
      if (!req) return null;
      const target = req.action === 'off' ? null : req.hatId;
      if (!target && !initHats.crow && !initHats.fish) return { action: 'none' };
      if (!target) return { action: 'off', hatId: initHats.crow || initHats.fish || req.hatId, oldCrowHat: initHats.crow, oldFishHat: initHats.fish };
      if (initHats.crow === target && initHats.fish === target) return { action: 'none' };
      const hasOther = (initHats.crow && initHats.crow !== target) || (initHats.fish && initHats.fish !== target);
      return { action: hasOther ? 'swap' : 'on', hatId: target, oldCrowHat: initHats.crow, oldFishHat: initHats.fish };
    };

    return {
      id: 'glide',
      kind: 'glide',
      dur,
      get overrideHats() { return overrideHats; },
      get nextId() { return pendingId; },
      setNext(id, hatReq = null) {
        pendingId = id;
        pendingHat = resolveHatReq(hatReq);
        overrideHats = pendingHat ? initHats : null;
      },
      handoff() {
        if (pendingHat) return { hatReq: pendingHat.action === 'none' ? null : pendingHat, nextId: null, entryT: 0, noIntroEmo: false };
        return { nextId: pendingId, entryT: 0, noIntroEmo: false };
      },
      render(ctx, s, drawActor) {
        const c = { img: 'crow', dx: 0, dy: 0, sq: 0, flip: false };
        const f = { img: 'fish', dx: 0, dy: 0, sq: 0, flip: false };
        blendPose(c, c0, 0, 0, s, 0.2);
        blendPose(f, f0, 0, 0, s, 0.2);
        drawActor(Nest.crow, c);
        drawActor(Nest.fish, f);
      },
    };
  }

  function createSwitchShow(snap, nextId, opts = {}) {
    const vanishFx = createVanishFx(snap.props, opts.mode);
    const eat = !!snap.fishEating;
    const s0 = eat ? 0.2 : 0;
    const sLook = s0 + 0.6;
    const sEnd = s0 + 0.95;
    const c0 = { img: 'crow', dx: 0, dy: 0, sq: 0, flip: false, ...(snap.c || {}) };
    const f0 = { img: 'fish', dx: 0, dy: 0, sq: 0, flip: false, ...(snap.f || {}) };
    const initHats = opts.overrideHats
      ? { crow: opts.overrideHats.crow || null, fish: opts.overrideHats.fish || null }
      : { crow: Nest.hats.get(Nest.crow), fish: Nest.hats.get(Nest.fish) };
    let pendingId = nextId;
    let pendingHat = opts.hatReq || null;
    let overrideHats = opts.hatReq ? initHats : null;
    let glideStart = sLook;
    let glideC = c0.dx;
    let glideF = f0.dx;
    let lastCdx = c0.dx;
    let lastFdx = f0.dx;
    let lookSeeded = false;

    const resolveHatReq = (req) => {
      if (!req) return null;
      const target = req.action === 'off' ? null : req.hatId;
      if (!target && !initHats.crow && !initHats.fish) return { action: 'none' };
      if (!target) return { action: 'off', hatId: initHats.crow || initHats.fish || req.hatId, oldCrowHat: initHats.crow, oldFishHat: initHats.fish };
      if (initHats.crow === target && initHats.fish === target) return { action: 'none' };
      const hasOther = (initHats.crow && initHats.crow !== target) || (initHats.fish && initHats.fish !== target);
      return { action: hasOther ? 'swap' : 'on', hatId: target, oldCrowHat: initHats.crow, oldFishHat: initHats.fish };
    };

    const show = {
      id: 'switch',
      kind: 'switch',
      dur: sEnd,
      vanishFx,
      get overrideHats() { return overrideHats; },
      get nextId() { return pendingId; },
      setNext(id, nowS, hatReq = null) {
        pendingId = id;
        pendingHat = resolveHatReq(hatReq);
        overrideHats = pendingHat ? initHats : null;
        if (nowS >= sLook) {
          glideStart = Math.min(nowS, sEnd - 0.08);
          glideC = lastCdx;
          glideF = lastFdx;
        }
      },
      handoff() {
        if (pendingHat) return { hatReq: pendingHat.action === 'none' ? null : pendingHat, nextId: null, vanishFx };
        const entry = S.SHOW_ENTRY[pendingId] || { c: 0, f: 0, t: 0 };
        return { nextId: pendingId, entryT: entry.t, noIntroEmo: true, vanishFx };
      },
      render(ctx, s, drawActor) {
        const entry = pendingHat ? { c: 0, f: 0, t: 0 } : (S.SHOW_ENTRY[pendingId] || { c: 0, f: 0, t: 0 });
        const settle = s < 0.2 ? 1 - ez(s, 0, 0.2) : 0;
        const c = {
          img: s < s0 + 0.55 ? 'crow' : 'crow_tilt',
          dx: c0.dx,
          dy: c0.dy * settle + hop(s, 0.02, 0.2, 2),
          sq: damp(s, 0.22, 0.1),
          flip: false,
        };
        const f = {
          img: 'fish_happy',
          dx: f0.dx,
          dy: f0.dy * settle,
          sq: 0,
          flip: false,
        };

        if (eat && s < s0) {
          const k = Math.sin(Math.min(1, (s + 0.35) / 0.6) * Math.PI);
          f.img = 'fish_shut';
          f.dx = f0.dx + (4 - 4 * k - f0.dx) * ez(s, 0, s0);
          f.dy = f0.dy * settle - k * (1 - ez(s, 0, s0) * 0.3);
        } else if (s < sLook) {
          const popTo = Math.min(5, Math.max(f0.dx, 4));
          f.img = 'fish_stunned';
          f.dx = f0.dx + (popTo - f0.dx) * ez(s, s0, s0 + 0.25);
          f.dy = f0.dy * settle + hop(s, s0, 0.32, 5);
          f.sq = damp(s, s0 + 0.32, 0.18);
          glideC = c.dx;
          glideF = f.dx;
          lookSeeded = true;
        } else {
          if (!lookSeeded) {
            glideC = c.dx;
            glideF = f.dx;
            lookSeeded = true;
          }
          const k = ez(s, glideStart, sEnd);
          c.img = 'crow_tilt';
          c.dx = glideC + (entry.c - glideC) * k;
          if (Math.abs(entry.c - glideC) > 1.5) c.dy += hop(s, glideStart, sEnd - glideStart, 2);
          f.img = 'fish_delight';
          f.dx = glideF + (entry.f - glideF) * k;
          if (Math.abs(entry.f - glideF) > 1.5) f.dy += hop(s, glideStart, sEnd - glideStart, 2);
        }

        lastCdx = c.dx;
        lastFdx = f.dx;

        vanishFx.render(ctx, s);
        drawActor(Nest.crow, c);
        drawActor(Nest.fish, f);
        emoT(ctx, s, s0 + 0.02, 0.5, 'exclaim', 'fish', f);
      },
    };
    return show;
  }

  function createBlameShow(snap, opts = {}) {
    const full = !!opts.full;
    const offset = full ? 0 : 0.35;
    const props = snap && snap.props && snap.props.length
      ? snap.props
      : [{ im: Nest.img.pudding_2_o, x: 19, y: 23, cx: 22, cy: 25, big: false }];
    const vanishFx = createVanishFx(props, opts.mode);
    const c0 = !full && snap ? snap.c : null;
    const f0 = !full && snap ? snap.f : null;

    return {
      id: 'blame',
      kind: 'cancel',
      dur: 7.9 - offset,
      render(ctx, s, drawActor) {
        const t = s + offset;
        const c = { img: 'crow', dx: -3, dy: 0, sq: 0, flip: false };
        const f = { img: 'fish', dx: 4, dy: 0, sq: 0, flip: false };

        if (t < 0.35) c.img = 'crow_soft';
        else if (t < 1.0) { c.dy = hop(t, 0.37, 0.2, 2); c.sq = damp(t, 0.57, 0.1); }
        if (t < 0.1) f.img = 'fish_happy';
        else if (t < 0.6) {
          const k = Math.sin(((t - 0.1) / 0.5) * Math.PI);
          f.img = 'fish_shut';
          f.dx = 4 - 4 * k;
          f.dy = -k;
        } else if (t < 1.6) { f.img = 'fish_happy'; f.sq = chew(t, 0.6); }
        else if (t < 2.35) {
          f.img = 'fish_stunned';
          f.dx = 4 + 1.4 * ez(t, 1.6, 1.8);
          f.dy = hop(t, 1.6, 0.34, 5);
          f.sq = damp(t, 1.94, 0.18);
        }
        if (t >= 2.35 && t < 4.0) { f.img = 'fish_sly'; f.dx = 5 - 5 * ez(t, 2.5, 3.1); }
        if (t >= 2.9 && t < 3.02) c.img = 'crow_shut';
        if (t >= 3.05 && t < 3.75) { c.dx = -3 - 2 * ez(t, 3.05, 3.2); c.sq = -0.05; }
        if (t >= 3.75 && t < 4.4) { c.img = 'crow_puff'; c.dx = -4; c.dy = hop(t, 3.75, 0.32, 4); c.sq = damp(t, 4.07, 0.16); }
        if (t >= 4.0 && t < 4.4) { f.img = 'fish_stunned'; f.dx = 2 * ez(t, 4.0, 4.1); f.sq = damp(t, 4.05, 0.1); }
        if (t >= 4.4 && t < 6.1) { c.img = 'crow_snub'; c.dx = -4; c.sq = damp(t, 4.4, 0.12); }
        if (t >= 4.4 && t < 4.85) { f.img = (t > 4.6 && t < 4.72) ? 'fish_shut' : 'fish'; f.dx = 2; }
        if (t >= 4.85 && t < 5.2) {
          const k = (t - 4.85) / 0.35;
          f.img = 'fish_happy';
          f.dx = 2 - 9 * k;
          f.dy = hop(t, 4.85, 0.35, 3);
        }
        if (t >= 5.2 && t < 7.2) {
          const b = t >= 5.3 && t < 6.1 ? Math.max(0, Math.sin(((t - 5.3) / 0.4) * 2 * Math.PI)) : 0;
          f.img = 'fish_happy';
          f.dx = -7 - b;
          f.sq = damp(t, 5.2, 0.1);
          c.dx = -4 - b;
        }
        if (t >= 6.1 && t < 7.2) { c.img = 'crow_soft'; c.sq = damp(t, 6.1, 0.1); }
        if (t >= 7.2) {
          const k = ez(t, 7.2, 7.5);
          c.img = t < 7.5 ? 'crow' : 'crow_soft';
          c.dx = -4 + 4 * k;
          c.dy = hop(t, 7.2, 0.3, 2);
          c.sq = damp(t, 7.5, 0.14);
          f.img = t < 7.5 ? 'fish' : 'fish_happy';
          f.dx = -7 + 7 * k;
          f.dy = hop(t, 7.2, 0.3, 2);
          f.sq = damp(t, 7.5, 0.18);
        }

        blendPose(c, c0, -3, 0, s, 0.22);
        blendPose(f, f0, 4, 0, s, 0.22);

        if (t < 0.35) {
          for (const p of props) put(ctx, p.im, p.x, p.y);
        } else {
          vanishFx.render(ctx, t - 0.35);
        }
        if (t >= 3.75 && t < 4.25) {
          const k = (t - 3.75) / 0.5;
          for (const [vx, vy] of [[-7, -5], [-3, -8], [3, -8], [7, -5]]) {
            rows(ctx, ['b'], COL, 11 + vx * (0.9 + 0.6 * k), 15 + vy * (0.9 + 0.5 * k) + 4 * k * k);
          }
        }

        drawActor(Nest.crow, c);
        drawActor(Nest.fish, f);
        emoT(ctx, t, 1.62, 0.6, 'exclaim', 'fish', f);
        emoT(ctx, t, 3.15, 0.55, 'sweat', 'crow', c, 3);
        heart(ctx, t, 6.2, 20, 9, 0.95);
      },
    };
  }

  function createGoneShow(snap, opts = {}) {
    const full = !!opts.full;
    const offset = full ? 0 : 1.0;
    const grIm = Nest.gramo ? Nest.gramo.frame(4, false) : Nest.img.gramophone;
    const props = snap && snap.props && snap.props.length
      ? snap.props
      : [{ im: grIm, x: 12, y: 1, cx: 23, cy: 14, big: true }];
    const vanishFx = createVanishFx(props, opts.mode);
    const c0 = !full && snap ? snap.c : null;
    const f0 = !full && snap ? snap.f : null;

    return {
      id: 'gone',
      kind: 'cancel',
      dur: 8.4 - offset,
      render(ctx, s, drawActor) {
        const t = s + offset;
        const beat = Math.trunc(t / 0.5) % 2 === 1;
        const c = { img: 'crow_soft', dx: -5, dy: 0, sq: beat ? 0.08 : 0, flip: false };
        const f = { img: 'fish_happy', dx: 5, dy: 0, sq: beat ? 0.1 : 0, flip: false };

        if (t >= 2.95) { c.img = (t > 4.55 && t < 4.67) ? 'crow_shut' : 'crow'; c.sq = 0; }
        if (t >= 2.95 && t < 3.4) { c.img = 'crow_puff'; c.dy = hop(t, 2.95, 0.34, 4); c.sq = damp(t, 3.29, 0.14); }
        if (t >= 3.75 && t < 4.45) { c.img = 'crow_tilt'; c.dx = -5 + ez(t, 3.75, 3.9); c.sq = 0; }
        if (t >= 3.5) {
          f.img = t < 4.05 ? 'fish_stunned' : (t > 4.45 && t < 4.57) ? 'fish_shut' : 'fish';
          f.sq = damp(t, 3.5, 0.16);
        }
        if (t >= 4.75) { f.img = 'fish_happy'; f.sq = beat ? 0.1 : 0; }
        if (t >= 5.6) {
          const k = ez(t, 5.6, 5.9);
          c.img = t < 5.9 ? 'crow' : 'crow_soft';
          c.dx = -5 + 4 * k;
          c.dy = hop(t, 5.6, 0.3, 2);
          c.sq = t >= 6.0 ? (beat ? 0.08 : 0) : damp(t, 5.9, 0.1);
        }
        if (t >= 6.0) {
          const k = ez(t, 6.0, 6.3);
          f.dx = 5 - 5 * k;
          f.dy = hop(t, 6.0, 0.3, 2);
        }
        if (t >= 7.9) {
          c.dx = -1 + ez(t, 7.9, 8.1);
          c.sq = 0;
          f.sq = 0;
        }

        blendPose(c, c0, -5, 0, s, 0.22);
        blendPose(f, f0, 5, 0, s, 0.22);

        if (t < 1.0) {
          const g = Nest.gramo ? Nest.gramo.frame(Math.trunc(t * 4), beat) : Nest.img.gramophone;
          put(ctx, g, 12, 1);
        } else {
          vanishFx.render(ctx, t - 1.0);
        }

        drawActor(Nest.crow, c);
        drawActor(Nest.fish, f);
        emoT(ctx, t, 2.97, 0.6, 'exclaim', 'crow', c);
        emoT(ctx, t, 3.8, 0.65, 'question', 'crow', c);

        const noteIm = Nest.img.fx_note;
        if (noteIm) {
          for (const [st, x, y, d] of [[-0.9, 12, 4, -1], [-0.2, 32, 5, 1], [4.9, 25, 11, -1], [5.9, 27, 11, 1], [6.6, 23, 9, -1], [7.2, 28, 10, 1]]) {
            const a = t - st;
            if (a >= 0 && a < 1.3 && !(st < 1 && t > 1.3)) {
              const k = a / 1.3;
              if (k > 0.8 && Math.trunc(t * 20) % 2) continue;
              put(ctx, noteIm, x + d * 4 * k + Math.sin(a * 5) * 0.8, y - 5 * k);
            }
          }
        }
      },
    };
  }

  function createLostMouthShow(snap, opts = {}) {
    const full = !!opts.full;
    const fromGround = !full && !!opts.fromGround;
    const offset = full ? 0 : (fromGround ? 1.95 : 0.5);
    const raw = trinketCanvas('sequin');
    const props = snap && snap.props && snap.props.length
      ? snap.props
      : [{ im: raw, x: 19, y: 16, cx: 20, cy: 17, big: false }];
    const vanishFx = createVanishFx(props, opts.mode);
    const c0 = !full && snap ? snap.c : null;
    const f0 = !full && snap ? snap.f : null;

    return {
      id: 'lost_mouth',
      kind: 'cancel',
      dur: 6.5 - offset,
      render(ctx, s, drawActor) {
        const t = s + offset;
        const c = { img: 'crow', dx: -3, dy: 0, sq: 0, flip: false };
        const f = { img: 'fish', dx: 4, dy: 0, sq: 0, flip: false };

        if (t < 0.8) { f.img = 'fish_delight'; f.dy = hop(t, 0.1, 0.3, 3); f.sq = damp(t, 0.4, 0.14); }
        else if (t < 1.5) { f.img = 'fish_stunned'; f.sq = damp(t, 0.8, 0.1); }
        if (t >= 0.5 && t < 1.5) { c.img = 'crow_happy'; c.sq = Math.trunc((t - 0.5) / 0.25) % 2 ? 0.06 : 0; }
        if (t >= 1.5 && t < 1.95) dip(c, Math.sin(((t - 1.5) / 0.45) * Math.PI));
        if (t >= 2.2 && t < 2.8) { c.img = 'crow_puff'; c.dy = hop(t, 2.2, 0.34, 5); c.sq = damp(t, 2.54, 0.16); }
        if (t >= 2.2 && t < 2.6) f.img = 'fish_stunned';
        if (t >= 2.8 && t < 4.1) {
          const i = Math.trunc((t - 2.8) / 0.43);
          const u = (t - 2.8) - 0.43 * i;
          c.img = 'crow';
          c.flip = i % 2 === 0;
          c.dx = i % 2 === 0 ? -5 : -2;
          c.dy = hop(u, 0, 0.18, 2);
          c.sq = u > 0.24 ? 0.05 : damp(u, 0.18, 0.08);
        }
        if (t >= 2.9 && t < 4.2) f.img = (t > 3.4 && t < 3.5) ? 'fish_shut' : 'fish_sly';
        if (t >= 4.1 && t < 4.9) { c.img = t < 4.25 ? 'crow' : 'crow_shut'; c.sq = -0.05; }
        if (t >= 4.9 && t < 5.8) { c.img = 'crow_snub'; c.sq = damp(t, 4.9, 0.12); }
        if (t >= 4.2 && t < 5.8) {
          f.img = 'fish_grin';
          f.dy = hop(t, 4.35, 0.26, 2) + hop(t, 4.65, 0.26, 2) + hop(t, 4.95, 0.26, 2);
          f.sq = damp(t, 5.21, 0.12);
        }
        if (t >= 5.8) {
          const k = ez(t, 5.8, 6.1);
          c.img = t < 6.1 ? 'crow' : 'crow_soft';
          c.dx = -3 + 3 * k;
          c.dy = hop(t, 5.8, 0.3, 2);
          c.sq = damp(t, 6.1, 0.14);
          f.img = 'fish_happy';
          f.dx = 4 - 4 * k;
          f.dy = hop(t, 5.8, 0.3, 2);
          f.sq = damp(t, 6.1, 0.18);
        }

        blendPose(c, c0, -3, 0, s, 0.22);
        blendPose(f, f0, 4, 0, s, 0.22);

        if (full && t < 0.5) {
          for (const p of props) put(ctx, p.im, p.x, p.y);
        } else {
          vanishFx.render(ctx, full ? t - 0.5 : s);
        }

        drawActor(Nest.crow, c);
        drawActor(Nest.fish, f);
        emoT(ctx, t, 2.22, 0.55, 'exclaim', 'crow', c);
        emoT(ctx, t, 4.3, 0.55, 'sweat', 'crow', c, 3);
      },
    };
  }

  function createLostFlowerShow(snap, opts = {}) {
    const full = !!opts.full;
    const onFish = !full && (opts.onFish || snap?.where === 'lost_sequin_head');
    const offset = full ? 0 : 0.6;
    const fl = trinketCanvas(onFish ? 'sequin' : 'flower');
    const props = snap && snap.props && snap.props.length
      ? snap.props
      : [{ im: fl, x: 10, y: 8, cx: 12, cy: 10, big: false }];
    const vanishFx = createVanishFx(props, opts.mode);
    const c0 = !full && snap ? snap.c : null;
    const f0 = !full && snap ? snap.f : null;

    if (onFish) {
      return {
        id: 'lost_sequin_head',
        kind: 'cancel',
        dur: 7.0 - offset,
        render(ctx, s, drawActor) {
          const t = s + offset;
          const c = { img: 'crow_soft', dx: -3, dy: 0, sq: 0, flip: false };
          const f = { img: 'fish_happy', dx: 4, dy: 0, sq: 0, flip: false };

          if (t >= 1.5 && t < 2.5) { f.img = (t > 2.1 && t < 2.22) ? 'fish_shut' : 'fish'; f.sq = t < 2.2 ? -0.06 : 0; }
          if (t >= 1.8 && t < 3.3) { c.img = (t > 2.7 && t < 2.82) ? 'crow_shut' : 'crow'; }
          if (t >= 2.5 && t < 3.75) { f.img = 'fish_wilt'; f.sq = 0.06 + damp(t, 2.5, 0.06); }
          if (t >= 3.3 && t < 3.75) {
            c.img = 'crow_soft';
            c.dx = -3 + 10 * ez(t, 3.3, 3.75);
            c.dy = hop(t, 3.3, 0.45, 3);
          }
          if (t >= 3.75 && t < 5.9) {
            const b = t >= 4.1 && t < 4.9 ? Math.max(0, Math.sin(((t - 4.1) / 0.4) * 2 * Math.PI)) : 0;
            c.img = 'crow_soft';
            c.dx = 7 + b;
            c.sq = damp(t, 3.75, 0.12);
            f.img = t < 4.15 ? 'fish' : 'fish_happy';
            f.dx = 4 + b;
            f.sq = damp(t, 4.15, 0.14);
          }
          if (t >= 5.9) {
            const k = ez(t, 5.9, 6.3);
            c.img = 'crow_soft';
            c.dx = 7 - 7 * k;
            c.dy = hop(t, 5.9, 0.4, 2);
            c.sq = damp(t, 6.3, 0.14);
            f.img = 'fish_happy';
            f.dx = 4 - 4 * k;
            f.dy = hop(t, 5.9, 0.4, 2);
            f.sq = damp(t, 6.3, 0.18);
          }

          blendPose(c, c0, -3, 0, s, 0.22);
          blendPose(f, f0, 4, 0, s, 0.22);

          vanishFx.render(ctx, s);
          drawActor(Nest.crow, c);
          drawActor(Nest.fish, f);
          emoT(ctx, t, 1.55, 0.6, 'question', 'fish', f);
          heart(ctx, t, 4.55, 27, 10, 1.0);
        },
      };
    }

    return {
      id: 'lost_flower',
      kind: 'cancel',
      dur: 7.0 - offset,
      render(ctx, s, drawActor) {
        const t = s + offset;
        const crowHat = !full && !!Nest.hats.get(Nest.crow);
        const c = { img: 'crow_soft', dx: -3, dy: 0, sq: 0, flip: false };
        const f = { img: 'fish_happy', dx: -3, dy: 0, sq: 0, flip: false };

        if (t >= 1.5 && t < 2.5) { c.img = (t > 2.1 && t < 2.22) ? 'crow_shut' : 'crow'; c.sq = t < 2.2 ? -0.06 : 0; }
        if (t >= 1.8 && t < 3.3) { f.img = (t > 2.7 && t < 2.82) ? 'fish_shut' : 'fish'; f.dx = -3 + 2 * ez(t, 2.6, 2.8); }
        if (t >= 2.5 && t < 3.75) { c.img = 'crow_sulk'; c.sq = 0.06 + damp(t, 2.5, 0.06); }
        if (t >= 3.1 && t < 3.3) { f.img = 'fish_happy'; f.sq = 0.16; }

        if (crowHat) {
          if (t >= 3.3 && t < 3.75) {
            f.img = 'fish_happy';
            f.dx = -1 - 6 * ez(t, 3.3, 3.75);
            f.dy = hop(t, 3.3, 0.45, 3);
          }
          if (t >= 3.75 && t < 5.9) {
            const b = t >= 4.2 && t < 5.0 ? Math.max(0, Math.sin(((t - 4.2) / 0.4) * 2 * Math.PI)) : 0;
            c.img = t < 4.35 ? 'crow' : 'crow_soft';
            c.dx = -3 - b;
            c.sq = damp(t, 3.75, 0.12);
            f.img = 'fish_happy';
            f.dx = -7 - b;
            f.sq = damp(t, 3.75, 0.12);
          }
          if (t >= 5.9) {
            const k = ez(t, 5.9, 6.3);
            f.img = 'fish_happy';
            f.dx = -7 + 7 * k;
            f.dy = hop(t, 5.9, 0.4, 2);
            f.sq = damp(t, 6.3, 0.18);
            c.img = 'crow_soft';
            c.dx = -3 + 3 * ez(t, 6.0, 6.3);
            c.dy = hop(t, 6.0, 0.3, 2);
            c.sq = damp(t, 6.3, 0.12);
          }
        } else {
          if (t >= 3.3 && t < 3.75) {
            const k = (t - 3.3) / 0.45;
            f.img = 'fish_delight';
            f.dx = -1 - 15 * k;
            f.dy = -14 * k - 20 * k * (1 - k);
          }
          if (t >= 3.75 && t < 5.9) {
            c.img = t < 4.35 ? 'crow' : 'crow_soft';
            c.sq = t < 4.6 ? 0.07 + damp(t, 3.75, 0.16) : 0.07 + (Math.trunc((t - 4.6) / 0.4) % 2 ? 0.07 : 0);
            const h = pyRound(14 * (1 - c.sq));
            f.img = 'fish_happy';
            f.dx = -16;
            f.dy = 27 - h - 28;
            f.sq = 0;
          }
          if (t >= 5.9) {
            const k = Math.min(1, (t - 5.9) / 0.4);
            f.img = 'fish_happy';
            f.dx = -16 + 16 * k;
            f.dy = -14 * (1 - k) - 14 * k * (1 - k);
            f.sq = damp(t, 6.3, 0.2);
            c.img = 'crow_soft';
            c.dx = -3 + 3 * ez(t, 6.0, 6.3);
            c.sq = damp(t, 5.9, 0.1);
          }
        }

        blendPose(c, c0, -3, 0, s, 0.22);
        blendPose(f, f0, -3, 0, s, 0.22);

        if (full && t < 0.6) {
          for (const p of props) put(ctx, p.im, p.x, p.y);
        } else {
          vanishFx.render(ctx, full ? t - 0.6 : s);
        }

        drawActor(Nest.crow, c);
        drawActor(Nest.fish, f);
        emoT(ctx, t, 1.55, 0.6, 'question', 'crow', c);
        heart(ctx, t, 4.55, crowHat ? 22 : 26, 10, 1.0);
      },
    };
  }

  function createShortCancelShow(snap, opts = {}) {
    const vanishFx = createVanishFx(snap.props, opts.mode);
    const c0 = { img: 'crow', dx: 0, dy: 0, sq: 0, flip: false, ...(snap.c || {}) };
    const f0 = { img: 'fish', dx: 0, dy: 0, sq: 0, flip: false, ...(snap.f || {}) };
    const emoWho = snap.where === 'gramo' || (snap.where && snap.where.startsWith('lost')) ? 'crow' : 'fish';

    return {
      id: 'cancel_short',
      kind: 'cancel',
      dur: 1.1,
      render(ctx, s, drawActor) {
        const settle = s < 0.2 ? 1 - ez(s, 0, 0.2) : 0;
        const c = { img: 'crow_puff', dx: c0.dx, dy: c0.dy * settle, sq: 0, flip: false };
        const f = { img: 'fish_stunned', dx: f0.dx, dy: f0.dy * settle, sq: 0, flip: false };

        if (s < 0.55) {
          c.dy += hop(s, 0, 0.3, 3);
          c.sq = damp(s, 0.3, 0.14);
          f.dy += hop(s, 0, 0.32, 4);
          f.sq = damp(s, 0.32, 0.18);
        } else {
          const k = ez(s, 0.55, 0.85);
          c.img = s < 0.85 ? 'crow' : 'crow_soft';
          c.dx = c0.dx * (1 - k);
          c.dy = hop(s, 0.55, 0.3, 2);
          c.sq = damp(s, 0.85, 0.14);
          f.img = s < 0.85 ? 'fish' : 'fish_happy';
          f.dx = f0.dx * (1 - k);
          f.dy = hop(s, 0.55, 0.3, 2);
          f.sq = damp(s, 0.85, 0.18);
        }

        vanishFx.render(ctx, s);
        drawActor(Nest.crow, c);
        drawActor(Nest.fish, f);
        emoT(ctx, s, 0.02, 0.5, 'exclaim', emoWho, emoWho === 'crow' ? c : f);
      },
    };
  }

  function createCancelShow(snap, now, opts = {}) {
    const recent = now - lastCancelAt < SHORT_GAP;
    if (!opts.noRecord) lastCancelAt = now;
    if (recent && !opts.forceFull) return createShortCancelShow(snap, opts);
    if (snap.where === 'gramo') return createGoneShow(snap, opts);
    if (snap.where === 'lost_mouth') return createLostMouthShow(snap, opts);
    if (snap.where === 'lost_mouth_ground') return createLostMouthShow(snap, { ...opts, fromGround: true });
    if (snap.where === 'lost_flower') return createLostFlowerShow(snap, opts);
    if (snap.where === 'lost_sequin_head') return createLostFlowerShow(snap, { ...opts, onFish: true });
    return createBlameShow(snap, opts);
  }

  Nest.wardrobeTrans = {
    createVanishFx,
    createGlideShow,
    createSwitchShow,
    createCancelShow,
    createBlameShow,
    createGoneShow,
    createLostMouthShow,
    createLostFlowerShow,
    createShortCancelShow,
    resetCooldown() { lastCancelAt = -999; },
  };
})();
