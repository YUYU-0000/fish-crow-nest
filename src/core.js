// 读图，常用小工具，出错和卡住的记录。
window.Nest = {};

(() => {
  // 读图，从 assets 目录把房间和两只的图全部加载进来。
  const TIMES = ['deep', 'dawn', 'morning', 'day', 'dusk', 'night'];
  const ROOMS = [
    { id: 'home', prefix: 'room', thumb: 'scene_home', tip: '默认小屋。' },
    { id: 'tent', prefix: 'tent', thumb: 'scene_tent', tip: '帐篷小屋。' },
  ];
  const NAMES = [
    'crow_walk', 'crow', 'crow_shut', 'crow_peck', 'crow_peck_sparkle', 'crow_lean', 'crow_lean_open',
    'crow_happy', 'crow_soft', 'crow_angry', 'crow_preen', 'crow_preen2', 'crow_mid', 'crow_wings_shut',
    'crow_tilt', 'crow_puzzled', 'crow_sulk', 'crow_bow', 'crow_bow_shut', 'crow_puff',
    'fish', 'fish_shut', 'fish_happy', 'fish_grin', 'fish_belly', 'fish_push', 'fish_stunned', 'fish_sly', 'fish_delight',
    'held_crow', 'held_fish',
    'crow_drowsy', 'crow_tuck', 'crow_walk_drowsy', 'fish_drowsy', 'fish_cry', 'fish_cry_back', 'fish_hungry', 'fish_wilt',
    'crow_hop', 'crow_hop_drowsy', 'fish_hop', 'fish_hop_drowsy',
    'crow_snub', 'berry_one',
    'gramophone', 'curio_gramo', 'fx_note', 'fx_dust', 'fx_star_pale', 'fx_star_gold', 'ui_egg_newyear',
    'fx_exclaim', 'fx_question', 'fx_sweat',
    'berry_o', 'crow_dip1', 'crow_dip2', 'crow_dip3', 'crow_sit', 'crow_sit_shut', 'crow_sit_soft',
    'fishfood_down', 'fishfood_side', 'fishfood_up',
    'lemon_top_o', 'lemoncake_1_o', 'lemoncake_2_o', 'lemoncake_body_o', 'lemoncake_fall_o',
    'nut', 'nut_half_l', 'nut_half_r', 'nut_red', 'nut_shell_bottom', 'nut_shell_top',
    'plate_0_o', 'pudding_1_o', 'pudding_2_o', 'pudding_j0_o', 'pudding_j1_o', 'pudding_mold_o', 'pudding_mold_short_o',
    'tent_front_mask', 'tent_rim_mask', 'tent_cab_open',
    'note_paper_0', 'note_paper_1', 'note_paper_2', 'note_paper_3',
    'note_berry', 'note_crow', 'note_feather', 'note_fish', 'note_flower', 'note_heart', 'note_leaf',
    'note_line', 'note_moon', 'note_peanut', 'note_sequin', 'note_snow', 'note_star', 'note_sun',
    'crow_rest', 'crow_rest_shut', 'fx_dots', 'fx_tilde',
    'heron_rice0', 'heron_rice1', 'heron_rice2', 'heron_rice_band', 'heron_rice_cap', 'heron_rice_eye',
    'heron_sit', 'heron_sit_shut', 'heron_stand',
    'puffer_bare0', 'puffer_bare1', 'puffer_big', 'puffer_big_soft', 'puffer_doze', 'puffer_doze_leaf',
    'puffer_leaf', 'puffer_leaf2', 'puffer_lemon0', 'puffer_lemon1', 'puffer_lemon2', 'puffer_small',
    'tent_lid0_0', 'tent_lid0_1', 'tent_lid0_2', 'tent_lid1_0', 'tent_lid1_1', 'tent_lid1_2',
    'tent_lid2_0', 'tent_lid2_1', 'tent_lid2_2', 'tent_lid3_0', 'tent_lid3_1', 'tent_lid3_2',
    'crab_bare1', 'crab_bare2', 'crab_berry1', 'crab_berry2', 'crab_cup1', 'crab_cup2', 'crab_house1', 'crab_house2',
    'crab_kick1', 'crab_kick2', 'crab_peek', 'crab_pot1', 'crab_pot2', 'crab_pumpkin1', 'crab_pumpkin2',
    'crab_shell', 'crab_shell0', 'crab_shell1', 'crab_shell_r1', 'crab_shell_r2', 'crab_shell_r3', 'crab_up',
    'crab_walk1', 'crab_walk2', 'wear_berry', 'wear_cup', 'wear_house', 'wear_pot', 'wear_pumpkin',
    'parrot', 'parrot_baby', 'parrot_bow1', 'parrot_bow2', 'parrot_bow3', 'parrot_cap',
    'parrot_color_egg', 'parrot_egg', 'parrot_egg_crack', 'parrot_feather', 'parrot_feather_l', 'parrot_note',
    'parrot_peek', 'parrot_round', 'parrot_shell', 'parrot_shut',
    'parrot_song0_e8443a', 'parrot_song1_3baa5c', 'parrot_song1_3d6fd8', 'parrot_song1_e8443a', 'parrot_song1_fff6e2',
    'parrot_song2_f28a3a', 'parrot_song2_f7d046', 'parrot_song2_ffe9a8', 'parrot_tilt', 'parrot_young',
    'ghostboy', 'ghostboy_0', 'ghostboy_1', 'ghostboy_shut',
    'ghostgirl', 'ghostgirl_0', 'ghostgirl_1', 'ghostgirl_shut',
    'hankie', 'hankie_cloth', 'hankie_cloth_l', 'hankie_drop1', 'hankie_drop2',
    'hankie_flat', 'hankie_flat_shut', 'hankie_open1', 'hankie_open2',
    'heart_small', 'heart_dot',
    'cam_flash_0', 'cam_flash_1', 'camera', 'frame_drawing', 'frame_paper',
    'photo_back', 'photo_face', 'photo_half', 'photo_two',
    'book_closed', 'book_half', 'book_open', 'quill', 'quill_down', 'quill_lie',
    'quill_s1', 'quill_s2', 'quill_s3',
    'bite_caramel_l', 'bite_caramel_ls', 'bite_caramel_r', 'bite_caramel_rs',
    'bite_custard_l', 'bite_custard_ls', 'bite_custard_r', 'bite_custard_rs',
    'bite_lemon1_l', 'bite_lemon1_ls', 'bite_lemon1_r', 'bite_lemon1_rs',
    'bite_lemon2_l', 'bite_lemon2_ls', 'bite_lemon2_r', 'bite_lemon2_rs',
    'bite_lemon3_l', 'bite_lemon3_r',
    'cake_00', 'cake_01', 'cake_02', 'cake_03', 'cake_04',
    'cake_05', 'cake_06', 'cake_07', 'cake_08', 'cake_09',
    'lemon_1l', 'lemon_1r', 'lemon_2',
    'fish_curl1', 'fish_curl2',
    'fog_00', 'fog_01', 'fog_02', 'fog_03', 'fog_04', 'fog_05', 'fog_06', 'fog_07',
    'fog_08', 'fog_09', 'fog_10', 'fog_11', 'fog_12', 'fog_13', 'fog_14', 'fog_15',
    'fog_16', 'fog_17', 'fog_18', 'fog_19', 'fog_20', 'fog_21', 'fog_22',
    'lemon_1l_p', 'lemon_gulp', 'lemoncake_body_p',
    'pudding_1n', 'pudding_2n', 'pudding_air', 'pudding_air1',
    'pudding_air1_l', 'pudding_air1_r', 'pudding_air_l', 'pudding_air_r',
    'mail_heart', 'mail_heart_2', 'mail_heart_3', 'mail_heart_4',
    'mail_open', 'mail_pink', 'mail_pink_o0', 'mail_pink_o1', 'mail_pink_p',
    'mail_gold', 'mail_gold_o0', 'mail_gold_o1', 'mail_gold_p',
    'mail_roll_0', 'mail_roll_1', 'mail_roll_2', 'mail_roll_3', 'mail_roll_4', 'mail_text',
    'crow_dip1_half', 'crow_dip1_shut', 'crow_dip2_shut', 'crow_dip3_shut', 'crow_half',
    'crow_wd10', 'crow_wd11', 'crow_wd20', 'crow_wd22', 'crow_wd30', 'crow_wd31',
    'fish_roll', 'fish_soft_15x12', 'fish_soft_17x10', 'fish_tuck',
    'ghostboy_r1', 'ghostboy_r2', 'ghostboy_r3',
    'hat_back', 'hat_rest', 'hat_soft', 'hat_t1', 'hat_t2',
    'mail_gold_t1', 'mail_gold_t2', 'mail_gold_t3',
    'mail_pink_t1', 'mail_pink_t2', 'mail_pink_t3',
    'zz',
  ];
  for (const r of ROOMS) {
    if (r.thumb) NAMES.push(r.thumb);
    for (const t of TIMES) {
      for (const c of ['open', 'closed']) {
        for (const l of ['on', 'off']) NAMES.push(`${r.prefix}_${t}_${c}_${l}`);
      }
    }
  }

  Nest.ROOMS = ROOMS;

  const img = {};
  function loadOne(name, tries = 0) {
    return new Promise((ok, bad) => {
      const im = new Image();
      im.onload = () => { img[name] = im; ok(); };
      im.onerror = () => {
        if (tries < 2) setTimeout(() => loadOne(name, tries + 1).then(ok, bad), 120 * (tries + 1));
        else bad(new Error(`缺图 ${name}.png`));
      };
      im.src = `assets/${name}.png`;
    });
  }

  Nest.img = img;
  Nest.loadAll = () => Promise.all(NAMES.map((n) => loadOne(n)));

  // 随机，数值夹紧，逐格像素绘制，弹簧物理，本地读写与定时工具。
  Nest.rnd = (a, b) => a + Math.random() * (b - a);
  Nest.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  Nest.chance = (p) => Math.random() < p;
  Nest.other = (c) => (c === Nest.crow ? Nest.fish : Nest.crow);
  Nest.drawRows = (ctx, rows, pal, x, y) => {
    const rx = Math.round(x), ry = Math.round(y);
    rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        const col = pal[row[c]];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(rx + c, ry + r, 1, 1);
      }
    });
  };
  Nest.stepSpring = (sp, dt, min = -0.35, max = 0.45) => {
    if (!sp.sq && !sp.sqv) return;
    sp.sqv += (-220 * sp.sq - 7 * sp.sqv) * dt;
    sp.sq = Nest.clamp(sp.sq + sp.sqv * dt, min, max);
    if (Math.abs(sp.sq) < 0.004 && Math.abs(sp.sqv) < 0.05) sp.sq = sp.sqv = 0;
  };
  Nest.stepSpring4 = (sp, dt) => {
    const h = dt / 4;
    for (let k = 0; k < 4; k++) {
      const a = -320 * sp.sq - 13 * sp.v;
      sp.v += a * h;
      sp.sq += sp.v * h;
    }
  };

  // 弹簧压扁拉长不缩放整张图，按目标宽高在身子中下段抽掉或复制整行整列，保住描边和五官。
  const squashCache = new Map();
  const squashTmp = document.createElement('canvas');
  const squashTmpCtx = squashTmp.getContext('2d');
  function pickLines(n, target, at) {
    const idx = [];
    for (let i = 0; i < n; i++) idx.push(i);
    const k = Nest.clamp(Math.round(n * at), 0, Math.max(0, n - 1));
    while (idx.length > target && idx.length > 3) idx.splice(Math.min(k, idx.length - 2), 1);
    while (idx.length < target) idx.splice(k, 0, idx[k]);
    return idx;
  }
  function toRuns(arr) {
    const runs = [];
    for (let i = 0; i < arr.length; ) {
      const s0 = arr[i], d0 = i;
      let len = 1;
      while (i + len < arr.length && arr[i + len] === s0 + len) len++;
      runs.push([s0, d0, len]);
      i += len;
    }
    return runs;
  }
  Nest.squash = (im, dw, dh, cacheKey, sx0 = 0, sy0 = 0, sw = im.width, sh = im.height, rowAt = 0.62, colAt = 0.45) => {
    if (sw <= 0 || sh <= 0) return im;
    const isFull = sx0 === 0 && sy0 === 0 && sw === im.width && sh === im.height;
    if (isFull && dw === sw && dh === sh) return im;
    const atTag = rowAt === 0.62 && colAt === 0.45 ? '' : `:${rowAt},${colAt}`;
    const key = cacheKey ? `${cacheKey}:${sx0},${sy0},${sw},${sh}:${dw}x${dh}${atTag}` : '';
    if (key) {
      const hit = squashCache.get(key);
      if (hit) return hit;
    }
    const rows = pickLines(sh, dh, rowAt);
    const cols = pickLines(sw, dw, colAt);
    if (squashTmp.width < sw) squashTmp.width = sw;
    if (squashTmp.height < rows.length) squashTmp.height = rows.length;
    squashTmpCtx.imageSmoothingEnabled = false;
    squashTmpCtx.clearRect(0, 0, sw, rows.length);
    for (const [sy, dy, len] of toRuns(rows)) {
      squashTmpCtx.drawImage(im, sx0, sy0 + sy, sw, len, 0, dy, sw, len);
    }
    const cv = document.createElement('canvas');
    cv.width = cols.length;
    cv.height = rows.length;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    for (const [sx, dx, len] of toRuns(cols)) {
      g.drawImage(squashTmp, sx, 0, len, rows.length, dx, 0, len, rows.length);
    }
    if (key) {
      if (squashCache.size >= 1200) {
        let drop = 400;
        for (const k of squashCache.keys()) {
          squashCache.delete(k);
          if (--drop <= 0) break;
        }
      }
      squashCache.set(key, cv);
    }
    return cv;
  };

  // 角色被拎起或打断时的统一清理通知。
  const dropHooks = [];
  Nest.onDrop = (fn) => { if (typeof fn === 'function') dropHooks.push(fn); };
  Nest.emitDrop = (who, isPickUp = false) => {
    for (const fn of dropHooks) fn(who, isPickUp);
  };

  const rawStore = (() => { try { return window.localStorage; } catch { return null; } })();
  Nest.isFirstInstall = (() => {
    if (!rawStore) return true;
    try {
      for (let i = 0; i < rawStore.length; i++) {
        const k = rawStore.key(i);
        if (k && k.startsWith('nest.')) return false;
      }
    } catch {}
    return true;
  })();
  Nest.store = {
    get(key, fallback = null) {
      if (!rawStore) return fallback;
      try {
        const v = JSON.parse(rawStore.getItem(key));
        return v === null ? fallback : v;
      } catch {
        return fallback;
      }
    },
    set(key, val) {
      if (!rawStore) return;
      try { rawStore.setItem(key, JSON.stringify(val)); } catch {}
    },
  };

  Nest.force = {};
  Nest.roll = (p, key) => (key && key in Nest.force ? Nest.force[key] : Math.random() < p);
  Nest.forced = (key, fallback) => (key in Nest.force ? Nest.force[key] : fallback());
  Nest.pick = (opts, key) => {
    if (key && key in Nest.force) return Nest.force[key];
    let r = Math.random() * opts.reduce((s, o) => s + o[1], 0);
    return (opts.find((o) => (r -= o[1]) < 0) || opts[opts.length - 1])[0];
  };

  // 过一会儿再执行，中间有人被拎起就作废。
  const timers = [];
  Nest.after = (sec, fn, ...owners) => {
    const tasks = owners.map((c) => c.task);
    timers.push({
      at: Nest.clock + sec,
      fn: () => { if (owners.every((c, k) => c.task === tasks[k])) fn(); },
    });
  };
  Nest.runTimers = () => {
    for (let i = timers.length - 1; i >= 0; i--) {
      if (Nest.clock >= timers[i].at) {
        const { fn } = timers[i];
        timers.splice(i, 1);
        fn();
      }
    }
  };

  // 报错和卡住的记录，存最近三十条给记录纸条看。
  const LOG_KEY = 'nest.log', MAX = 30, STUCK_SEC = 60, SAME_SEC = 60;
  const NAME = { crow: '乌鸦', fish: '小鱼' };
  const DOING = { idle: '发呆', walk: '走路', hop: '蹦着走', act: '做动作', jump: '跳', fall: '往下掉', shake: '甩水' };
  const FINE = ['sleep', 'settle', 'sit', 'held', 'swim', 'flail'];

  // 守在窝边或者半夜醒着打盹都不算卡住。
  const guarding = (c) => c === Nest.crow && Nest.fish.inBed() && !!c.nest &&
    Math.abs(c.x - (c.nest.approach - (c.nest.x >= c.nest.approach ? 4 : -4))) < 2;
  const dozing = (c) => Nest.alert.awake(c) && (Nest.alert.half(c) || c.inNest());

  let list = Nest.store.get(LOG_KEY, []);
  if (!Array.isArray(list)) list = [];
  const save = () => Nest.store.set(LOG_KEY, list);

  const pad = (n) => String(n).padStart(2, '0');
  const stamp = (d = new Date()) => `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`;

  function add(kind, text) {
    const last = list[0];
    if (last && last.kind === kind && last.text === text && Date.now() - last.at < SAME_SEC * 1000) {
      last.times = (last.times || 1) + 1;
    } else {
      list.unshift({ kind, text, at: Date.now(), time: stamp() });
      list.length = Math.min(list.length, MAX);
    }
    save();
  }

  // 只留第一行出错的文件和行号，够定位问题。
  function error(e) {
    const where = String((e && e.stack) || '').split('\n').find((l) => /\.js:\d+/.test(l)) || '';
    const file = (where.match(/([\w.]+\.js):(\d+)/) || []).slice(1).join(' 第 ');
    add('报错', `程序出错了${file ? `（${file} 行）` : ''}［${(e && e.message) || e}］`);
  }
  window.addEventListener('error', (ev) => error(ev.error || ev.message));
  window.addEventListener('unhandledrejection', (ev) => error(ev.reason));

  function describe(c, sec) {
    const h = Math.floor(Nest.minutes() / 60), m = Math.floor(Nest.minutes() % 60);
    const bits = [`state=${c.state}`, `x=${Math.round(c.x)}`, `屋里${pad(h)}:${pad(m)}`];
    if (c.state === 'idle') bits.push(`wait=${(c.wait ?? NaN).toFixed(1)}`);
    if (c.state === 'act') {
      const next = c.act ? String(c.act.done).replace(/\s+/g, ' ').slice(0, 80) : '';
      bits.push(`act=${c.act ? `${c.t.toFixed(1)}/${(+c.act.dur).toFixed(1)}秒 img=${c.pose && c.pose.img} 接着=${next}` : '空'}`);
    }
    if (['walk', 'hop'].includes(c.state)) bits.push(`tx=${c.tx}`);
    if (c.napping) bits.push(`nap=${Math.round(c.wake)}/${Math.round(c.napTarget)}`);
    if (c.carrying) bits.push(`叼着=${c.carrying.id}`);
    if (c.night.pulled) bits.push('pulled');
    if (typeof c.wake === 'number') bits.push(`清醒=${Math.round(c.wake)}`);
    if (c.night.alert) bits.push(`夜醒=${Math.round(c.night.alert)}`);
    if (c.night.awake) bits.push('半夜醒着');
    return `${NAME[c.name]}在${DOING[c.state] || c.state}，${Math.round(sec)} 秒没挪地方［${bits.join(' ')}］`;
  }

  const seen = new Map();
  function watch(dt) {
    for (const c of Nest.creatures) {
      const w = seen.get(c);
      if (FINE.includes(c.state) || guarding(c) || dozing(c) || !w || Math.abs(c.x - w.x) > 0.5 || Math.abs(c.y - w.y) > 0.5) {
        seen.set(c, { x: c.x, y: c.y, t: 0, told: false });
        continue;
      }
      w.t += dt;
      if (w.t >= STUCK_SEC && !w.told) { w.told = true; add('卡住', describe(c, w.t)); }
    }
  }

  const text = () => list.map((r) => `${r.time} ${r.kind}${r.times > 1 ? `，又出了 ${r.times - 1} 次` : ''}，${r.text}`).join('\n');

  Nest.log = {
    add, error, watch, text,
    list: () => list,
    clear() { list = []; save(); },
  };
})();
