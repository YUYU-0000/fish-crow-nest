(() => {
  const { clamp, drawRows } = Nest;

  const TABS = [
    { id: 'hat', tip: '帽子。' },
    { id: 'sound', tip: '乐器。' },
    { id: 'food', tip: '食物。' },
    { id: 'find', tip: '杂物。' },
  ];

  const ITEMS = [
    { id: 'gramo', cat: 'sound', name: '留声机', desc: '旧是旧了点，唱歌很卖力。', placeable: true, iconType: 'img', iconKey: 'curio_gramo' },
    { id: 'fishfood', cat: 'food', name: '鱼食', desc: '小鱼的。', iconType: 'prop', iconKey: 'fishfood' },
    { id: 'berry', cat: 'food', name: '浆果', desc: '乌鸦的。', iconType: 'prop', iconKey: 'berry' },
    { id: 'nut', cat: 'food', name: '花生', desc: '乌鸦的，剥起来很响。', iconType: 'prop', iconKey: 'nut' },
    { id: 'sequin', cat: 'find', name: '亮片', desc: '乌鸦觉得它最亮。', iconType: 'trinket', iconKey: 'sequin' },
    { id: 'pebble', cat: 'find', name: '小石子', desc: '挑了很久的一颗。', iconType: 'trinket', iconKey: 'pebble' },
    { id: 'flower', cat: 'find', name: '小花', desc: '送给小鱼的。', iconType: 'trinket', iconKey: 'flower' },
  ];

  const ITEM_BY_ID = Object.fromEntries(ITEMS.map((it) => [it.id, it]));
  const tabItems = (tabId) => ITEMS.filter((it) => it.cat === tabId);

  const NUT_ART = { rows: ['.xy', 'xyy'], pal: { x: '#CDA574', y: '#A9824F' } };
  const FLAKES = [
    { t0: 0.12, eat: 0.88, x: 25, col: '#E8A04A' },
    { t0: 0.52, eat: 1.32, x: 26, col: '#F2C46A' },
    { t0: 0.92, eat: 1.76, x: 24, col: '#E8A04A' },
  ];
  const BERRY_CRUMB = ['#B5524A', '#F2B8B0'];
  const NUT_CRUMB = ['#CDA574', '#A9824F'];

  function makeImpulse(kickSpring) {
    const fired = new Set();
    return (key, t, at, who, sq) => {
      if (t >= at && !fired.has(key)) {
        fired.add(key);
        kickSpring(who, sq, 0);
      }
    };
  }

  function drawCrumbs(ctx, t, t0, x0, y0, cols, seeds) {
    const q = t - t0;
    if (q < 0 || q >= 0.42) return;
    const a = q < 0.28 ? 1 : Math.max(0, 1 - (q - 0.28) / 0.14);
    ctx.globalAlpha = a;
    for (let i = 0; i < seeds.length; i++) {
      const [vx, vy] = seeds[i];
      const cx = Math.round(x0 + vx * q);
      const cy = Math.min(27, Math.round(y0 + vy * q + 45 * q * q));
      ctx.fillStyle = cols[i % cols.length];
      ctx.fillRect(cx, cy, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  function createFishFoodShow(kickSpring) {
    const hit = makeImpulse(kickSpring);
    const dur = 3.0;
    return {
      id: 'fishfood',
      dur,
      evalActor(who, t) {
        if (who === Nest.crow) {
          let imgName = 'crow';
          if (t >= 0.72) imgName = 'crow_soft';
          else if (t >= 0.34 && t < 0.46) imgName = 'crow_shut';
          return { imgName, dx: 0, dy: 0, flip: false };
        }
        let imgName = 'fish_delight';
        let dy = 0;
        let heart = null;
        if (t < 0.72) {
          dy = t >= 0.22 ? -1 : 0;
        } else if (t < 1.04) {
          imgName = 'fish_happy';
          dy = -Math.round(Math.sin(((t - 0.72) / 0.32) * Math.PI) * 3);
        } else if (t < 1.16) {
          hit('f1', t, 1.04, who, 0.16);
          imgName = 'fish_delight';
        } else if (t < 1.48) {
          imgName = 'fish_happy';
          dy = -Math.round(Math.sin(((t - 1.16) / 0.32) * Math.PI) * 3);
        } else if (t < 1.60) {
          hit('f2', t, 1.48, who, 0.16);
          imgName = 'fish_delight';
        } else if (t < 1.92) {
          imgName = 'fish_happy';
          dy = -Math.round(Math.sin(((t - 1.60) / 0.32) * Math.PI) * 3);
        } else {
          hit('f3', t, 1.92, who, 0.18);
          imgName = 'fish_happy';
          if (t >= 2.08 && t < 2.38) {
            dy = -Math.round(Math.sin(((t - 2.08) / 0.30) * Math.PI) * 2);
          }
          if (t >= 2.00 && t < 2.92) {
            const k = (t - 2.00) / 0.92;
            heart = { x: 30, y: 11 - Math.round(k * 4), a: Math.max(0, 1 - Math.max(0, k - 0.5) / 0.5) };
          }
        }
        return { imgName, dx: 0, dy, flip: false, heart };
      },
      drawFront(ctx, t) {
        for (let i = 0; i < FLAKES.length; i++) {
          const f = FLAKES[i];
          if (t < f.t0 || t >= f.eat) continue;
          const k = (t - f.t0) / (f.eat - f.t0);
          const x = Math.round(f.x + Math.sin(k * Math.PI * 2 + i) * 0.7);
          const y = Math.round(6 + k * 14);
          ctx.fillStyle = f.col;
          ctx.fillRect(x, y, 1, 1);
        }
      },
    };
  }

  function createCrowFoodShow(id, kickSpring) {
    const hit = makeImpulse(kickSpring);
    const isBerry = id === 'berry';
    const crumbs = isBerry ? BERRY_CRUMB : NUT_CRUMB;
    const dur = 3.0;
    return {
      id,
      dur,
      evalActor(who, t) {
        if (who === Nest.crow) {
          let imgName = 'crow';
          let dy = 0;
          let heart = null;
          if (t >= 0.78 && t < 0.94) hit('c0', t, 0.78, who, 0.10);
          if (t >= 0.94 && t < 1.24) {
            hit('c1', t, 0.94, who, 0.12);
            imgName = 'crow_lean';
            dy = 1;
          } else if (t >= 1.48 && t < 1.78) {
            hit('c2', t, 1.48, who, 0.12);
            imgName = 'crow_lean';
            dy = 1;
          } else if (t >= 1.78 && t < 2.00) {
            hit('c3', t, 1.78, who, -0.10);
          } else if (t >= 2.00 && t < 2.86) {
            hit('c4', t, 2.00, who, 0.14);
            imgName = 'crow_happy';
            if (t >= 2.04 && t < 2.88) {
              const k = (t - 2.04) / 0.84;
              heart = { x: 14, y: 7 - Math.round(k * 4), a: Math.max(0, 1 - Math.max(0, k - 0.5) / 0.5) };
            }
          }
          return { imgName, dx: 0, dy, flip: false, heart };
        }
        let imgName = 'fish';
        if (t >= 0.52 && t < 0.94) imgName = 'fish_delight';
        else if (t >= 2.00) imgName = 'fish_happy';
        return { imgName, dx: 0, dy: 0, flip: false };
      },
      drawFront(ctx, t) {
        if (t < 1.65) {
          let x = 21;
          let y = 27;
          if (t < 0.50) {
            const k = t / 0.50;
            y = 6 + 21 * k * k;
          } else if (t < 0.78) {
            const k = (t - 0.50) / 0.28;
            x = 21 + k;
            y = 27 - Math.sin(k * Math.PI) * 5;
          } else {
            x = 22;
            y = t >= 1.08 && t < 1.20 ? 26 : 27;
          }
          if (isBerry) {
            const im = Nest.img.berry_one;
            if (im) ctx.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height));
          } else {
            drawRows(ctx, NUT_ART.rows, NUT_ART.pal, Math.round(x - 1), Math.round(y - 2));
          }
        }
        drawCrumbs(ctx, t, 1.08, 22, 25, crumbs, [[-7, -14], [6, -12]]);
        drawCrumbs(ctx, t, 1.65, 22, 25, crumbs, [[-9, -16], [7, -15], [2, -18]]);
      },
    };
  }

  function createTrinketShow(id, kickSpring) {
    const hit = makeImpulse(kickSpring);
    const dur = 3.5;
    return {
      id,
      dur,
      evalActor(who, t) {
        if (who === Nest.crow) {
          let imgName = 'crow';
          let dy = 0;
          if (t >= 0.45 && t < 0.90) {
            hit('t1', t, 0.45, who, 0.12);
            imgName = 'crow_peck';
            dy = 1;
          } else if (t >= 0.90 && t < 1.45) {
            hit('t2', t, 0.90, who, -0.10);
          } else if (t >= 1.45) {
            imgName = 'crow_soft';
          }
          return { imgName, dx: 0, dy, flip: false };
        }
        let imgName = 'fish';
        let dx = 0;
        let dy = 0;
        let heart = null;
        if (t >= 0.82 && t < 1.38) {
          hit('tf1', t, 0.82, who, 0.14);
          imgName = 'fish_delight';
        } else if (t >= 1.38 && t < 1.66) {
          imgName = 'fish_delight';
          dx = -1;
          dy = t < 1.54 ? -1 : 0;
        } else if (t >= 1.66 && t < 2.86) {
          hit('tf2', t, 1.66, who, 0.14);
          imgName = 'fish_happy';
          dx = -1;
          if (t >= 1.74 && t < 2.74) {
            const k = (t - 1.74) / 1.0;
            heart = { x: 29, y: 11 - Math.round(k * 4), a: Math.max(0, 1 - Math.max(0, k - 0.5) / 0.5) };
          }
        } else if (t >= 2.86 && t < 3.22) {
          imgName = 'fish_happy';
        }
        return { imgName, dx, dy, flip: false, heart };
      },
      drawFront(ctx, t) {
        const art = Nest.trinkets?.ART?.[id];
        if (!art || t >= 3.00) return;
        const w = art.rows[0].length;
        const h = art.rows.length;
        let x = 23;
        let y = 27;
        let alpha = 1;
        if (t < 0.45) {
          x = 22;
          y = 19;
        } else if (t < 0.72) {
          const k = (t - 0.45) / 0.27;
          x = 22 + k;
          y = 19 + 4 * k;
        } else if (t < 0.85) {
          const k = (t - 0.72) / 0.13;
          x = 23;
          y = 23 + 4 * k * k;
        } else if (t >= 2.66) {
          alpha = Math.max(0, 1 - (t - 2.66) / 0.34);
        }
        const pal = id === 'sequin' && Math.floor(t * 4) % 3 === 0 ? { ...art.pal, a: '#FFE8AA' } : art.pal;
        ctx.globalAlpha = alpha;
        drawRows(ctx, art.rows, pal, Math.round(x - w / 2), Math.round(y - h));
        if (t >= 2.66 && t < 2.96) {
          const q = (t - 2.66) / 0.30;
          ctx.globalAlpha = Math.max(0, 1 - q);
          ctx.fillStyle = '#FFF6C8';
          const sx = Math.round(x), sy = Math.round(y - Math.ceil(h / 2) - q * 3);
          ctx.fillRect(sx - 2, sy, 1, 1);
          ctx.fillRect(sx + 2, sy - 1, 1, 1);
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  function createGramoShow(kickSpring) {
    const hit = makeImpulse(kickSpring);
    const dur = 4.9;
    return {
      id: 'gramo',
      dur,
      evalActor(who, t) {
        const isCrow = who === Nest.crow;
        const shift = isCrow ? -5 : 5;
        let imgName = isCrow ? 'crow' : 'fish';
        let dx = 0;
        let dy = 0;
        if (t < 0.45) {
          const k = t / 0.45;
          dx = Math.round(shift * k);
          dy = -Math.round(Math.sin(k * Math.PI) * 2);
        } else if (t < 4.45) {
          hit(isCrow ? 'gc1' : 'gf1', t, 0.45, who, 0.14);
          imgName = isCrow ? 'crow_happy' : 'fish_happy';
          dx = shift;
          dy = Math.floor((t - 0.45) / 0.5) % 2 === 1 ? 1 : 0;
        } else {
          const k = clamp((t - 4.45) / 0.45, 0, 1);
          dx = Math.round(shift * (1 - k));
          dy = -Math.round(Math.sin(k * Math.PI) * 2);
          if (k >= 0.92) hit(isCrow ? 'gc2' : 'gf2', t, 4.86, who, 0.12);
        }
        return { imgName, dx, dy, flip: false };
      },
      drawBack(ctx, t) {
        if (t >= 4.72) return;
        const active = t >= 0.45 && t < 4.45;
        const beat = active && Math.floor((t - 0.45) / 0.5) % 2 === 1;
        const im = Nest.gramo ? Nest.gramo.frame(active ? Math.floor((t - 0.45) * 6) : 0, beat) : Nest.img.gramophone;
        if (!im) return;
        let y = 1;
        let alpha = 1;
        if (t < 0.25) {
          const k = t / 0.25;
          y = 1 - Math.round(4 * (1 - k * k));
          alpha = clamp(k / 0.6, 0, 1);
        } else if (t >= 4.45) {
          alpha = clamp(1 - (t - 4.45) / 0.27, 0, 1);
        }
        ctx.globalAlpha = alpha;
        ctx.drawImage(im, 12, y);
        ctx.globalAlpha = 1;
      },
      drawFront(ctx, t) {
        const noteIm = Nest.img.fx_note;
        if (!noteIm) return;
        for (let k = 0; k < 5; k++) {
          const q = t - 0.55 - k * 0.78;
          if (q <= 0 || q >= 1.15) continue;
          const x = Math.round(14 - q * 5 - (k % 2) * 2);
          const y = Math.round(4 - q * 4 + (Math.floor(q * 5) % 2));
          ctx.globalAlpha = q < 0.85 ? 1 : 0.5;
          ctx.drawImage(noteIm, x, y);
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  function createShow(id, kickSpring) {
    if (id === 'fishfood') return createFishFoodShow(kickSpring);
    if (id === 'berry' || id === 'nut') return createCrowFoodShow(id, kickSpring);
    if (id === 'sequin' || id === 'pebble' || id === 'flower') return createTrinketShow(id, kickSpring);
    if (id === 'gramo') return createGramoShow(kickSpring);
    return null;
  }

  Nest.wardrobeShows = {
    TABS,
    ITEMS,
    ITEM_BY_ID,
    tabItems,
    createShow,
  };
})();
