(() => {
  const S = Nest.wardrobeShows;
  const { COL, pyRound, hop, damp, ez, chew, pk, dip, base, put, rows, heart, crumbs, emoT, flakeCanvas, rotPIL } = S;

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

  function drawStageItem(ctx, it) {
    const [name, x, y, w, h, flip] = it;
    if (name.startsWith('px:')) {
      ctx.fillStyle = `#${name.slice(3)}`;
      ctx.fillRect(x, y, w, h);
      return;
    }
    const isEmo = name === 'heart' || name.startsWith('fx_');
    let ry = y;
    if (isEmo) {
      const who = x < 23 ? Nest.crow : Nest.fish;
      if (Nest.hats.get(who)) ry = Math.max(0, y - 5);
    }
    if (name === 'heart') {
      rows(ctx, ['r.r', 'rrr', '.r.'], COL, x, ry);
      return;
    }
    const im = Nest.img[name];
    if (!im) return;
    const sp = w === im.width && h === im.height ? im : S.stageSquash(im, w, h, name, false);
    if (flip) {
      ctx.save();
      ctx.translate(x + sp.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(sp, 0, ry);
      ctx.restore();
    } else {
      ctx.drawImage(sp, x, ry);
    }
  }

  function createStageClipShow(id, itemId, dataKey) {
    const data = Nest.WARDROBE_STAGE_DATA?.[dataKey];
    if (!data || !data.frames?.length) return null;
    const fps = data.fps || 20;
    const frames = data.frames;
    const ending = data.ending ?? frames.length;
    const frameAt = (t) => frames[Math.max(0, Math.min(frames.length - 1, Math.floor(t * fps)))];
    return {
      id,
      itemId,
      dur: frames.length / fps,
      snapshot(t) {
        const idx = Math.max(0, Math.min(frames.length - 1, Math.floor(t * fps)));
        const fr = frames[idx];
        const props = [];
        for (const list of [fr.back, fr.front]) {
          for (const it of list || []) {
            const [name, x, y, w, h] = it;
            if (name.startsWith('px:') || name === 'heart' || name.startsWith('fx_')) continue;
            const im = Nest.img[name];
            if (im) props.push(makeProp(im, x, y, x + Math.floor(w / 2), y + Math.floor(h / 2)));
          }
        }
        const c = { img: 'crow', dx: 0, dy: 0, sq: 0, flip: false, ...(fr.crow || {}) };
        const f = { img: 'fish', dx: 0, dy: 0, sq: 0, flip: false, ...(fr.fish || {}) };
        return { c, f, props, hasProp: props.length > 0, inEnding: idx >= ending, fishEating: !!fr.eat, where: 'food' };
      },
      render(ctx, t, drawActor) {
        const fr = frameAt(t);
        for (const it of fr.back || []) drawStageItem(ctx, it);
        drawActor(Nest.crow, fr.crow || { img: 'crow', dx: 0, dy: 0, sq: 0 });
        drawActor(Nest.fish, fr.fish || { img: 'fish', dx: 0, dy: 0, sq: 0 });
        for (const it of fr.front || []) drawStageItem(ctx, it);
      },
    };
  }

  const createPuddingShow = () => createStageClipShow('pudding', 'pudding', 'pudding');
  const createLemonFishShow = () => createStageClipShow('lemon_fish', 'lemoncake', 'lemon_fish');
  const createLemonCrowShow = () => createStageClipShow('lemon_crow', 'lemoncake', 'lemon_crow');

  S.registerShow('fishfood', createFishFoodShow);
  S.registerShow('berry', createBerryShow);
  S.registerShow('nut', createPeanutShow);
  S.registerShow('pudding', createPuddingShow);
  S.registerShow('lemon_fish', createLemonFishShow);
  S.registerShow('lemon_crow', createLemonCrowShow);
  S.registerShow('lemoncake', () => (Math.random() < 0.5 ? createLemonFishShow() : createLemonCrowShow()));
})();
