(() => {
  const S = Nest.wardrobeShows;
  const { COL, pyRound, hop, damp, ez, chew, pk, dip, base, put, rows, heart, crumbs, emoT, flakeCanvas, rotPIL, flipX, drawCake } = S;

  function arc(t, a, d, x0, y0, x1, y1, h) {
    const k = Math.max(0, Math.min(1, (t - a) / d));
    return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - 4 * h * k * (1 - k)];
  }

  function makeProp(im, x, y, cx, cy, big = false) {
    return { im, x, y, cx, cy, big };
  }

  function evalFishFood(t) {
    const crowHat = Nest.hats.get(Nest.crow) ? 5 : 0;
    const FL = [[1.0, 26, 17, 2.05], [1.3, 37, 15, 2.85], [1.6, 13, 12 - crowHat, 4.75]];
    const c = { img: 'crow', dx: 0, dy: 0, sq: 0, flip: false };
    const f = { img: 'fish', dx: 0, dy: 0, sq: 0, flip: false };

    if (t >= 0.45 && t < 1.75) { f.img = 'fish_delight'; f.dy = hop(t, 0.5, 0.3, 2); }
    if (t >= 0.7 && t < 1.0) c.img = 'crow_tilt';
    if (t >= 1.75 && t < 2.25) {
      f.img = 'fish_happy';
      f.dy = hop(t, 1.8, 0.45, 6);
      f.dx = t > 1.8 ? 2 * Math.sin(Math.min(1, (t - 1.8) / 0.45) * Math.PI) : 0;
    }
    if (t >= 2.25 && t < 2.55) { f.img = 'fish_shut'; f.sq = chew(t, 2.25) + damp(t, 2.25, 0.12); }
    if (t >= 2.55 && t < 3.1) {
      f.img = t < 2.8 ? 'fish_delight' : 'fish_happy';
      f.dy = hop(t, 2.6, 0.5, 7);
      f.dx = 3 * Math.sin(Math.min(1, Math.max(0, (t - 2.6) / 0.5)) * Math.PI);
      f.flip = true;
    }
    if (t >= 3.1 && t < 3.5) { f.img = 'fish_shut'; f.sq = chew(t, 3.1) + damp(t, 3.1, 0.12); }
    if (t >= 3.35 && t < 4.4) { c.img = t < 3.95 ? 'crow' : 'crow_shut'; c.sq = t < 3.45 ? 0.06 : 0; }
    if (t >= 3.5 && t < 3.85) f.img = 'fish_stunned';
    if (t >= 3.85 && t < 4.4) { f.img = t < 4.1 ? 'fish_sly' : 'fish_delight'; f.sq = t > 4.2 ? 0.14 : 0; }
    const jumpH = crowHat ? 15 : 12;
    if (t >= 4.4 && t < 4.75) {
      const k = (t - 4.4) / 0.35;
      f.img = t > 4.65 ? 'fish_shut' : 'fish_happy';
      f.dx = -8 * k;
      f.dy = -jumpH * Math.sin((k * Math.PI) / 2);
    }
    if (t >= 4.75 && t < 5.15) {
      const k = (t - 4.75) / 0.4;
      f.img = 'fish_happy';
      f.dx = -8 + 8 * ez(t, 4.75, 5.15);
      f.dy = -jumpH * (1 - k * k);
    }
    if (t >= 4.4 && t < 4.75) c.img = 'crow_shut';
    if (t >= 4.75 && t < 5.5) {
      c.img = 'crow_puff';
      c.dy = hop(t, 4.75, 0.28, 2);
      c.sq = t < 4.9 ? -0.12 : damp(t, 5.03, 0.16);
    }
    if (t >= 5.15 && t < 5.6) { f.img = 'fish_happy'; f.sq = damp(t, 5.15, 0.2) + chew(t, 5.15); }
    if (t >= 5.5 && t < 6.5) { c.img = 'crow_snub'; c.sq = damp(t, 5.5, 0.12); }
    if (t >= 5.6 && t < 6.6) { f.img = 'fish_grin'; f.dy = hop(t, 5.7, 0.26, 2) + hop(t, 6.0, 0.26, 2); }
    if (t >= 6.5) c.img = t < 7.7 ? 'crow_soft' : 'crow';
    if (t >= 6.6 && t < 7.7) f.img = 'fish_happy';
    if (t >= 6.6 && t < 7.0) f.sq = damp(t, 6.6, 0.14);

    let can = null;
    if (t >= 0.35 && t < 2.1) {
      const y = -7 + 10 * ez(t, 0.35, 0.65) - 11 * ez(t, 1.75, 2.1);
      const s = t >= 0.9 && t < 1.65 ? [1, 1, -1, -1][Math.trunc(t * 20) % 4] : 0;
      const im = (t < 0.7 || t >= 1.85) ? Nest.img.fishfood_up : (t < 0.8 || t >= 1.75) ? Nest.img.fishfood_side : Nest.img.fishfood_down;
      can = { im, x: 20 + s, y };
    }
    const flakes = [];
    for (let i = 0; i < FL.length; i++) {
      const [a, x, y, e] = FL[i];
      if (t >= a && t < e) {
        const land = i < 2 ? e - 0.02 : 3.35;
        const k = Math.min(1, (t - a) / (land - a));
        const sw = 2.2 * Math.sin(k * 9 + i) * (1 - k);
        const px = 22 + (x - 22) * ez(k, 0, 0.7) + sw;
        const py = 10 + (y - 10) * k;
        const col = Math.trunc(t * 5 + i) % 2 ? '12' : '21';
        flakes.push({ px, py, col, i });
      }
    }
    return { c, f, can, flakes, FL };
  }

  function createFishFoodShow() {
    const DUR = 8.0;
    return {
      id: 'fishfood',
      itemId: 'fishfood',
      dur: DUR,
      snapshot(t) {
        const { c, f, can, flakes } = evalFishFood(t);
        const props = [];
        for (const fl of flakes) {
          props.push(makeProp(flakeCanvas(fl.col), pyRound(fl.px), pyRound(fl.py), pyRound(fl.px) + 1, pyRound(fl.py)));
        }
        if (can && can.im) {
          props.unshift(makeProp(can.im, pyRound(can.x), pyRound(can.y), pyRound(can.x) + Math.floor(can.im.width / 2), pyRound(can.y) + Math.floor(can.im.height / 2)));
        }
        const fishEating = (t >= 1.75 && t < 2.25) || (t >= 2.55 && t < 3.1) || (t >= 4.4 && t < 4.75);
        return { c, f, props, hasProp: props.length > 0, inEnding: t >= 4.75, fishEating, where: 'food' };
      },
      render(ctx, t, drawActor) {
        const { c, f, can, flakes, FL } = evalFishFood(t);
        if (can) put(ctx, can.im, can.x, can.y);

        drawActor(Nest.crow, c);
        drawActor(Nest.fish, f);

        for (const fl of flakes) {
          rows(ctx, [fl.col], COL, fl.px, fl.py);
        }
        for (let i = 0; i < FL.length; i++) {
          const [, x, y, e] = FL[i];
          if (t >= e && t < e + 0.25) {
            const k = (t - e) / 0.25;
            for (const [vx, vy] of [[-3, -2], [3, -2], [0, -4]]) {
              rows(ctx, ['2'], COL, x + vx * k, y + vy * k + 3 * k * k);
            }
          }
        }
        if (t >= 4.75 && t < 5.2) {
          const k = (t - 4.75) / 0.45;
          for (const [vx, vy] of [[-7, -4], [-3, -7], [3, -7]]) {
            rows(ctx, ['b'], COL, 13 + vx * (0.9 + 0.6 * k), 16 + vy * (0.9 + 0.5 * k) + 4 * k * k);
          }
        }
        heart(ctx, t, 6.7, 35, 12);
        emoT(ctx, t, 5.0, 0.5, 'exclaim', 'crow', c);
      },
    };
  }

  function evalBerry(t) {
    const G = 29;
    const b0 = Nest.img.berry_o;
    const R = [b0, rotPIL(b0, 270, 'berry_o'), rotPIL(b0, 180, 'berry_o'), rotPIL(b0, 90, 'berry_o')];
    const [c, f] = base(t, 8.0);
    const crowHat = Nest.hats.get(Nest.crow) ? 4 : 0;

    if (t >= 0.5 && t < 1.0) f.img = 'fish_delight';
    if (t >= 1.15 && t < 1.6) dip(c, 0.6 * ez(t, 1.15, 1.4), 2);
    if (t >= 1.6 && t < 2.15) dip(c, 0.6, 2);
    if (t >= 1.3 && t < 2.5) { f.img = 'fish_delight'; f.sq = 0.1; f.dx -= 1; }
    if (t >= 2.15 && t < 2.5) { c.img = 'crow'; c.sq = damp(t, 2.15, 0.08); }
    if (t >= 2.5 && t < 2.95) dip(c, pk(t, 2.5));
    if (t >= 2.7 && t < 3.1) { f.img = 'fish_stunned'; f.sq = damp(t, 2.7, 0.1); }
    if (t >= 3.1 && t < 3.45) { f.img = 'fish_delight'; f.dy = hop(t, 3.1, 0.3, 4); }
    if (t >= 2.95 && t < 4.75) { c.img = 'crow_snub'; c.sq = damp(t, 2.95, 0.12); }
    if (t >= 3.45 && t < 3.9) {
      const k = pk(t, 3.45);
      f.img = 'fish_shut';
      f.sq = 0.1 * k;
      f.dx -= 3 * k;
    }
    if (t >= 3.9 && t < 4.35) { f.img = 'fish_happy'; f.sq = chew(t, 3.9); }
    if (t >= 4.35 && t < 4.75) { f.img = 'fish_happy'; f.dy = hop(t, 4.37, 0.28, 3); }
    if (t >= 4.75 && t < 5.25) {
      c.img = 'crow_puff';
      c.dy = hop(t, 4.78, 0.26, 2);
      c.sq = t < 4.85 ? 0.16 : damp(t, 5.04, 0.16);
    }
    if (t >= 5.25 && t < 5.9) c.img = t < 5.6 ? 'crow_tilt' : 'crow';
    if (t >= 4.75 && t < 5.1) f.img = 'fish_stunned';
    if (t >= 5.1 && t < 5.45) { f.img = 'fish_grin'; f.dy = hop(t, 5.13, 0.26, 2); }
    if (t >= 5.45 && t < 5.95) {
      const k = Math.sin(((t - 5.45) / 0.5) * Math.PI);
      f.img = 'fish_push';
      f.dx -= 5 * k;
    }
    if (t >= 5.95 && t < 6.9) f.img = 'fish_happy';
    if (t >= 5.9 && t < 6.1) c.img = 'crow_soft';
    if (t >= 6.1 && t < 6.55) dip(c, pk(t, 6.1));
    if (t >= 6.55 && t < 7.0) { c.img = 'crow_shut'; c.sq = chew(t, 6.55); }
    if (t >= 7.0 && t < 7.6) { c.img = 'crow_happy'; c.sq = damp(t, 7.0, 0.12); }
    if (t >= 6.9 && t < 8.0) { f.img = 'fish_happy'; f.dy = hop(t, 7.0, 0.28, 3); f.sq = damp(t, 7.28, 0.16); }
    if ((t >= 7.6 && t < 8.0) || t >= 8.3) c.img = 'crow_soft';
    if (t >= 8.3) f.img = 'fish_happy';

    const pick = (x, y, r = 0) => {
      const im = R[((Math.trunc(r) % 4) + 4) % 4];
      return im ? { im, x, y: y - im.height } : null;
    };
    let backB = null;
    let frontB = null;
    if (t >= 0.55 && t < 3.67) {
      if (t < 0.85) { const k = (t - 0.55) / 0.3; backB = pick(21, -3 + (G + 3) * k * k); }
      else if (t < 1.1) backB = pick(21, G + hop(t, 0.85, 0.25, 5), (t - 0.85) / 0.13);
      else if (t < 2.72) backB = pick(21, G, 0);
      else { const k = ez(t, 2.72, 3.05); backB = pick(21 + 5 * k, G, 4 * k); }
    }
    if (t >= 5.2 && t < 6.32) {
      if (t < 5.4) backB = pick(23, G + hop(t, 5.2, 0.2, 2), 0);
      else if (t < 5.66) backB = pick(23, G, 0);
      else { const k = ez(t, 5.66, 5.9); backB = pick(23 - 4 * k, G, 4 - 4 * k); }
    }
    if (t >= 4.45 && t < 5.2) {
      if (t < 4.75) {
        const k = (t - 4.45) / 0.3;
        frontB = pick(11, -3 + (17 - crowHat) * k * k);
      } else {
        const k = (t - 4.75) / 0.45;
        frontB = pick(11 + 12 * k, (13 - crowHat) + (16 + crowHat) * k * k - 22 * k * (1 - k), k * 4);
      }
    }
    return { c, f, backB, frontB };
  }

  function createBerryShow() {
    const DUR = 8.8;
    return {
      id: 'berry',
      itemId: 'berry',
      dur: DUR,
      snapshot(t) {
        const { c, f, backB, frontB } = evalBerry(t);
        const props = [];
        const b = frontB || backB;
        if (b) props.push(makeProp(b.im, pyRound(b.x), pyRound(b.y), pyRound(b.x) + 2, pyRound(b.y) + 2));
        return { c, f, props, hasProp: props.length > 0, inEnding: t >= 6.32, fishEating: t >= 3.45 && t < 3.67, where: 'food' };
      },
      render(ctx, t, drawActor) {
        const { c, f, backB, frontB } = evalBerry(t);
        if (backB) put(ctx, backB.im, backB.x, backB.y);
        crumbs(ctx, t, 3.67, 27, 25);
        crumbs(ctx, t, 6.32, 20, 25);
        if (t >= 0.85 && t < 1.1) {
          const k = (t - 0.85) / 0.25;
          for (const s of [-1, 1]) rows(ctx, ['d'], COL, 23 + s * (3 + 4 * k), 28 - k);
        }

        drawActor(Nest.crow, c);
        drawActor(Nest.fish, f);

        if (frontB) put(ctx, frontB.im, frontB.x, frontB.y);
        heart(ctx, t, 7.05, 35, 12);
        emoT(ctx, t, 4.95, 0.6, 'question', 'crow', c);
      },
    };
  }

  function evalPeanut(t) {
    const NUT = Nest.img.nut;
    const KW = Nest.img.nut_red;
    const KN = Nest.img.nut_half_l;
    const KF = Nest.img.nut_half_r;
    const HL = Nest.img.nut_shell_bottom;
    const HR = Nest.img.nut_shell_top;
    const [c, f] = base(t, 8.2);

    if (t >= 0.55 && t < 1.35) f.img = 'fish_delight';
    if (t >= 1.4 && t < 1.85) dip(c, pk(t, 1.4));
    if (t >= 1.85 && t < 2.5) { c.img = 'crow_tilt'; c.sq = damp(t, 1.85, 0.08); }
    if (t >= 2.5 && t < 2.7) { c.img = 'crow'; c.sq = -0.08; c.dx -= 1; }
    if (t >= 2.7 && t < 3.15) dip(c, pk(t, 2.7));
    if (t >= 3.15 && t < 4.4) { f.img = 'fish_stunned'; f.sq = damp(t, 3.15, 0.22); }
    if (t >= 3.4 && t < 5.5) {
      c.dx += 6 * ez(t, 3.4, 3.65) - 6 * ez(t, 5.2, 5.45);
      c.dy = hop(t, 3.4, 0.25, 2) + hop(t, 5.2, 0.25, 2);
      c.sq = damp(t, 3.65, 0.1) + damp(t, 5.45, 0.1);
      c.img = (t < 3.85 || (t >= 4.2 && t < 4.6) || t >= 5.2) ? 'crow' : t < 4.2 ? 'crow_tilt' : 'crow_soft';
    }
    if (t >= 4.4 && t < 5.3) { f.img = 'fish_grin'; f.dy = hop(t, 4.45, 0.26, 2) + hop(t, 4.75, 0.26, 2); }
    if (t >= 5.3 && t < 6.2) f.img = t < 5.82 ? 'fish' : 'fish_delight';
    if (t >= 5.6 && t < 6.05) dip(c, pk(t, 5.6));
    if (t >= 6.2 && t < 6.65) {
      const k = pk(t, 6.2);
      dip(c, k, 2);
      f.img = 'fish_shut';
      f.dy = -k;
      f.dx -= 4 * k;
    }
    if (t >= 6.65 && t < 7.1) {
      c.img = 'crow_shut';
      c.sq = chew(t, 6.65);
      f.img = 'fish_happy';
      f.sq = chew(t, 6.65);
    }
    if (t >= 7.1 && t < 8.2) {
      c.img = t < 7.7 ? 'crow_happy' : 'crow_soft';
      c.sq = damp(t, 7.1, 0.12);
      f.img = 'fish_happy';
      f.dy = hop(t, 7.15, 0.28, 3);
      f.sq = damp(t, 7.43, 0.16);
    }
    if (t >= 8.5) { c.img = 'crow_soft'; f.img = 'fish_happy'; }

    const back = [];
    const front = [];
    const gone = 8.0;
    if (t >= 0.55 && t < 2.85) {
      const y = t < 0.85
        ? -6 + 30 * ((t - 0.55) / 0.3) ** 2
        : 24 + hop(t, 0.85, 0.2, 4) + hop(t, 1.05, 0.14, 1) + hop(t, 1.62, 0.14, 2);
      if (NUT) back.push({ im: NUT, x: 20, y });
    } else if (t >= 2.85 && t < 5.82) {
      if (KW) back.push({ im: KW, x: 20, y: 24 + hop(t, 2.85, 0.25, 3) });
    } else if (t >= 5.82 && t < 6.42) {
      const k = ez(t, 5.82, 5.95);
      if (KN) back.push({ im: KN, x: 21 - k, y: 25 + hop(t, 5.82, 0.13, 1) });
      if (KF) back.push({ im: KF, x: 22 + 2 * k, y: 25 + hop(t, 5.82, 0.13, 1) });
    }
    if (t >= 2.85 && t < gone && HL) {
      const [hx, hy] = t < 3.4 ? arc(t, 2.85, 0.55, 20, 24, 1, 27, 8) : [1, 27 + hop(t, 3.4, 0.15, 1)];
      back.push({ im: HL, x: hx, y: hy });
    }
    if (t >= 3.5 && t < gone && HR) back.push({ im: HR, x: 39, y: 26 + hop(t, 3.5, 0.15, 1) });
    if (t >= 3.3 && t < 3.5 && HR) {
      const [hx, hy] = arc(t, 3.15, 0.35, 30, 15, 39, 26, 7);
      back.push({ im: HR, x: hx, y: hy });
    }
    if (t >= 2.85 && t < 3.15 && HR) {
      const [hx, hy] = arc(t, 2.85, 0.3, 20, 22, 30, 15, 5);
      front.push({ im: HR, x: hx, y: hy });
    } else if (t >= 3.15 && t < 3.3 && HR) {
      const [hx, hy] = arc(t, 3.15, 0.35, 30, 15, 39, 26, 7);
      front.push({ im: HR, x: hx, y: hy });
    }
    return { c, f, back, front, gone };
  }

  function createPeanutShow() {
    const DUR = 9.0;
    return {
      id: 'nut',
      itemId: 'nut',
      dur: DUR,
      snapshot(t) {
        const { c, f, back, front, gone } = evalPeanut(t);
        const props = [...back, ...front].map((p) => makeProp(p.im, pyRound(p.x), pyRound(p.y), pyRound(p.x) + Math.floor(p.im.width / 2), pyRound(p.y) + Math.floor(p.im.height / 2)));
        return { c, f, props, hasProp: props.length > 0, inEnding: t >= gone, fishEating: t >= 6.2 && t < 6.42, where: 'food' };
      },
      render(ctx, t, drawActor) {
        const { c, f, back, front, gone } = evalPeanut(t);
        for (const p of back) put(ctx, p.im, p.x, p.y);
        if (t >= 0.85 && t < 1.1) {
          const k = (t - 0.85) / 0.25;
          for (const s of [-1, 1]) rows(ctx, ['d'], COL, 22 + s * (4 + 4 * k), 28 - k);
        }

        drawActor(Nest.crow, c);
        drawActor(Nest.fish, f);

        for (const p of front) put(ctx, p.im, p.x, p.y);
        for (const [a, x, y] of [[1.62, 22, 22], [2.85, 22, 23], [3.15, 32, 17], [5.82, 23, 23]]) {
          if (t >= a && t < a + 0.25) {
            const k = (t - a) / 0.25;
            for (const [vx, vy] of [[-1, -0.5], [1, -0.5], [0, -1]]) {
              rows(ctx, ['w'], COL, x + vx * (2 + 4 * k), y + vy * (2 + 4 * k));
            }
          }
        }
        crumbs(ctx, t, 6.42, 20, 25);
        crumbs(ctx, t, 6.42, 26, 25);
        if (t >= gone && t < gone + 0.2) {
          const k = (t - gone) / 0.2;
          for (const x of [3, 41]) {
            for (const s of [-1, 1]) rows(ctx, ['y'], COL, x + s * (1 + 3 * k), 27 - 2 * k);
          }
        }
        heart(ctx, t, 7.25, 35, 12);
        emoT(ctx, t, 3.35, 0.6, 'exclaim', 'fish', f);
      },
    };
  }

  const SWAY = [-1, 0, 1, 0];
  const sw = (t) => (t < 2.5
    ? SWAY[Math.trunc((t - 1.9) / 0.1 + 1e-6) % 4]
    : SWAY[Math.trunc((t - 2.5) / 0.2 + 1e-6) % 4]);

  function evalPudding(t) {
    const PL = Nest.img.plate_0_o;
    const P2 = Nest.img.pudding_2_o;
    const P1 = Nest.img.pudding_1_o;
    const J = { '-1': Nest.img.pudding_j0_o, '0': P2, '1': Nest.img.pudding_j1_o };
    const MO = Nest.img.pudding_mold_o;
    const MS = Nest.img.pudding_mold_short_o;

    const c = {
      img: 'crow',
      dx: -3 * ez(t, 0.35, 0.6) + 3 * ez(t, 9.75, 10.05),
      dy: hop(t, 0.35, 0.25, 2) + hop(t, 9.75, 0.3, 2),
      sq: damp(t, 0.6, 0.12) + damp(t, 10.05, 0.14),
      flip: false,
    };
    const f = {
      img: 'fish',
      dx: 4 * ez(t, 0.35, 0.6) - 4 * ez(t, 9.75, 10.05),
      dy: hop(t, 0.35, 0.25, 3) + hop(t, 9.75, 0.3, 3),
      sq: damp(t, 0.6, 0.14) + damp(t, 10.05, 0.18),
      flip: false,
    };

    if (t >= 1.3 && t < 1.85) { c.img = 'crow_tilt'; f.dx -= 1; }
    if (t >= 2.0 && t < 2.5) { f.img = 'fish_delight'; f.dy = hop(t, 2.02, 0.3, 4); f.sq = damp(t, 2.32, 0.2); }
    if (t >= 2.5 && t < 4.3) { f.img = 'fish_happy'; f.dx += sw(t); }
    if (t >= 2.5 && t < 4.5) c.img = 'crow';
    if (t >= 2.9 && t < 3.3) c.img = 'crow_soft';
    if (t >= 3.3 && t < 4.3) { c.img = 'crow_soft'; c.dx += sw(t); }
    if (t >= 4.3 && t < 4.75) { c.img = 'crow'; c.sq = -0.1; }
    if (t >= 4.3 && t < 4.6) f.img = 'fish';
    if (t >= 4.75 && t < 5.5) c.img = 'crow_shut';
    if (t >= 4.6 && t < 5.0) f.img = 'fish_sly';
    if (t >= 5.0 && t < 5.5) { f.img = 'fish_grin'; f.dy = hop(t, 5.0, 0.24, 2) + hop(t, 5.26, 0.24, 2); }
    if (t >= 5.5 && t < 5.95) dip(c, pk(t, 5.5));
    if (t >= 5.95 && t < 6.4) { c.img = 'crow_shut'; c.sq = chew(t, 5.95); }
    if (t >= 6.4 && t < 7.0) { c.img = 'crow_happy'; c.sq = damp(t, 6.4, 0.12); }
    if (t >= 7.0 && t < 7.3) c.img = 'crow';
    if (t >= 7.3 && t < 7.8) dip(c, Math.sin(((t - 7.3) / 0.5) * Math.PI));
    if (t >= 7.5 && t < 8.1) { f.img = 'fish_delight'; f.dy = hop(t, 7.75, 0.26, 3); }
    if (t >= 7.8 && t < 9.75) c.img = 'crow_soft';
    if (t >= 8.1 && t < 8.55) {
      const k = pk(t, 8.1);
      f.img = 'fish_shut';
      f.dy = -k;
      f.dx -= 3.5 * k;
    }
    if (t >= 8.55 && t < 9.0) { f.img = 'fish_happy'; f.sq = chew(t, 8.55); }
    if (t >= 9.0 && t < 9.75) { f.img = 'fish_happy'; f.dy = hop(t, 9.0, 0.28, 3); f.sq = damp(t, 9.28, 0.18); }
    if (t >= 10.05) { c.img = 'crow_soft'; f.img = 'fish_happy'; }

    const X = 19 + 2 * ez(t, 7.48, 7.62);
    const B = 29;
    return { c, f, X, B, PL, P2, P1, J, MO, MS };
  }

  function createPuddingShow() {
    const DUR = 10.4;
    return {
      id: 'pudding',
      itemId: 'pudding',
      dur: DUR,
      snapshot(t) {
        const { c, f, X, B, PL, P2, P1, J, MO, MS } = evalPudding(t);
        const props = [];
        if (t >= 0.55 && t < 9.65) {
          if (t < 1.9) {
            const pyo = t < 0.77 ? -24 * (1 - Math.min(1, (t - 0.55) / 0.22) ** 2) : hop(t, 0.77, 0.14, 2);
            if (PL) props.push(makeProp(PL, pyRound(X), pyRound(B - 5 + pyo), pyRound(X) + 3, pyRound(B - 5 + pyo) + 2));
            const tp = B - 6;
            if (t >= 0.95 && t < 1.2 && MO) props.push(makeProp(MO, pyRound(X), pyRound(tp - 1 - 22 * (1 - ((t - 0.95) / 0.25) ** 2)), pyRound(X) + 3, pyRound(tp)));
            else if (t >= 1.2 && t < 1.3 && MS) props.push(makeProp(MS, pyRound(X), pyRound(tp), pyRound(X) + 3, pyRound(tp) + 2));
            else if (t >= 1.3 && MO) {
              const wig = t >= 1.45 && t < 1.7 ? [1, 0, -1, 0][Math.trunc((t - 1.45) / 0.05 + 1e-6) % 4] : 0;
              props.push(makeProp(MO, pyRound(X + wig), pyRound(tp - 1), pyRound(X) + 3, pyRound(tp) + 2));
            }
          } else if (t < 5.72) {
            const im = t < 4.3 ? J[String(sw(t))] : P2;
            if (im) props.push(makeProp(im, pyRound(X), B - 6, pyRound(X) + 3, B - 4));
            if (t < 2.3 && MO) {
              const k = (t - 1.9) / 0.4;
              props.push(makeProp(MO, pyRound(X), pyRound(B - 7 - 24 * k * k), pyRound(X) + 3, pyRound(B - 5 - 24 * k * k)));
            }
          } else if (t < 8.32) {
            if (P1) props.push(makeProp(P1, pyRound(X), B - P1.height, pyRound(X) + 3, B - 4));
          } else if (PL) {
            props.push(makeProp(PL, pyRound(X), B - 5, pyRound(X) + 3, B - 3));
          }
        }
        return { c, f, props, hasProp: props.length > 0, inEnding: t >= 9.65, fishEating: t >= 8.1 && t < 8.32, where: 'food' };
      },
      render(ctx, t, drawActor) {
        const { c, f, X, B, PL, P2, P1, J, MO, MS } = evalPudding(t);
        if (t >= 0.55 && t < 9.65) {
          if (t < 1.9) {
            const pyo = t < 0.77 ? -24 * (1 - Math.min(1, (t - 0.55) / 0.22) ** 2) : hop(t, 0.77, 0.14, 2);
            put(ctx, PL, X, B - 5 + pyo);
            const tp = B - 6;
            if (t >= 0.95 && t < 1.2) put(ctx, MO, X, tp - 1 - 22 * (1 - ((t - 0.95) / 0.25) ** 2));
            else if (t >= 1.2 && t < 1.3) put(ctx, MS, X, tp);
            else if (t >= 1.3) {
              const wig = t >= 1.45 && t < 1.7 ? [1, 0, -1, 0][Math.trunc((t - 1.45) / 0.05 + 1e-6) % 4] : 0;
              put(ctx, MO, X + wig, tp - 1);
            }
          } else if (t < 5.72) {
            put(ctx, t < 4.3 ? J[String(sw(t))] : P2, X, B - 6);
            if (t < 2.3) {
              const k = (t - 1.9) / 0.4;
              put(ctx, MO, X, B - 7 - 24 * k * k);
            }
          } else if (t < 8.32) {
            let k = 0;
            for (const a of [5.72, 7.5]) {
              if (t >= a && t < a + 0.5) k = [1, 1, 0, -1, -1, 0, 1, 0, -1, 0][Math.trunc((t - a) * 20 + 1e-6) % 10];
            }
            if (P1) {
              const rx = pyRound(X - 1);
              const ry = pyRound(B - P1.height);
              for (let row = 0; row < P1.height; row++) {
                ctx.drawImage(P1, 0, row, P1.width, 1, rx + 1 + (row < 2 ? k : 0), ry + row, P1.width, 1);
              }
            }
          } else {
            put(ctx, PL, X, B - 5);
          }
        }

        for (const [d0, n] of [[0.77, 2], [1.2, 3]]) {
          if (t >= d0 && t < d0 + 0.25) {
            const k = (t - d0) / 0.25;
            for (const s of [-1, 1]) {
              rows(ctx, ['d'], COL, 22.5 + s * (4 + n * 2 * k), 28 - 1.5 * k);
              if (k < 0.6) rows(ctx, ['d'], COL, 22.5 + s * (5 + n * 2 * k), 28);
            }
          }
        }
        if (t >= 9.65 && t < 9.9) {
          const k = (t - 9.65) / 0.25;
          for (let a = 0; a < 5; a++) {
            const q = a * 1.256 + 0.4;
            rows(ctx, [a % 2 ? 'y' : 'w'], COL, 24 + Math.cos(q) * (2 + 5 * k), 26 + Math.sin(q) * (1 + 3 * k));
          }
        }
        for (const d of [5.72, 8.32]) crumbs(ctx, t, d, X + 3, 23, 'wc');

        drawActor(Nest.crow, c);
        drawActor(Nest.fish, f);

        if (t >= 9.05 && t < 9.7) {
          const k = (t - 9.05) / 0.65;
          if (k < 0.8 || Math.trunc(t * 20) % 2) {
            rows(ctx, ['r.r', 'rrr', '.r.'], COL, 35 + Math.sin(k * 5) * 0.7, 12 - 5 * k);
          }
        }
        emoT(ctx, t, 4.3, 0.5, 'exclaim', 'crow', c);
      },
    };
  }

  const LEMON_PAL = { ...COL, c: '#f0c878' };
  const sh = (t) => (Math.trunc(t * 20) % 4 < 2 ? 1 : 0);

  function lemonJellyDh(t) {
    for (const t0 of [1.1, 1.55]) {
      const i = Math.trunc((t - t0) * 20 + 1e-6);
      if (t >= t0 - 1e-6 && i >= 0 && i < 2) return -1;
    }
    return 0;
  }

  function drawSour(ctx, t, x, y, t0, n = 3) {
    const a = t - t0;
    for (let i = 0; i < n; i++) {
      const k = (a * 1.7 + i / n) % 1;
      if (k < 0.75) {
        const an = -Math.PI * (0.2 + 0.3 * i);
        rows(ctx, ['y'], LEMON_PAL, x + Math.cos(an) * (6 + 5 * k), y + Math.sin(an) * (6 + 5 * k));
      }
    }
  }

  function lemonProps(t, halfIm, bodyEnd) {
    const PL = Nest.img.plate_0_o;
    const BODY = Nest.img.lemoncake_body_o;
    const FULL = Nest.img.lemoncake_2_o;
    const FALL = Nest.img.lemoncake_fall_o;
    const TOP = Nest.img.lemon_top_o;
    const X = 19, B = 29;
    const props = [];
    if (t >= 0.55 && t < 9.5) {
      const pyo = t < 0.77 ? -24 * (1 - Math.min(1, (t - 0.55) / 0.22) ** 2) : hop(t, 0.77, 0.14, 2);
      if (t < 1.1) {
        if (PL) props.push(makeProp(PL, X, pyRound(B - 5 + pyo), X + 3, pyRound(B - 3 + pyo)));
        if (t >= 0.9 && FALL) {
          const fy = pyRound(22 - 20 * (1 - ((t - 0.9) / 0.2) ** 2));
          props.push(makeProp(FALL, X, fy, X + 3, fy + 3));
        }
      } else if (t >= 8.17) {
        if (PL) props.push(makeProp(PL, X, B - 5, X + 3, B - 3));
      } else {
        const isBody = t < 1.85 || (t >= 2.22 && t < bodyEnd);
        const im = isBody ? BODY : t < 2.22 ? FULL : halfIm;
        if (im) props.push(makeProp(im, X, B - im.height, X + 3, B - 4));
        const top = B - 2 - ((im ? im.height : 7) - 2 + lemonJellyDh(t));
        if (t >= 1.55 && t < 1.85 && TOP) {
          const ty = pyRound(top - (t < 1.65 - 1e-6 ? 0 : 3 * Math.sin((Math.PI * (t - 1.65)) / 0.2)));
          props.push(makeProp(TOP, X + 2, ty, X + 3, ty + 1));
        } else if (t >= 1.35 && t < 1.55 && TOP) {
          const ty = pyRound(top - 1 - 15 * (1 - ((t - 1.35) / 0.2) ** 2));
          props.push(makeProp(TOP, X + 2, ty, X + 3, ty + 1));
        }
      }
    }
    return props;
  }

  function drawLemonCake(ctx, t, halfIm, halfKey, bodyEnd) {
    const PL = Nest.img.plate_0_o;
    const BODY = Nest.img.lemoncake_body_o;
    const FULL = Nest.img.lemoncake_2_o;
    const FALL = Nest.img.lemoncake_fall_o;
    const TOP = Nest.img.lemon_top_o;
    const X = 19, B = 29;
    if (t >= 0.55 && t < 9.5) {
      const pyo = t < 0.77 ? -24 * (1 - Math.min(1, (t - 0.55) / 0.22) ** 2) : hop(t, 0.77, 0.14, 2);
      if (t < 1.1) {
        put(ctx, PL, X, B - 5 + pyo);
        if (t >= 0.9) put(ctx, FALL, X, 22 - 20 * (1 - ((t - 0.9) / 0.2) ** 2));
      } else if (t >= 8.17) {
        put(ctx, PL, X, B - 5);
      } else {
        const isBody = t < 1.85 || (t >= 2.22 && t < bodyEnd);
        const im = isBody ? BODY : t < 2.22 ? FULL : halfIm;
        const key = isBody ? 'lemoncake_body_o' : t < 2.22 ? 'lemoncake_2_o' : halfKey;
        const top = drawCake(ctx, im, key, X, B, lemonJellyDh(t), 0, 0);
        if (t >= 1.55 && t < 1.85) {
          put(ctx, TOP, X + 2, top - (t < 1.65 - 1e-6 ? 0 : 3 * Math.sin((Math.PI * (t - 1.65)) / 0.2)));
        }
        if (t >= 1.35 && t < 1.55) {
          put(ctx, TOP, X + 2, top - 1 - 15 * (1 - ((t - 1.35) / 0.2) ** 2));
        }
      }
    }
    for (const [d0, n] of [[0.77, 2], [1.1, 3]]) {
      if (t >= d0 && t < d0 + 0.3) {
        const k = (t - d0) / 0.3;
        for (const s of [-1, 1]) {
          rows(ctx, ['d'], LEMON_PAL, 22.5 + s * (4 + n * 2 * k), 28 - 1.5 * k);
          if (k < 0.6) rows(ctx, ['d'], LEMON_PAL, 22.5 + s * (5 + n * 2 * k), 28);
        }
      }
    }
    if (t >= 9.5 && t < 9.75) {
      const k = (t - 9.5) / 0.25;
      for (let a = 0; a < 5; a++) {
        const q = a * 1.256 + 0.4;
        rows(ctx, [a % 2 ? 'y' : 'w'], LEMON_PAL, 22 + Math.cos(q) * (2 + 5 * k), 26 + Math.sin(q) * (1 + 3 * k));
      }
    }
  }

  function evalLemonFish(t) {
    const c = {
      img: 'crow',
      dx: -3 * ez(t, 0.35, 0.6) + 3 * ez(t, 9.55, 9.85),
      dy: hop(t, 0.35, 0.25, 2) + hop(t, 9.55, 0.3, 2),
      sq: damp(t, 0.6, 0.12) + damp(t, 9.85, 0.14),
      flip: false,
    };
    const f = {
      img: 'fish',
      dx: 4 * ez(t, 0.35, 0.6) - 4 * ez(t, 9.55, 9.85),
      dy: hop(t, 0.35, 0.25, 3) + hop(t, 9.55, 0.3, 3),
      sq: damp(t, 0.6, 0.14) + damp(t, 9.85, 0.18),
      flip: false,
    };

    if (t >= 1.6 && t < 2.0) { f.img = 'fish_delight'; f.dy = hop(t, 1.62, 0.28, 4); f.sq += damp(t, 1.9, 0.2); }
    if (t >= 2.0 && t < 2.45) { const k = pk(t, 2.0); f.img = 'fish_shut'; f.dx -= 5 * k; f.dy = -k; }
    if (t >= 2.45 && t < 2.95) { f.img = 'fish_happy'; f.sq = Math.trunc((t - 2.45) / 0.12) % 2 === 0 ? 0.1 : 0; }
    if (t >= 2.95 && t < 3.1) f.img = 'fish_stunned';
    if (t >= 3.1 && t < 4.05) { f.img = 'fish_push'; f.sq = -0.22 + 0.02 * Math.sin(t * 9); f.dx += sh(t); }
    if (t >= 4.05 && t < 4.35) { f.img = 'fish_shut'; f.sq = damp(t, 4.05, 0.24); }
    if (t >= 4.35 && t < 6.35) f.img = (t > 5.3 && t < 5.42) ? 'fish_shut' : 'fish';
    if (t >= 6.35 && t < 6.65) { f.img = 'fish_stunned'; f.dy = hop(t, 6.35, 0.25, 2); }
    if (t >= 6.65 && t < 7.7) { f.img = 'fish_grin'; f.dy = hop(t, 6.75, 0.26, 2) + hop(t, 7.05, 0.26, 2) + hop(t, 7.35, 0.26, 2); }

    if (t >= 1.45 && t < 2.5) c.img = t > 1.7 ? 'crow_soft' : 'crow';
    if (t >= 3.15 && t < 4.2) c.img = 'crow_tilt';
    if (t >= 4.4 && t < 4.85) dip(c, pk(t, 4.4));
    if (t >= 4.85 && t < 5.3) { c.img = 'crow_shut'; c.sq = Math.trunc((t - 4.85) / 0.12) % 2 === 0 ? 0.07 : 0; }
    if (t >= 5.3 && t < 6.35) {
      c.img = (t > 5.55 && t < 5.67) ? 'crow_shut' : 'crow';
      if (t > 5.85) { c.dx += sh(t) * 0.99; c.sq = -0.05 * (t - 5.85) / 0.5; }
    }
    if (t >= 6.35 && t < 7.0) {
      c.img = 'crow_puff';
      c.dy = hop(t, 6.35, 0.3, 4);
      c.sq = t < 6.5 ? -0.22 : damp(t, 6.65, 0.2);
      if (t > 6.65) c.dx += sh(t);
    }
    if (t >= 7.0 && t < 7.75) { c.img = 'crow_snub'; c.sq = damp(t, 7.0, 0.12); }

    if (t >= 7.95 && t < 8.4) {
      const k = pk(t, 7.95);
      dip(c, k);
      f.img = 'fish_shut';
      f.dy = -k;
      f.dx -= 4 * k;
    }
    if (t >= 8.4 && t < 8.7) {
      const q = chew(t, 8.4);
      c.img = 'crow_shut'; c.sq = q;
      f.img = 'fish_happy'; f.sq = q;
    }
    if (t >= 8.7 && t < 9.15) {
      c.img = 'crow_shut'; c.sq = -0.1; c.dx += sh(t);
      f.img = 'fish_push'; f.sq = -0.2; f.dx += 1 - sh(t);
    }
    if (t >= 9.15 && t < 9.55) {
      c.img = 'crow_soft'; c.sq = damp(t, 9.15, 0.14);
      f.img = 'fish_happy'; f.sq = damp(t, 9.15, 0.18);
    }
    if (t >= 9.85) { c.img = 'crow_soft'; f.img = 'fish_happy'; }
    return { c, f };
  }

  function createLemonFishShow() {
    const DUR = 10.2;
    return {
      id: 'lemon_fish',
      itemId: 'lemoncake',
      dur: DUR,
      snapshot(t) {
        const { c, f } = evalLemonFish(t);
        const props = lemonProps(t, Nest.img.lemoncake_1_o, 4.62);
        const fishEating = (t >= 2.0 && t < 2.22) || (t >= 7.95 && t < 8.17);
        return { c, f, props, hasProp: props.length > 0, inEnding: t >= 9.5, fishEating, where: 'food' };
      },
      render(ctx, t, drawActor) {
        const { c, f } = evalLemonFish(t);
        drawLemonCake(ctx, t, Nest.img.lemoncake_1_o, 'lemoncake_1_o', 4.62);
        for (const d of [2.22, 4.62, 8.17]) crumbs(ctx, t, d, 22, 23, 'wc', LEMON_PAL);

        drawActor(Nest.crow, c);
        drawActor(Nest.fish, f);

        if (t >= 3.15 && t < 4.05) drawSour(ctx, t, 35, 20, 3.15);
        if (t >= 8.75 && t < 9.15) { drawSour(ctx, t, 36, 20, 8.75); drawSour(ctx, t, 10, 17, 8.75); }
        if (t >= 6.35 && t < 6.85) {
          const k = (t - 6.35) / 0.5;
          for (const [vx, vy] of [[-7, -5], [-3, -8], [3, -8], [7, -5]]) {
            rows(ctx, ['b'], LEMON_PAL, 12 + vx * (0.9 + 0.6 * k), 16 + vy * (0.9 + 0.5 * k) + 4 * k * k);
          }
        }
      },
    };
  }

  function evalLemonCrow(t) {
    const c = {
      img: 'crow',
      dx: -3 * ez(t, 0.35, 0.6) + 3 * ez(t, 9.55, 9.85),
      dy: hop(t, 0.35, 0.25, 2) + hop(t, 9.55, 0.3, 2),
      sq: damp(t, 0.6, 0.12) + damp(t, 9.85, 0.14),
      flip: false,
    };
    const f = {
      img: 'fish',
      dx: 4 * ez(t, 0.35, 0.6) - 4 * ez(t, 9.55, 9.85),
      dy: hop(t, 0.35, 0.25, 3) + hop(t, 9.55, 0.3, 3),
      sq: damp(t, 0.6, 0.14) + damp(t, 9.85, 0.18),
      flip: false,
    };

    if (t >= 1.6 && t < 2.0) { f.img = 'fish_delight'; f.dy = hop(t, 1.62, 0.28, 4); f.sq += damp(t, 1.9, 0.2); }
    if (t >= 2.0 && t < 2.25) f.img = 'fish_delight';
    if (t >= 2.0 && t < 2.45) dip(c, 0.8 * pk(t, 2.0));
    if (t >= 2.45 && t < 2.95) { c.img = 'crow'; c.sq = damp(t, 2.45, 0.1); }
    if (t >= 2.95 && t < 3.4) { c.img = 'crow_shut'; c.sq = Math.trunc((t - 2.95) / 0.12) % 2 === 0 ? 0.07 : 0; }
    if (t >= 3.4 && t < 4.75) {
      c.img = (t > 3.75 && t < 3.87) ? 'crow_shut' : 'crow';
      if (t > 4.1) { c.dx += sh(t); c.sq = -0.05 * (t - 4.1) / 0.65; }
    }
    if (t >= 4.75 && t < 5.45) {
      c.img = 'crow_puff';
      c.dy = hop(t, 4.75, 0.3, 4);
      c.sq = t < 4.9 ? -0.22 : damp(t, 5.05, 0.2);
      if (t > 5.05) c.dx += sh(t);
    }
    if (t >= 5.45 && t < 7.15) { c.img = 'crow_snub'; c.sq = damp(t, 5.45, 0.12); }
    if (t >= 7.15 && t < 7.95) { c.img = t < 7.45 ? 'crow' : 'crow_happy'; c.sq = damp(t, 7.15, 0.1); }
    if (t >= 2.25 && t < 2.9) { f.img = 'fish_stunned'; f.sq = damp(t, 2.25, 0.12); }
    if (t >= 2.9 && t < 4.75) f.img = (t > 3.5 && t < 3.62) ? 'fish_shut' : 'fish';
    if (t >= 4.75 && t < 5.05) { f.img = 'fish_stunned'; f.dy = hop(t, 4.75, 0.25, 2); }
    if (t >= 5.05 && t < 5.95) { f.img = 'fish_grin'; f.dy = hop(t, 5.1, 0.26, 2) + hop(t, 5.4, 0.26, 2); }
    if (t >= 5.95 && t < 6.4) { const k = pk(t, 5.95); f.img = 'fish_shut'; f.dy = -k; f.dx -= 5 * k; }
    if (t >= 6.4 && t < 6.8) { f.img = 'fish_happy'; f.sq = Math.trunc((t - 6.4) / 0.12) % 2 === 0 ? 0.1 : 0; }
    if (t >= 6.8 && t < 7.45) { f.img = 'fish_push'; f.sq = -0.22; f.dx += sh(t); }
    if (t >= 7.45 && t < 7.95) { f.img = 'fish_happy'; f.sq = damp(t, 7.45, 0.24); }

    if (t >= 7.95 && t < 8.4) {
      const k = pk(t, 7.95);
      dip(c, k);
      f.img = 'fish_shut';
      f.dy = -k;
      f.dx -= 4 * k;
    }
    if (t >= 8.4 && t < 8.7) {
      const q = chew(t, 8.4);
      c.img = 'crow_shut'; c.sq = q;
      f.img = 'fish_happy'; f.sq = q;
    }
    if (t >= 8.7 && t < 9.15) {
      c.img = 'crow_shut'; c.sq = -0.1; c.dx += sh(t);
      f.img = 'fish_push'; f.sq = -0.2; f.dx += 1 - sh(t);
    }
    if (t >= 9.15 && t < 9.55) {
      c.img = 'crow_soft'; c.sq = damp(t, 9.15, 0.14);
      f.img = 'fish_happy'; f.sq = damp(t, 9.15, 0.18);
    }
    if (t >= 9.85) { c.img = 'crow_soft'; f.img = 'fish_happy'; }

    let heldTop = null;
    if (t >= 2.22 && t < 2.95) {
      const k = t < 2.45 ? pk(t, 2.0) : 0;
      heldTop = {
        x: pyRound(c.dx) + 21,
        y: 16 + Math.trunc(2.4 * k + 0.5) + pyRound(0.8 * k) + (t < 2.7 ? 0 : (-2 * (t - 2.7)) / 0.25),
      };
    }
    return { c, f, heldTop };
  }

  function createLemonCrowShow() {
    const DUR = 10.2;
    return {
      id: 'lemon_crow',
      itemId: 'lemoncake',
      dur: DUR,
      snapshot(t) {
        const HF = flipX(Nest.img.lemoncake_1_o, 'lemoncake_1_o');
        const TOP = Nest.img.lemon_top_o;
        const { c, f, heldTop } = evalLemonCrow(t);
        const props = lemonProps(t, HF, 6.17);
        if (heldTop && TOP) props.push(makeProp(TOP, pyRound(heldTop.x), pyRound(heldTop.y), pyRound(heldTop.x) + 1, pyRound(heldTop.y) + 1));
        const fishEating = (t >= 5.95 && t < 6.17) || (t >= 7.95 && t < 8.17);
        return { c, f, props, hasProp: props.length > 0, inEnding: t >= 9.5, fishEating, where: 'food' };
      },
      render(ctx, t, drawActor) {
        const HF = flipX(Nest.img.lemoncake_1_o, 'lemoncake_1_o');
        const TOP = Nest.img.lemon_top_o;
        const { c, f, heldTop } = evalLemonCrow(t);

        drawLemonCake(ctx, t, HF, 'lemoncake_1_o_flip', 6.17);
        for (const d of [6.17, 8.17]) crumbs(ctx, t, d, 22, 23, 'wc', LEMON_PAL);
        if (heldTop) put(ctx, TOP, heldTop.x, heldTop.y);

        drawActor(Nest.crow, c);
        drawActor(Nest.fish, f);

        if (t >= 6.85 && t < 7.45) drawSour(ctx, t, 36, 20, 6.85);
        if (t >= 4.8 && t < 5.45) drawSour(ctx, t, 12, 14, 4.8);
        if (t >= 8.75 && t < 9.15) { drawSour(ctx, t, 36, 20, 8.75); drawSour(ctx, t, 10, 17, 8.75); }
        if (t >= 4.75 && t < 5.25) {
          const k = (t - 4.75) / 0.5;
          for (const [vx, vy] of [[-7, -5], [-3, -8], [3, -8], [7, -5]]) {
            rows(ctx, ['b'], LEMON_PAL, 12 + vx * (0.9 + 0.6 * k), 16 + vy * (0.9 + 0.5 * k) + 4 * k * k);
          }
        }
      },
    };
  }

  S.registerShow('fishfood', createFishFoodShow);
  S.registerShow('berry', createBerryShow);
  S.registerShow('nut', createPeanutShow);
  S.registerShow('pudding', createPuddingShow);
  S.registerShow('lemon_fish', createLemonFishShow);
  S.registerShow('lemon_crow', createLemonCrowShow);
  S.registerShow('lemoncake', () => (Math.random() < 0.5 ? createLemonFishShow() : createLemonCrowShow()));
})();
