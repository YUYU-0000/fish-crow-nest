(() => {
  const S = Nest.wardrobeShows;
  const { hop, damp, put, rows, emoT, stageSquash, pyRound } = S;

  const DUR = 9.2;
  const H_ROWS = ['r.r', 'rrr', '.r.'];
  const HP = { r: '#f07a8e' };
  const GOLD = { '*': '#ffcf4a', w: '#fff3c8', d: '#c8a078' };
  const NOTES = [
    [1.75, 'L'], [2.45, 'R'], [3.15, 'L'],
    [3.85, 'P'], [5.5, 'R'], [6.1, 'L'],
  ];

  function evalGramo(t) {
    const beat = Math.trunc(t / 0.5) % 2 === 1;
    const play = t >= 1.7 && t < 7.6;
    const c = { img: 'crow', dx: 0, dy: 0, sq: 0, flip: false };
    const f = { img: 'fish', dx: 0, dy: 0, sq: 0, flip: false };

    if (t >= 0.4 && t < 0.75) f.img = 'fish_delight';
    if (t >= 0.75) {
      const k = Math.min(1, (t - 0.75) / 0.3);
      c.dx = -5 * k;
      f.dx = 5 * k;
      if (t < 1.05) {
        c.img = 'crow_puff';
        c.dy = hop(t, 0.75, 0.3, 3);
        f.img = 'fish_stunned';
        f.dy = hop(t, 0.75, 0.3, 4);
      } else if (t < 1.3) {
        c.img = 'crow_puff';
        f.img = 'fish_stunned';
      } else if (t < 1.75) {
        c.img = 'crow_tilt';
      }
      c.sq += damp(t, 1.05, 0.2, 9, 0.5);
      f.sq += damp(t, 1.05, 0.24, 9, 0.5);
    }
    if (t >= 1.75 && t < 2.5) {
      f.img = 'fish_delight';
      f.dy = hop(t, 1.8, 0.35, 3);
      f.sq += damp(t, 2.15, 0.2, 9, 0.5);
    }
    const nod = play && t >= 2.5;
    if (nod) {
      c.img = 'crow_soft';
      f.img = 'fish_happy';
      if (beat) { c.sq += 0.08; f.sq += 0.1; }
    }
    if (t >= 4.5 && t < 4.95) { c.img = 'crow'; c.sq = 0; }
    if (t >= 4.95 && t < 5.15) { c.img = 'crow_peck'; c.sq = 0; c.dy = -1; }
    if (t >= 5.15 && t < 5.45) { c.img = 'crow'; c.sq = damp(t, 5.15, 0.14, 9, 0.5); }
    if (t >= 5.45 && t < 6.5) { c.img = 'crow_snub'; c.sq = 0; }
    if (t >= 5.1 && t < 6.5) {
      f.img = t < 5.35 ? 'fish_stunned' : 'fish_grin';
      f.sq = 0;
      f.dy = hop(t, 5.45, 0.28, 2) + hop(t, 5.8, 0.28, 2);
    }
    if (t >= 7.6 && t < 8.15) {
      c.img = t < 7.75 ? 'crow_shut' : 'crow';
      c.sq = 0;
      f.img = 'fish';
      f.sq = 0;
    }
    if (t >= 8.15) {
      const k = Math.min(1, (t - 8.15) / 0.3);
      c.img = 'crow';
      c.dx = -5 + 5 * k;
      c.dy = hop(t, 8.15, 0.3, 2);
      c.sq = damp(t, 8.45, 0.14, 9, 0.5);
      f.img = t < 8.45 ? 'fish' : 'fish_happy';
      f.dx = 5 - 5 * k;
      f.dy = hop(t, 8.15, 0.3, 3);
      f.sq = damp(t, 8.45, 0.18, 9, 0.5);
    }

    let g = null;
    let gy = 1;
    if (t >= 0.4 && t < 7.9) {
      const step = play ? Math.trunc(t * 4) : 0;
      const isBeat = beat && play;
      g = Nest.gramo ? Nest.gramo.frame(step, isBeat) : Nest.img.gramophone;
      if (t < 0.75) gy = 1 - 28 * (1 - ((t - 0.4) / 0.35) ** 2);
      else gy = 1 + hop(t, 0.75, 0.16, 2);
      if (t >= 7.7) {
        const k = (t - 7.7) / 0.2;
        const h = Math.max(3, pyRound(24 * (1 - k * 0.8)));
        g = stageSquash(g, 22, h, `g_${step % 8}_${isBeat ? 1 : 0}`, false);
        gy = 25 - h;
      }
    }
    return { c, f, g, gy };
  }

  function createGramoShow(opts = {}) {
    return {
      id: 'gramo',
      itemId: 'gramo',
      dur: DUR,
      snapshot(t) {
        const { c, f, g, gy } = evalGramo(t);
        const hasProp = t >= 0.4 && t < 7.7 && !!g;
        const props = hasProp ? [{ im: g, x: 12, y: gy, cx: 23, cy: pyRound(gy) + 13, big: true }] : [];
        return { c, f, props, hasProp, inEnding: t >= 7.7, fishEating: false, where: 'gramo' };
      },
      render(ctx, t, drawActor) {
        const { c, f, g, gy } = evalGramo(t);
        if (g) put(ctx, g, 12, gy);

        if (t >= 0.75 && t < 1.1) {
          const k = (t - 0.75) / 0.35;
          for (const s of [-1, 1]) {
            rows(ctx, ['d'], GOLD, 22 + s * (9 + 5 * k), 25 - 2 * k);
            rows(ctx, ['d'], GOLD, 22 + s * (11 + 4 * k), 25);
          }
        }
        if (t >= 7.9 && t < 8.2) {
          const k = (t - 7.9) / 0.3;
          for (let a = 0; a < 6; a++) {
            const q = a * Math.PI / 3 + 0.3;
            rows(ctx, [a % 2 ? '*' : 'w'], GOLD, 22 + Math.cos(q) * (3 + 7 * k), 18 + Math.sin(q) * (2 + 5 * k));
          }
        }

        drawActor(Nest.crow, c);
        drawActor(Nest.fish, f);

        const noteIm = Nest.img.fx_note;
        if (noteIm) {
          for (const [s, kind] of NOTES) {
            const a = t - s;
            if (kind === 'P') {
              if (a >= 0 && a < 1.1) {
                const k = a / 1.1;
                put(ctx, noteIm, 16.5 - 1 * k + 3 * Math.sin(k * Math.PI) * -0.6, 3 + 9 * k + Math.sin(a * 7) * 0.6);
              }
            } else if (a >= 0 && a < 1.5) {
              const k = a / 1.5;
              if (k > 0.8 && Math.trunc(t * 20) % 2) continue;
              const x = kind === 'L' ? 14 - 9 * k : 17 + 15 * k;
              put(ctx, noteIm, x + Math.sin(a * 5), 4 - 3 * k + 1.6 * Math.sin(a * 5 + 1));
            }
          }
        }

        if (t >= 4.95 && t < 5.3) {
          const k = (t - 4.95) / 0.35;
          for (const [dx, dy] of [[-1, -0.6], [1, -0.9], [0.2, -1.2], [1.2, 0.3]]) {
            rows(ctx, [k < 0.5 ? '*' : 'w'], GOLD, 18 + dx * (1 + 4 * k), 14 + dy * (1 + 4 * k));
          }
        }
        if (t >= 6.4 && t < 7.75) {
          const a = (t - 6.4) / 1.35;
          if (a < 0.85 || Math.trunc(t * 20) % 2) {
            rows(ctx, H_ROWS, HP, 20 + 14 * a, 5 - 2 * Math.sin(a * 3) + 0.8 * Math.sin(a * 9) + 4 * a);
          }
        }
        if (!opts.noIntroEmo) emoT(ctx, t, 0.78, 0.6, 'exclaim', 'fish', f);
      },
    };
  }

  S.registerShow('gramo', createGramoShow);
})();
