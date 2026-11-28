// 小粒子：落地的灰、水花、泡泡、甩下来的水珠、睡觉冒的 z、小爱心，头上冒的 ! ? … ~，打哈欠的泪珠
(() => {
  const list = [];

  // 小图形：z 和爱心，3x3 像素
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

  // p: { x, y, vx, vy, g（重力）, life（秒）, color, glyph, sway（左右飘） }
  function add(p) {
    list.push({ vx: 0, vy: 0, g: 0, age: 0, sway: 0, ...p });
  }

  function update(dt) {
    for (const p of list) {
      p.age += dt;
      p.vy += p.g * dt;
      p.x += p.vx * dt + (p.sway ? Math.sin(p.age * 3) * p.sway : 0);
      p.y += p.vy * dt;
    }
    for (let i = list.length - 1; i >= 0; i--) if (list[i].age >= list[i].life) list.splice(i, 1);
  }

  function draw(ctx) {
    for (const p of list) {
      ctx.fillStyle = p.color;
      if (!p.glyph) {
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      for (const [dx, dy] of GLYPH[p.glyph]) ctx.fillRect(Math.round(p.x) + dx, Math.round(p.y) + dy, 1, 1);
      ctx.globalAlpha = 1;
    }
  }

  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  // 常用的几种
  Nest.fx = {
    add, update, draw,
    dust(x, y, n) {
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1;
        add({ x: x + side * (3 + Math.random() * 5), y: y - 1, vy: -(3 + Math.random() * 5), life: 0.31, color: '#C9A37A' });
      }
    },
    splash(x, y, n) {
      for (let i = 0; i < n; i++) {
        add({ x: x + (Math.random() - 0.5) * 12, y: y - 2, vy: -(10 + Math.random() * 10), life: 0.5, color: pick(['#9ad0f0', '#ffffff', '#5a9ad8']) });
      }
    },
    bubble(x, y) { add({ x, y, vy: -8, life: 0.85, color: '#E6F3F6' }); },
    drop(x, y) {
      const a = Math.random() * Math.PI;
      add({ x, y, vx: Math.cos(a) * (30 + Math.random() * 20), vy: -Math.abs(Math.sin(a)) * 40, g: 260, life: 0.6, color: '#9ad0f0' });
    },
    z(x, y) { add({ x, y, vy: -5, life: 2.2, sway: 0.15, glyph: 'z', color: '#E6E6FF' }); },
    heart(x, y) { add({ x, y, vy: -5, life: 2.2, sway: 0.15, glyph: 'heart', color: '#F07A8E' }); },
    heartBubble(x, y) { add({ x, y, vy: -4, life: 1.8, sway: 0.1, glyph: 'heartBubble', color: '#E6F3F6' }); },
    angry(x, y) { add({ x, y, vy: -2, life: 1.4, glyph: 'angry', color: '#E0524A' }); },
    exclaim(x, y) { add({ x, y, vy: -2, life: 1.2, glyph: 'exclaim', color: '#FFFFFF' }); },
    question(x, y) { add({ x, y, vy: -1.5, life: 1.6, glyph: 'question', color: '#FFFFFF' }); },
    dots(x, y) { add({ x, y, vy: -1, life: 2.2, glyph: 'dots', color: '#E6E6FF' }); },
    tilde(x, y) { add({ x, y, vy: -3, life: 1.4, sway: 0.1, glyph: 'tilde', color: '#E6E6FF' }); },
    tear(x, y) { add({ x, y, vy: 2, g: 14, life: 0.9, color: '#A8DDF0' }); },
  };
})();
