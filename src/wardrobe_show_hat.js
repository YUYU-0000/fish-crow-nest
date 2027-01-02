(() => {
  const S = Nest.wardrobeShows;
  const { pyRound, hop, damp, ez, put, heart, dust } = S;

  const HAT_OFF = {
    crow_tilt: [1, -4],
    crow_peck: [1, -5],
    crow_preen2: [0, -4],
  };

  function drawStageHat(ctx, who, q, im, dx = 0, dy = 0) {
    if (!im) return;
    const isCrow = who === 'crow';
    const bx = isCrow ? 14 : 32;
    const by = isCrow ? 27 : 28;
    const sp = Nest.img[q.img] || Nest.img[who];
    const H = sp ? sp.height : (isCrow ? 14 : 11);
    const h = Math.max(3, pyRound(H * (1 - (q.sq || 0))));
    const [ox, oy] = HAT_OFF[q.img] || [0, -5];
    put(ctx, im, pyRound(bx + (q.dx || 0)) - 8 + ox + dx, pyRound(by + (q.dy || 0) - h) + oy + dy);
  }

  function renderHatOn(ctx, t, drawActor, hatId) {
    const HC = Nest.hats.sprite(hatId, 'crow');
    const HF = Nest.hats.sprite(hatId, 'fish');
    const HT = Nest.hats.sprite(hatId, 'fishTilt');
    const c = { img: 'crow', dx: 0, dy: 0, sq: 0, flip: false };
    const f = { img: 'fish', dx: 0, dy: 0, sq: 0, flip: false };

    const far = ez(t, 0.1, 0.3) - ez(t, 5.0, 5.3);
    c.dx = -3 * far;
    f.dx = 4 * far;
    let hc = null;
    let hf = null;

    if (t >= 0.2 && t < 0.6) { c.img = 'crow_tilt'; f.img = 'fish_delight'; }
    if (t >= 0.2) {
      const k = Math.min(1, (t - 0.2) / 0.4);
      hc = [HC, 7, 2 - 26 * (1 - k * k)];
      hf = [t >= 0.6 ? HT : HF, -1, -26 * (1 - k * k)];
    }
    if (t >= 0.2 && t < 0.6) { hc[2] -= 1; hc[1] = 6; }
    if (t >= 0.6 && t < 1.05) {
      c.sq = damp(t, 0.6, 0.12);
      f.img = 'fish_stunned';
      f.sq = damp(t, 0.6, 0.2);
    }
    if (t >= 1.05 && t < 2.0) {
      c.img = 'crow_shut';
      f.img = 'fish_grin';
      f.dy = hop(t, 1.1, 0.26, 2) + hop(t, 1.4, 0.26, 2);
      if (t > 1.5 && t < 1.62) hc[2] -= 1;
    }
    if (t >= 2.0 && t < 2.2) {
      c.img = 'crow_shut';
      c.sq = 0.1;
      f.img = 'fish_happy';
      f.sq = 0.14;
    }
    if (t >= 2.2 && t < 2.75) {
      const k = (t - 2.2) / 0.55;
      c.img = 'crow';
      c.sq = t < 2.45 ? -0.1 : 0;
      c.dy = hop(t, 2.2, 0.25, 2);
      hc = [HC, 7 * (1 - k), 2 * (1 - k) - 26 * k * (1 - k)];
      f.img = 'fish_happy';
      f.dy = hop(t, 2.2, 0.4, 6);
    }
    if (t >= 2.4) hf = [HF, 0, 0];
    if (t >= 2.75) {
      hc = [HC, 0, 0];
      c.img = (t < 3.3 && !(t > 3.0 && t < 3.1)) ? 'crow' : t < 3.3 ? 'crow_shut' : 'crow_soft';
      c.sq = damp(t, 2.75, 0.12);
    }
    if (t >= 2.6 && t < 3.2) {
      f.img = 'fish_happy';
      f.sq = damp(t, 2.6, 0.14);
    }
    if (t >= 3.2) {
      const k = ez(t, 3.2, 3.5);
      f.img = 'fish_happy';
      f.dx = t < 5.0 ? 4 - 8 * k : -4 + 4 * ez(t, 5.0, 5.3);
      f.dy = hop(t, 3.2, 0.3, 3) + hop(t, 5.0, 0.3, 2);
      f.sq = damp(t, 3.5, 0.12) + damp(t, 5.3, 0.14);
      if (t >= 3.5) c.sq = damp(t, 3.5, 0.06);
    }
    if (t >= 5.0) {
      c.dy = hop(t, 5.0, 0.3, 2);
      c.sq = damp(t, 5.3, 0.12);
    }

    drawActor(Nest.crow, c);
    drawActor(Nest.fish, f);
    if (hc) drawStageHat(ctx, 'crow', c, hc[0], hc[1], hc[2]);
    if (hf) drawStageHat(ctx, 'fish', f, hf[0], hf[1], hf[2]);
    heart(ctx, t, 3.75, 20, 7, 0.95);
  }

  function createHatOnShow(hatId) {
    return {
      id: 'hat_on',
      kind: 'hat',
      hatId,
      hideAutoHat: true,
      dur: 5.8,
      render(ctx, t, drawActor) {
        renderHatOn(ctx, t, drawActor, hatId);
      },
    };
  }

  function createHatOffShow(hatId, oldCrowHat = hatId, oldFishHat = hatId) {
    return {
      id: 'hat_off',
      kind: 'hat',
      hatId,
      hideAutoHat: true,
      dur: 3.5,
      render(ctx, t, drawActor) {
        const HC = oldCrowHat ? Nest.hats.sprite(oldCrowHat, 'crow') : null;
        const HF = oldFishHat ? Nest.hats.sprite(oldFishHat, 'fish') : null;
        const c = { img: 'crow', dx: 0, dy: 0, sq: 0, flip: false };
        const f = { img: 'fish', dx: 0, dy: 0, sq: 0, flip: false };

        if (t >= 0.2 && t < 1.35) {
          const s = (t >= 0.35 && t < 0.7) ? (Math.trunc(t * 20) % 4 < 2 ? 0.6 : -0.6) : 0;
          c.img = 'crow_shut';
          c.sq = 0.1;
          c.dx = s;
          f.img = 'fish_shut';
          f.sq = 0.12;
          f.dx = -s;
        }
        if (t >= 0.7 && t < 1.35) {
          c.sq = 0; c.dx = 0;
          f.sq = 0; f.dx = 0;
        }
        if (t >= 1.35 && t < 2.35) {
          c.img = 'crow_puff';
          c.dy = hop(t, 1.35, 0.28, 3);
          c.sq = damp(t, 1.63, 0.12);
        }
        if (t >= 1.35 && t < 1.7) {
          f.img = 'fish_stunned';
          f.sq = damp(t, 1.35, 0.1);
        }
        if (t >= 1.7 && t < 2.5) {
          f.img = 'fish_grin';
          f.dy = hop(t, 1.75, 0.26, 2) + hop(t, 2.05, 0.26, 2);
        }
        if (t >= 2.35) {
          c.img = t < 2.6 ? 'crow' : 'crow_soft';
          c.sq = damp(t, 2.35, 0.1);
        }
        if (t >= 2.5) f.img = 'fish_happy';

        drawActor(Nest.crow, c);
        drawActor(Nest.fish, f);
        if (t < 0.7) {
          if (HC) drawStageHat(ctx, 'crow', c, HC);
          if (HF) drawStageHat(ctx, 'fish', f, HF);
        } else {
          if (HC) dust(ctx, t - 0.7, HC, 6, 8);
          if (HF) dust(ctx, t - 0.7, HF, 24, 12);
        }
      },
    };
  }

  function createHatSwapShow(oldCrowHat, oldFishHat, newHatId) {
    const DISSOLVE_END = 1.35;
    return {
      id: 'hat_swap',
      kind: 'hat',
      hatId: newHatId,
      hideAutoHat: true,
      dur: DISSOLVE_END + 5.8,
      render(ctx, t, drawActor) {
        const oldHC = oldCrowHat ? Nest.hats.sprite(oldCrowHat, 'crow') : null;
        const oldHF = oldFishHat ? Nest.hats.sprite(oldFishHat, 'fish') : null;
        if (t < DISSOLVE_END) {
          const c = { img: 'crow', dx: 0, dy: 0, sq: 0, flip: false };
          const f = { img: 'fish', dx: 0, dy: 0, sq: 0, flip: false };
          if (t >= 0.2 && t < 0.7) {
            const s = t >= 0.35 ? (Math.trunc(t * 20) % 4 < 2 ? 0.6 : -0.6) : 0;
            c.img = 'crow_shut'; c.sq = 0.1; c.dx = s;
            f.img = 'fish_shut'; f.sq = 0.12; f.dx = -s;
          } else if (t >= 0.7) {
            c.img = 'crow_shut';
            f.img = 'fish_shut';
          }
          drawActor(Nest.crow, c);
          drawActor(Nest.fish, f);
          if (t < 0.7) {
            if (oldHC) drawStageHat(ctx, 'crow', c, oldHC);
            if (oldHF) drawStageHat(ctx, 'fish', f, oldHF);
          } else {
            if (oldHC) dust(ctx, t - 0.7, oldHC, 6, 8);
            if (oldHF) dust(ctx, t - 0.7, oldHF, 24, 12);
          }
          return;
        }
        renderHatOn(ctx, t - DISSOLVE_END, drawActor, newHatId);
        if (t < 2.55) {
          if (oldHC) dust(ctx, t - 0.7, oldHC, 6, 8);
          if (oldHF) dust(ctx, t - 0.7, oldHF, 24, 12);
        }
      },
    };
  }

  function createHatAction(req) {
    if (!req) return null;
    if (req.action === 'off') return createHatOffShow(req.hatId, req.oldCrowHat, req.oldFishHat);
    if (req.action === 'swap') return createHatSwapShow(req.oldCrowHat, req.oldFishHat, req.hatId);
    return createHatOnShow(req.hatId);
  }

  Nest.wardrobeHat = {
    createHatOnShow,
    createHatOffShow,
    createHatSwapShow,
    createHatAction,
  };
})();
