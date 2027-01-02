(() => {
  const S = Nest.wardrobeShows;
  const { COL, pyRound, hop, damp, ez, pk, dip, base, put, rows, heart, emoT, rotPIL, trinketCanvas } = S;

  function glint(ctx, x, y, n) {
    for (let i = 1; i <= n; i++) {
      const ch = i < n ? 'w' : 'y';
      for (const [dx, dy] of [[i, 0], [-i, 0], [0, i], [0, -i]]) {
        rows(ctx, [ch], COL, x + dx, y + dy);
      }
    }
  }

  function hops(t, a, b, n, h) {
    if (t < a || t >= b) return 0;
    const k = (((t - a) / (b - a)) * n) % 1;
    return -h * 4 * k * (1 - k);
  }

  function evalSequin(t) {
    const [c, f] = base(t, 8.35);
    const fishHat = Nest.hats.get(Nest.fish) ? 1 : 0;

    if (t >= 0.6 && t < 1.0) { c.img = Math.trunc(t * 6) % 2 ? 'crow_preen' : 'crow_preen2'; c.sq = 0; }
    if (t >= 1.0 && t < 1.5) c.sq = damp(t, 1.0, 0.12);
    if (t >= 1.5 && t < 1.95) dip(c, pk(t, 1.5));
    if (t >= 2.1 && t < 2.75) { f.img = 'fish_delight'; f.dy = hop(t, 2.15, 0.32, 4); f.sq = damp(t, 2.47, 0.18); }
    if (t >= 2.75 && t < 3.1) { f.img = 'fish_push'; f.dx -= 5 * Math.sin(((t - 2.75) / 0.35) * Math.PI); }
    if (t >= 3.1 && t < 3.5) { f.img = 'fish_happy'; c.img = t < 3.3 ? 'crow' : 'crow_shut'; }
    if (t >= 3.5 && t < 3.95) dip(c, pk(t, 3.5), 2);
    if (t >= 3.5 && t < 3.84) f.img = 'fish';
    if (t >= 3.84 && t < 4.2) { f.img = 'fish_stunned'; f.sq = damp(t, 3.84, 0.12); }
    if (t >= 4.5 && t < 4.95) {
      const k = pk(t, 4.5);
      dip(c, k, 3);
      f.img = 'fish_push';
      f.dx -= 4 * k;
    }
    if (t >= 4.95 && t < 5.5) f.img = 'fish_delight';
    if (t >= 5.5 && t < 6.05) { f.img = 'fish_stunned'; f.sq = damp(t, 5.5, 0.2); }
    if (t >= 6.05 && t < 8.35) {
      f.img = 'fish_happy';
      f.dy = hop(t, 6.1, 0.28, 3) + hop(t, 6.45, 0.28, 3);
      f.sq = damp(t, 6.73, 0.14);
    }
    if (t >= 6.1 && t < 6.55) c.img = 'crow_soft';
    if (t >= 6.55 && t < 7.75) { c.img = 'crow_snub'; c.sq = damp(t, 6.55, 0.12); }
    if ((t >= 7.75 && t < 8.35) || t >= 8.65) c.img = 'crow_soft';
    if (t >= 8.65) f.img = 'fish_happy';

    let p = null;
    let g = 0;
    if (t >= 1.0 && t < 1.72) {
      p = [18, 15];
      if (t >= 1.5) { const k = pk(t, 1.5); p = [18 + 3 * k, 15 + 8 * k]; }
      if (t >= 1.1 && t < 1.3) g = 3;
    } else if (t >= 1.72 && t < 2.95) {
      p = [20, 24];
      g = (t >= 2.05 && t < 2.1) || (t >= 2.25 && t < 2.3) ? 3 : (t >= 2.1 && t < 2.25) ? 4 : 0;
    } else if (t >= 2.95 && t < 3.74) {
      p = [20 - 3 * ez(t, 2.95, 3.08), 24];
    } else if (t >= 3.74 && t < 4.72) {
      p = [17 + 5 * ez(t, 3.74, 3.88) - 2 * ez(t, 4.25, 4.4), 24];
    } else if (t >= 4.72 && t < 5.5) {
      const k = (t - 4.72) / 0.78;
      p = [20 + (12 + 2 * fishHat) * k, 24 - (11 + 4 * fishHat) * k - 64 * k * (1 - k)];
      g = t > 5.0 && t < 5.15 ? 3 : 0;
    } else if (t >= 5.5 && t < 8.15) {
      const h = pyRound(11 * (1 - f.sq));
      p = [32 + 2 * fishHat, 28 + f.dy - h - 4 - 4 * fishHat];
      g = (t > 6.25 && t < 6.4) || (t > 7.2 && t < 7.35) ? 3 : 0;
    }
    return { c, f, p, g, fishHat };
  }

  function createSequinShow() {
    const DUR = 9.1;
    return {
      id: 'sequin',
      itemId: 'sequin',
      dur: DUR,
      snapshot(t) {
        const RAW = trinketCanvas('sequin');
        const { c, f, p } = evalSequin(t);
        const props = p && RAW ? [{ im: RAW, x: pyRound(p[0] + 1), y: pyRound(p[1] + 1), cx: pyRound(p[0] + 2), cy: pyRound(p[1] + 2), big: false }] : [];
        const where = t < 1.72 ? 'lost_mouth' : t >= 5.5 ? 'lost_sequin_head' : 'lost_mouth_ground';
        return { c, f, props, hasProp: props.length > 0, inEnding: t >= 8.15, fishEating: false, where };
      },
      render(ctx, t, drawActor) {
        const RAW = trinketCanvas('sequin');
        const { c, f, p, g, fishHat } = evalSequin(t);

        if (t >= 4.72 && t < 4.97) {
          const k = (t - 4.72) / 0.25;
          for (const [vx, vy] of [[-1, -0.5], [1, -0.5], [0, -1]]) {
            rows(ctx, ['w'], COL, 22 + vx * (2 + 4 * k), 23 + vy * (2 + 4 * k));
          }
        }

        drawActor(Nest.crow, c);
        drawActor(Nest.fish, f);

        if (p) {
          if (g) glint(ctx, pyRound(p[0]) + 2, pyRound(p[1]) + 2, 2);
          put(ctx, RAW, p[0] + 1, p[1] + 1);
        }
        if (t >= 8.15 && t < 8.4) {
          const k = (t - 8.15) / 0.25;
          for (let a = 0; a < 5; a++) {
            const q = a * 1.256 + 0.4;
            rows(ctx, [a % 2 ? 'y' : 'w'], COL, 34 + 2 * fishHat + Math.cos(q) * (2 + 5 * k), 15 - 4 * fishHat + Math.sin(q) * (1 + 4 * k));
          }
        }
        heart(ctx, t, 6.95, 40, 10);
        emoT(ctx, t, 3.86, 0.5, 'question', 'fish', f);
      },
    };
  }

  function evalPebble(t) {
    const [c, f] = base(t, 9.2);

    if (t >= 0.6 && t < 1.0) { c.img = Math.trunc(t * 6) % 2 ? 'crow_preen' : 'crow_preen2'; c.sq = 0; }
    if (t >= 1.0 && t < 1.5) c.sq = damp(t, 1.0, 0.12);
    if (t >= 1.5 && t < 1.95) dip(c, pk(t, 1.5));
    if (t >= 1.95 && t < 2.9) { c.img = 'crow_happy'; c.sq = damp(t, 1.95, 0.1); }
    if (t >= 2.2 && t < 2.75) f.dx -= 1.5 * ez(t, 2.2, 2.4);
    if (t >= 2.75 && t < 3.1) { f.img = 'fish_push'; f.dx -= 5 * Math.sin(((t - 2.75) / 0.35) * Math.PI); }
    if (t >= 2.9 && t < 3.1) c.img = 'crow';
    if (t >= 3.1 && t < 3.6) { c.img = 'crow_puff'; c.dy = hop(t, 3.1, 0.36, 6); c.sq = damp(t, 3.46, 0.16); }
    if (t >= 3.1 && t < 4.1) f.img = 'fish_stunned';
    if (t >= 3.6 && t < 5.2) {
      const out = t < 4.4;
      const k = out ? Math.min(1, (t - 3.6) / 0.55) : (t > 4.65 ? Math.min(1, (t - 4.65) / 0.5) : 0);
      c.img = 'crow';
      c.flip = out;
      c.dx = out ? -3 - 20 * k : -23 + 20 * k;
      c.dy = hops(t, 3.6, 4.15, 3, 2.5) + hops(t, 4.65, 5.15, 3, 2.5);
    }
    if (t >= 4.1 && t < 5.2) f.img = (t > 4.35 && t < 4.47) ? 'fish_shut' : 'fish';
    if (t >= 5.2 && t < 5.5) c.sq = damp(t, 5.2, 0.1);
    if (t >= 5.2 && t < 6.1) f.img = 'fish_sly';
    if (t >= 5.5 && t < 5.95) dip(c, pk(t, 5.5), 2);
    if (t >= 5.95 && t < 6.1) c.img = 'crow_tilt';
    if (t >= 6.1 && t < 6.4) {
      const k = (t - 6.1) / 0.3;
      c.img = 'crow_sit';
      c.dx = -3 + 9 * k;
      c.dy = -k - 28 * k * (1 - k);
    }
    if (t >= 6.4 && t < 9.0) {
      c.img = t < 7.4 ? 'crow_sit_shut' : 'crow_sit_soft';
      c.dx = 6;
      c.dy = -1;
      c.sq = damp(t, 6.4, 0.18);
    }
    if (t >= 6.4 && t < 6.75) f.img = 'fish_stunned';
    if (t >= 6.75 && t < 7.5) { f.img = 'fish_grin'; f.dy = hop(t, 6.8, 0.26, 2) + hop(t, 7.1, 0.26, 2); }
    if (t >= 6.4 && t < 7.5) f.dx = 5;
    if (t >= 7.5 && t < 9.0) {
      f.img = 'fish_happy';
      f.dx = 5 - 2 * ez(t, 7.5, 7.75);
      f.dy = hop(t, 7.5, 0.25, 2);
      f.sq = damp(t, 7.75, 0.12);
    }
    if (t >= 9.0 && t < 9.35) {
      const k = ez(t, 9.0, 9.3);
      c.img = 'crow'; c.dx = 6 - 6 * k; c.dy = hop(t, 9.0, 0.3, 3); c.sq = 0;
      f.img = 'fish'; f.dx = 3 - 3 * k; f.dy = hop(t, 9.0, 0.3, 2); f.sq = 0;
    }
    if (t >= 9.3) {
      c.img = 'crow_soft'; c.dx = 0; c.dy = 0; c.sq = damp(t, 9.3, 0.14);
      f.img = 'fish_happy'; f.dx = 0; f.dy = 0; f.sq = damp(t, 9.3, 0.18);
    }

    let p = null;
    let r = 0;
    let back = false;
    if ((t >= 1.0 && t < 1.72) || (t >= 4.65 && t < 5.72)) {
      const x0 = c.dx + 20;
      p = [x0 + 2, 15 + c.dy];
      for (const a of [1.5, 5.5]) {
        if (t >= a && t < a + 0.22) {
          const k = pk(t, a);
          p = [a < 2 ? 19 + 2 * k : 19 + k, 15 + 9 * k];
        }
      }
    } else if (t >= 1.72 && t < 2.92) {
      p = [20, 25];
    } else if (t >= 2.92 && t < 4.2) {
      const k = (t - 2.92) / 1.1;
      p = [20 - 27 * k, 25 + (0.5 - Math.abs(((k * 7) % 1) - 0.5)) * -1];
      r = Math.trunc(k * 12) % 4;
      back = t >= 3.44;
    } else if (t >= 5.72 && t < 9.0) {
      p = [17, 25];
      back = t >= 6.1;
    }
    return { c, f, p, r, back };
  }

  function createPebbleShow() {
    const DUR = 10.0;
    return {
      id: 'pebble',
      itemId: 'pebble',
      dur: DUR,
      snapshot(t) {
        const pb = trinketCanvas('pebble');
        const PR = [pb, rotPIL(pb, 90, 'pebble'), rotPIL(pb, 180, 'pebble'), rotPIL(pb, 270, 'pebble')];
        const { c, f, p, r } = evalPebble(t);
        const im = PR[r];
        const onScreen = p && p[0] > -4 && p[0] < 46;
        const props = onScreen && im ? [{ im, x: pyRound(p[0]), y: pyRound(p[1]), cx: pyRound(p[0]) + 2, cy: pyRound(p[1]) + 2, big: false }] : [];
        const inMouth = (t >= 1.0 && t < 1.72) || (t >= 4.65 && t < 5.72);
        return { c, f, props, hasProp: props.length > 0, inEnding: t >= 9.0, fishEating: false, where: inMouth ? 'lost_mouth' : 'lost_mouth_ground' };
      },
      render(ctx, t, drawActor) {
        const pb = trinketCanvas('pebble');
        const PR = [pb, rotPIL(pb, 90, 'pebble'), rotPIL(pb, 180, 'pebble'), rotPIL(pb, 270, 'pebble')];
        const { c, f, p, r, back } = evalPebble(t);

        if (p && back) put(ctx, PR[r], p[0], p[1]);
        if (t >= 6.4 && t < 6.65) {
          const k = (t - 6.4) / 0.25;
          for (const s of [-1, 1]) rows(ctx, ['d'], COL, 19 + s * (4 + 5 * k), 27 - k);
        }
        if (t >= 3.65 && t < 4.1 && Math.trunc(t * 20) % 3 === 0) {
          rows(ctx, ['d'], COL, c.dx + 20, 26);
        }

        drawActor(Nest.fish, f);
        drawActor(Nest.crow, c);

        if (p && !back) put(ctx, PR[r], p[0], p[1]);
        if (t >= 9.0 && t < 9.25) {
          const k = (t - 9.0) / 0.25;
          for (let a = 0; a < 5; a++) {
            const q = a * 1.256 + 0.4;
            rows(ctx, [a % 2 ? 'y' : 'w'], COL, 19 + Math.cos(q) * (2 + 5 * k), 26 + Math.sin(q) * (1 + 3 * k));
          }
        }
        heart(ctx, t, 7.85, 27, 8, 1.0);
        emoT(ctx, t, 3.13, 0.5, 'exclaim', 'crow', c);
      },
    };
  }

  function evalFlower(t) {
    const [c, f] = base(t, 9.3);
    const crowHat = Nest.hats.get(Nest.crow) ? 1 : 0;

    if (t >= 0.6 && t < 1.0) { c.img = Math.trunc(t * 6) % 2 ? 'crow_preen' : 'crow_preen2'; c.sq = 0; }
    if (t >= 1.0 && t < 1.7) { c.img = 'crow_soft'; c.sq = damp(t, 1.0, 0.12); }
    if (t >= 1.7 && t < 2.15) dip(c, pk(t, 1.7));
    if (t >= 2.15 && t < 2.7) { f.img = 'fish_delight'; f.dy = hop(t, 2.2, 0.3, 3); f.sq = damp(t, 2.5, 0.16); }
    if (t >= 2.3 && t < 3.7) c.img = Math.trunc(t * 4) % 2 ? 'crow_preen' : 'crow_preen2';
    if (t >= 2.7 && t < 4.75) f.dx = 4 - 3 * ez(t, 2.7, 2.95);
    if (t >= 2.95 && t < 3.55) { f.img = 'fish_shut'; f.sq = 0.05 + 0.05 * Math.sin((t - 2.95) * 12); }
    if (t >= 3.55 && t < 4.75) f.img = t < 4.3 ? 'fish_happy' : t < 4.5 ? 'fish_sly' : 'fish_happy';
    if (t >= 3.7 && t < 4.3) c.img = 'crow_snub';
    if (t >= 4.3 && t < 5.65) c.img = (t > 4.8 || Math.trunc(t * 4) % 2) ? 'crow_preen2' : 'crow_preen';
    const liftY = 13 + 5 * crowHat;
    if (t >= 4.75 && t < 5.2) {
      const k = (t - 4.75) / 0.45;
      f.img = 'fish_happy';
      f.dx = 1 - 10 * k;
      f.dy = -liftY * k - 16 * k * (1 - k);
    }
    if (t >= 5.2 && t < 5.65) {
      const k = (t - 5.2) / 0.45;
      f.img = 'fish_happy';
      f.dx = -9 + 12 * k;
      f.dy = -liftY * (1 - k) - 16 * k * (1 - k);
    }
    if (t >= 5.2 && t < 5.65) c.sq = damp(t, 5.2, 0.1);
    if (t >= 5.65 && t < 7.4) {
      f.img = t < 6.6 ? 'fish_grin' : 'fish_happy';
      f.dx = 3;
      f.dy = hop(t, 5.85, 0.26, 2) + hop(t, 6.15, 0.26, 2);
      f.sq = damp(t, 5.65, 0.18);
    }
    if (t >= 5.65 && t < 6.6) {
      c.img = (t > 6.1 && t < 6.22) ? 'crow_shut' : 'crow';
      c.sq = damp(t, 5.65, 0.08);
    }
    if (t >= 6.6 && t < 9.3) { c.img = 'crow_soft'; c.sq = damp(t, 6.6, 0.08); }
    if (t >= 7.4 && t < 9.3) {
      f.img = (t < 8.2 || t > 8.9) ? 'fish_happy' : 'fish_shut';
      f.dx = 3 - 6 * ez(t, 7.4, 7.75);
      f.dy = hop(t, 7.4, 0.35, 3);
      f.sq = damp(t, 7.75, 0.12);
    }
    if (t >= 9.3) {
      const k = ez(t, 9.3, 9.6);
      f.img = t < 9.6 ? 'fish' : 'fish_happy';
      f.dx = -3 + 3 * k;
      f.sq = damp(t, 9.6, 0.14);
      f.dy = hop(t, 9.3, 0.3, 2);
      c.img = t >= 9.6 ? 'crow_soft' : 'crow';
    }

    let p = null;
    if (t >= 1.0 && t < 1.92) {
      p = [18, 12 + (damp(t, 1.0, 0.12) > 0.05 ? 1 : 0)];
      if (t >= 1.7) {
        const k = pk(t, 1.7);
        p = t < 1.84
          ? [pyRound(c.dx) + 21, 12 + Math.min(3, Math.trunc(k * 3 + 0.5)) + pyRound(k)]
          : [20, t < 1.94 ? 16 + 8 * ((t - 1.84) / 0.1) ** 2 : 24];
      }
    } else if (t >= 1.92 && t < 4.5) {
      p = [20, 24];
    } else if (t >= 4.5 && t < 4.75) {
      p = [20, 24 - 3 * ez(t, 4.5, 4.68)];
    } else if (t >= 4.75 && t < 5.2) {
      p = [19 + f.dx, 21 + f.dy];
    } else if (t >= 5.2 && t < 9.2) {
      const h = pyRound(14 * (1 - c.sq));
      const pre = crowHat && (c.img === 'crow_preen' || c.img === 'crow_preen2');
      const hx = crowHat ? (pre ? 10 : 8) : 10;
      const hy = crowHat ? (pre ? 4 : 5) : 0;
      p = [hx, 27 + pyRound(c.dy) - h - 5 - hy];
    }
    return { c, f, p, crowHat };
  }

  function createFlowerShow() {
    const DUR = 10.0;
    return {
      id: 'flower',
      itemId: 'flower',
      dur: DUR,
      snapshot(t) {
        const FL = trinketCanvas('flower');
        const { c, f, p } = evalFlower(t);
        const props = p && FL ? [{ im: FL, x: pyRound(p[0]), y: pyRound(p[1]), cx: pyRound(p[0]) + 2, cy: pyRound(p[1]) + 2, big: false }] : [];
        const where = t < 1.84 ? 'lost_mouth' : t >= 5.2 ? 'lost_flower' : 'lost_mouth_ground';
        return { c, f, props, hasProp: props.length > 0, inEnding: t >= 9.2, fishEating: false, where };
      },
      render(ctx, t, drawActor) {
        const FL = trinketCanvas('flower');
        const { c, f, p, crowHat } = evalFlower(t);

        if (p && t >= 1.84 && t < 4.5) put(ctx, FL, p[0], p[1]);
        drawActor(Nest.crow, c);
        if (p && (t >= 4.5 || t < 1.84)) put(ctx, FL, p[0], p[1]);
        drawActor(Nest.fish, f);

        if (t >= 9.2 && t < 9.45) {
          const k = (t - 9.2) / 0.25;
          for (let a = 0; a < 5; a++) {
            const q = a * 1.256 + 0.4;
            rows(ctx, [a % 2 ? 'r' : 'w'], COL, 12 - 2 * crowHat + Math.cos(q) * (2 + 5 * k), 11 - 5 * crowHat + Math.sin(q) * (1 + 4 * k));
          }
        }
        heart(ctx, t, 3.5, 33, 12, 0.9);
        heart(ctx, t, 7.9, 21, 9, 1.0);
        heart(ctx, t, 8.25, 27, 12, 1.0);
      },
    };
  }

  S.registerShow('sequin', createSequinShow);
  S.registerShow('pebble', createPebbleShow);
  S.registerShow('flower', createFlowerShow);
})();
