// 书架上的四张便签，按屋子存档，点一下下陷冒金星并在底部条出字。
(() => {
  const P = () => Nest.place;
  const PAPERS = ['note_paper_0', 'note_paper_1', 'note_paper_2', 'note_paper_3'];
  const ICONS = [
    'note_berry', 'note_crow', 'note_feather', 'note_fish', 'note_flower', 'note_heart', 'note_leaf',
    'note_line', 'note_moon', 'note_peanut', 'note_sequin', 'note_snow', 'note_star', 'note_sun',
  ];
  const CROW_ICONS = new Set(['note_crow', 'note_feather', 'note_peanut']);
  const FISH_ICONS = new Set(['note_fish', 'note_heart', 'note_flower']);
  const SEEN_KEY = 'nest.notes.seen';
  const TIP_DUR = 4;

  const LINES = [
    { who: 'crow', text: '今天没捡到什么。' },
    { who: 'crow', text: '亮片放窝里了。不是给谁的。' },
    { who: 'crow', text: '花生少了一颗。算了。' },
    { who: 'crow', text: '窝有点挤。不用修。' },
    { who: 'crow', text: '没在等。刚好醒着。' },
    { who: 'crow', text: '你去哪儿了。' },
    { who: 'crow', text: '她笑了三次。我没数。' },
    { who: 'crow', text: '石头是路上捡的。路有点远。' },
    { who: 'crow', text: '灯给你留着。' },
    { who: 'crow', text: '叫我干什么。' },
    { who: 'crow', after: '叫我干什么。', text: '再叫一次。' },
    { who: 'crow', text: '帽子歪了。她的。我的也歪了。' },
    { who: 'crow', text: '她说梦话了，叫的是我。' },
    { who: 'crow', when: 'winter', text: '下雪了。窝里够暖。' },
    { who: 'crow', text: '这张是贴给你看的。别告诉她。' },
    { who: 'crow', text: '我的。' },
    { who: 'fish', text: '他捡了一颗星星给我(＾∇＾)' },
    { who: 'fish', text: '花生是我吃的，别告诉他。' },
    { who: 'fish', text: '他说没有在等我。他有。' },
    { who: 'fish', text: '窝里好暖和，不想起来。' },
    { who: 'fish', text: '我没有笑三次！是四次。' },
    { who: 'fish', text: '叫他一声，他就过来了。再叫一声，他又过来了。' },
    { who: 'fish', text: '今天也什么都没干，好累呀。' },
    { who: 'fish', text: '帽子是我弄歪的。' },
    { who: 'fish', text: '我没说梦话吧qwq' },
    { who: 'fish', text: '他又把石头放在我旁边，假装没看见。' },
    { who: 'fish', text: '呜呜，饿了。' },
    { who: 'fish', text: '又不饿了。' },
    { who: 'fish', text: '好喜欢这里。' },
    { who: 'fish', text: '他脸红了，我看见了！' },
    { who: 'crow', visitor: 'puffer', text: '河豚又来了。叶子又放我头上。' },
    { who: 'crow', visitor: 'heron', text: '饭团不能吃。说过了。' },
    { who: 'crow', visitor: 'heron', text: '石头被吞了。还了。湿的。' },
    { who: 'crow', visitor: 'crab', text: '捡到一个贝壳。有人住。' },
    { who: 'crow', visitor: 'crab', text: '大的还了。小的是我的。' },
    { who: 'crow', visitor: 'parrot', text: '浆果剩三颗。喂了。' },
    { who: 'crow', visitor: 'parrot', text: '它学我。学得不像。' },
    { who: 'crow', visitor: 'parrot', text: '墙上多了一张。不是我写的。' },
    { who: 'crow', visitor: 'ghost', text: '手帕叠好了。叠了三次。' },
    { who: 'crow', visitor: 'ghost', text: '窝借出去一晚。' },
    { who: 'fish', visitor: 'heron', text: '我咬了一口饭团，饭团睁眼了！' },
    { who: 'fish', visitor: 'heron', text: '夜鹭的背好软(＾∇＾)' },
    { who: 'fish', visitor: 'puffer', text: '河豚好圆，我也想那么圆。' },
    { who: 'fish', visitor: 'crab', text: '寄居蟹今天穿的是草莓。' },
    { who: 'fish', visitor: 'crab', text: '他偷偷歪头看那个贝壳，看了好久好久。' },
    { who: 'fish', visitor: 'parrot', text: '我吞了一个音符，打嗝打出来一个小的。' },
    { who: 'fish', visitor: 'parrot', text: '鹦鹉学他冒三个点，学得一模一样！' },
    { who: 'fish', visitor: 'ghost', text: '蝴蝶结露在外面，我没告诉他，憋得好辛苦。' },
    { who: 'fish', visitor: 'ghost', text: '小幽灵有两只！男孩子那只会脸红。' },
    { who: 'fish', visitor: 'ghost', text: '他把窝让给他们了，自己坐在门口，说不冷。' },
  ];

  let list = [];
  let curTheme = null;
  let tipText = '';
  let tipT = 0;
  let lastText = '';
  const used = new Set();
  const savedSeen = Nest.store.get(SEEN_KEY, []);
  const seenVisitors = new Set(Array.isArray(savedSeen) ? savedSeen.filter((s) => typeof s === 'string') : []);

  const storeKey = (theme) => `nest.notes.${theme}`;

  function clearTip() {
    const prev = tipText;
    tipText = '';
    tipT = 0;
    if (prev) Nest.ui?.clearCustomTip?.(prev);
  }

  function markVisited(id) {
    if (!id || seenVisitors.has(id)) return;
    seenVisitors.add(id);
    Nest.store.set(SEEN_KEY, [...seenVisitors]);
  }

  function isWinterNow() {
    const m = new Date().getMonth() + 1;
    return m === 12 || m === 1 || m === 2;
  }

  function whoForIcon(icon) {
    if (CROW_ICONS.has(icon)) return 'crow';
    if (FISH_ICONS.has(icon)) return 'fish';
    return null;
  }

  function pickLine(icon) {
    const who = whoForIcon(icon);
    const winter = isWinterNow();
    const eligible = LINES.filter((l) => {
      if (who && l.who !== who) return false;
      if (l.visitor && !seenVisitors.has(l.visitor)) return false;
      if (l.when === 'winter' && !winter) return false;
      return true;
    });
    if (!eligible.length) return '';

    const follow = eligible.find((l) => l.after && l.after === lastText && !used.has(l.text));
    if (follow) {
      used.add(follow.text);
      lastText = follow.text;
      return follow.text;
    }

    const normal = eligible.filter((l) => !l.after);
    let pool = normal.filter((l) => !used.has(l.text));
    if (!pool.length) {
      for (const l of eligible) used.delete(l.text);
      pool = normal.length > 1 ? normal.filter((l) => l.text !== lastText) : normal;
    }
    if (!pool.length) return '';
    const picked = pool[Math.floor(Math.random() * pool.length)];
    used.add(picked.text);
    lastText = picked.text;
    return picked.text;
  }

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
    const usedIcons = new Set();
    for (const r of raw) {
      if (!r || typeof r !== 'object') return false;
      if (!Number.isInteger(r.paper) || r.paper < 0 || r.paper >= PAPERS.length) return false;
      if (!ICONS.includes(r.icon) || usedIcons.has(r.icon)) return false;
      usedIcons.add(r.icon);
    }
    return true;
  }

  function save(theme = curTheme) {
    if (!theme || !list.length) return;
    Nest.store.set(storeKey(theme), list.map((n) => ({ paper: n.paper, icon: n.icon })));
  }

  function loadRoom(theme = Nest.room?.theme || 'home') {
    clearTip();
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
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [nx, ny] of slots) {
      if (nx - 1 < x0) x0 = nx - 1;
      if (nx + 5 > x1) x1 = nx + 5;
      if (ny - 1 < y0) y0 = ny - 1;
      if (ny + 5 > y1) y1 = ny + 5;
    }
    if (x < x0 || x > x1 || y < y0 || y > y1) return -1;
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < slots.length; i++) {
      const [nx, ny] = slots[i];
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
    const text = pickLine(list[idx].icon);
    if (text) {
      tipText = text;
      tipT = TIP_DUR;
      Nest.ui?.setCustomTip?.(text);
    }
    return true;
  }

  function update(dt) {
    for (const n of list) {
      if (n.pressT > 0) n.pressT = Math.max(0, n.pressT - dt);
    }
    if (tipT > 0) {
      tipT -= dt;
      if (tipT <= 0) clearTip();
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
    markVisited,
    seen: () => [...seenVisitors],
    update,
    draw,
    list: () => list,
  };
})();
