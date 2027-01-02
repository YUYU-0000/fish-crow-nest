// 书架上的四张便签，按屋子存档，点一下下陷回弹并冒金星。
(() => {
  const P = () => Nest.place;
  const PAPERS = ['note_paper_0', 'note_paper_1', 'note_paper_2', 'note_paper_3'];
  const ICONS = [
    'note_berry', 'note_crow', 'note_feather', 'note_fish', 'note_flower', 'note_heart', 'note_leaf',
    'note_line', 'note_moon', 'note_peanut', 'note_sequin', 'note_snow', 'note_star', 'note_sun',
  ];

  let list = [];
  let curTheme = null;

  const storeKey = (theme) => `nest.notes.${theme}`;

  function rollNotes(count) {
    const pool = ICONS.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    const out = [];
    for (let i = 0; i < count; i++) {
      out.push({
        paper: Math.floor(Math.random() * PAPERS.length),
        icon: pool[i % pool.length],
        pressT: 0,
      });
    }
    return out;
  }

  function validSaved(raw, count) {
    if (!Array.isArray(raw) || raw.length !== count) return false;
    const used = new Set();
    for (const r of raw) {
      if (!r || typeof r !== 'object') return false;
      if (!Number.isInteger(r.paper) || r.paper < 0 || r.paper >= PAPERS.length) return false;
      if (!ICONS.includes(r.icon) || used.has(r.icon)) return false;
      used.add(r.icon);
    }
    return true;
  }

  function save(theme = curTheme) {
    if (!theme || !list.length) return;
    Nest.store.set(storeKey(theme), list.map((n) => ({ paper: n.paper, icon: n.icon })));
  }

  function loadRoom(theme = Nest.room?.theme || 'home') {
    curTheme = theme;
    const slots = P().notes;
    if (!Array.isArray(slots) || !slots.length) {
      list = [];
      return;
    }
    const saved = Nest.store.get(storeKey(theme), null);
    if (validSaved(saved, slots.length)) {
      list = saved.map((r) => ({ paper: r.paper, icon: r.icon, pressT: 0 }));
    } else {
      list = rollNotes(slots.length);
      save(theme);
    }
  }

  function hitIndex(x, y) {
    const slots = P().notes;
    if (!slots || !list.length) return -1;
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < slots.length; i++) {
      const [nx, ny] = slots[i];
      if (x < nx - 1 || x > nx + 5 || y < ny - 1 || y > ny + 5) continue;
      const d = Math.hypot(x - (nx + 2.5), y - (ny + 2.5));
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function click(x, y) {
    const idx = hitIndex(x, y);
    if (idx < 0) return false;
    const [nx, ny] = P().notes[idx];
    list[idx].pressT = 0.22;
    Nest.fx.add({ x: nx + 1, y: ny - 3, vy: -5, life: 0.5, img: 'fx_star_gold' });
    return true;
  }

  function update(dt) {
    for (const n of list) {
      if (n.pressT > 0) n.pressT = Math.max(0, n.pressT - dt);
    }
  }

  function draw(ctx) {
    const slots = P().notes;
    if (!slots || !list.length) return;
    for (let i = 0; i < slots.length && i < list.length; i++) {
      const n = list[i];
      const [nx, ny] = slots[i];
      const dy = n.pressT > 0.11 ? 1 : 0;
      const paperKey = PAPERS[n.paper];
      const paperIm = Nest.img[paperKey];
      const iconIm = Nest.img[n.icon];
      if (paperIm) Nest.light.drawImage(ctx, paperKey, paperIm, nx, ny + dy, 1, 0.65);
      if (iconIm) Nest.light.drawImage(ctx, n.icon, iconIm, nx, ny + dy, 1, 0.65);
    }
  }

  loadRoom(Nest.room?.theme || 'home');

  Nest.notes = {
    loadRoom,
    click,
    hit: (x, y) => hitIndex(x, y) >= 0,
    update,
    draw,
    list: () => list,
  };
})();
