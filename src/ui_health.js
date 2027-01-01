// 左侧小苗健康状态面板，分开展示小鱼和乌鸦的饱食度，清醒值与按状态打招呼的实时头像。
(() => {
  const ui = Nest.ui;
  const $ = (id) => document.getElementById(id);

  const bHealth = $('bHealth');
  const panel = $('health');
  const summaryEl = $('hSummary');
  const cards = {
    fish: {
      who: () => Nest.fish,
      box: $('hAvFish')?.parentElement,
      cvs: $('hAvFish'),
      tag: $('hFishTag'),
      feedBar: $('hFishFeedBar'),
      feedNum: $('hFishFeedNum'),
      wakeBar: $('hFishWakeBar'),
      wakeNum: $('hFishWakeNum'),
      flip: true,
      topPad: 9,
      phase: 0.4,
      blinkPeriod: 3.6,
      blinkOffset: 0.8,
      action: null,
      idleIn: null,
      lastIdle: null,
      fx: [],
      fxTimer: 0,
    },
    crow: {
      who: () => Nest.crow,
      box: $('hAvCrow')?.parentElement,
      cvs: $('hAvCrow'),
      tag: $('hCrowTag'),
      feedBar: $('hCrowFeedBar'),
      feedNum: $('hCrowFeedNum'),
      wakeBar: $('hCrowWakeBar'),
      wakeNum: $('hCrowWakeNum'),
      flip: false,
      topPad: 7,
      phase: 1.9,
      blinkPeriod: 4.3,
      blinkOffset: 2.1,
      action: null,
      idleIn: null,
      lastIdle: null,
      fx: [],
      fxTimer: 0,
    },
  };

  let lastDomAt = -999;
  let lastAnimAt = -999;

  const lines = () => Nest.feed?.LINES || { full: 85, hungry: 45, starve: 25 };
  const isFishTeary = (c, feedVal) => c === Nest.fish && (feedVal < lines().hungry || !!c.crying);

  ui.registerGroup(bHealth, [panel], (except) => {
    if (except !== panel) {
      for (const cfg of Object.values(cards)) {
        cfg.action = null;
        cfg.idleIn = null;
        cfg.fx.length = 0;
        cfg.fxTimer = 0;
      }
      lastAnimAt = -999;
    }
  });

  ui.registerTips({
    hHeadRow: '饿没饿，困不困，都在这看。左边头像点一下会理你。',
    hCardFish: '饿了就拎鱼食罐到缸上晃两下，你忙着没喂我也会喂她。',
    hCardCrow: '晃浆果罐或者花生罐掉吃的就行。吃饱了别硬塞，塞了也不吃。',
  });

  function creatureTag(c, feedVal) {
    const L = lines();
    if (c.inBed()) return { text: c.napping ? '打盹' : '熟睡', cls: 'dim' };
    if (feedVal < L.starve) return { text: '饿了', cls: 'alert' };
    if (feedVal < L.hungry) return { text: '有点饿', cls: 'alert' };
    if (Nest.alert.half(c)) return { text: '半醒', cls: 'sky' };
    if (Nest.alert.groggy(c)) return { text: '迷糊', cls: 'sky' };
    if (Nest.alert.drowsy(c) || Nest.alert.dayDrowsy(c)) return { text: '困倦', cls: 'sky' };
    if (feedVal >= L.full) return { text: '吃饱了', cls: 'gold' };
    return { text: '精神', cls: 'gold' };
  }

  function summaryState(fishFeed, crowFeed) {
    const L = lines();
    const f = Nest.fish, c = Nest.crow;
    if (f.inBed() && c.inBed()) return { text: '都在睡', cls: 'dim' };
    if (fishFeed < L.hungry && crowFeed < L.hungry) return { text: '两只都饿了', cls: 'alert' };
    if (fishFeed < L.hungry) return { text: '小鱼饿了', cls: 'alert' };
    if (crowFeed < L.hungry) return { text: '乌鸦饿了', cls: 'alert' };
    if (f.inBed() || c.inBed() || f.dozy() || c.dozy()) return { text: '犯困了', cls: 'sky' };
    if (fishFeed >= L.full && crowFeed >= L.full) return { text: '都吃饱了', cls: 'gold' };
    return { text: '都好好的', cls: 'dim' };
  }

  function spawnFx(cfg, kind, x, y, life, big = false) {
    if (cfg.fx.length >= 5) cfg.fx.shift();
    cfg.fx.push({
      kind,
      x: x ?? (kind === 'heart' ? 17 : 18),
      y: y ?? (kind === 'z' ? 5 : 11),
      age: 0,
      life: life ?? (kind === 'z' ? 1.5 : 0.9),
      big,
    });
  }

  // 点进健康面板时按两只当下状态打招呼，正常活泼迎接，饿了讨食暗示，睡着不吵醒。
  function greetOnOpen() {
    const L = lines();
    for (const [key, cfg] of Object.entries(cards)) {
      const c = cfg.who();
      if (!c) continue;
      cfg.fx.length = 0;
      cfg.fxTimer = 0;
      cfg.idleIn = null;
      if (c.inBed()) {
        cfg.action = null;
        spawnFx(cfg, 'z');
        continue;
      }
      const feedVal = Nest.feed ? Nest.feed.value(c) : 80;
      const mode = feedVal < L.hungry ? 'hungry' : 'normal';
      const dur = key === 'fish' ? (mode === 'hungry' ? 1.55 : 1.65) : (mode === 'hungry' ? 1.6 : 1.75);
      cfg.action = { kind: 'greet', mode, t: 0, dur, stage: 0 };
    }
  }

  // 点击左侧小头像时的轻快互动，小鱼不哭时轻蹦吐一串泡，乌鸦歪头冒小爱心。
  function pokeAvatar(key) {
    const cfg = cards[key];
    const c = cfg.who();
    if (!c || c.inBed()) return;
    cfg.action = { kind: 'poke', mode: 'poke', t: 0, dur: 1.15, stage: 0 };
    const feedVal = Nest.feed ? Nest.feed.value(c) : 80;
    if (key === 'fish' && !isFishTeary(c, feedVal)) spawnFx(cfg, 'bubble', 18, 12, 0.9, false);
    else if (key === 'crow') spawnFx(cfg, 'heart');
    // 点了一只，另一只晚半拍看过来，乌鸦吃醋鼓毛再背过身，小鱼凑过来拱两下也要。
    const otherKey = key === 'fish' ? 'crow' : 'fish';
    const oc = cards[otherKey];
    const o = oc.who();
    if (o && !o.inBed() && !oc.action) oc.action = { kind: 'envy', mode: 'envy', t: -0.35, dur: 2.2, stage: 0 };
  }

  for (const [key, cfg] of Object.entries(cards)) {
    if (cfg.box) cfg.box.addEventListener('click', () => pokeAvatar(key));
  }

  function pickPortraitFrame(cfg, c, feedVal, now) {
    const isFish = c === Nest.fish;
    const L = lines();
    let img = c.spriteName;
    let dx = 0;
    let dy = 0;

    if (cfg.action) {
      const a = cfg.action;
      if (a.kind === 'greet') {
        if (isFish) {
          if (a.mode === 'hungry') {
            img = 'fish_hungry';
            if (a.t >= 0.3 && a.t < 1.15) dx = 1;
            if ((a.t >= 0.34 && a.t < 0.62) || (a.t >= 0.78 && a.t < 1.06)) dy = -1;
            return { img, dx, dy };
          }
          if (a.t < 0.32) return { img: 'fish_delight', dx: 0, dy: 0 };
          if (a.t < 0.7) {
            const k = (a.t - 0.32) / 0.38;
            return { img: 'fish_happy', dx: k < 0.6 ? 1 : 0, dy: -Math.round(Math.sin(k * Math.PI) * 2) };
          }
          return { img: 'fish_happy', dx: 0, dy: a.t >= 0.88 && a.t < 1.14 ? -1 : 0 };
        }
        if (a.mode === 'hungry') return { img: a.t >= 0.25 && a.t < 1.25 ? 'crow_peck' : 'crow', dx: a.t >= 0.25 && a.t < 1.25 ? 1 : 0, dy: 0 };
        if (a.t < 0.18) return { img: 'crow_preen', dx: 0, dy: 0 };
        if (a.t < 0.34) return { img: 'crow_preen2', dx: 0, dy: 0 };
        if (a.t < 0.46) return { img: 'crow_mid', dx: 0, dy: 0 };
        if (a.t < 0.72) return { img: 'crow', dx: 0, dy: a.t < 0.58 ? -1 : 0 };
        if (a.t < 0.88) return { img: 'crow_shut', dx: 0, dy: 0 };
        return { img: 'crow_soft', dx: 0, dy: 0 };
      }
      if (a.kind === 'idle') {
        const t = a.t;
        if (a.mode === 'preen') {
          if (t < 0.15 || t >= 1.25) return { img: 'crow_mid', dx: 0, dy: 0 };
          return { img: Math.floor((t - 0.15) / 0.18) % 2 ? 'crow_preen2' : 'crow_preen', dx: 0, dy: 0 };
        }
        if (a.mode === 'stretch') {
          if (t < 0.2) return { img: 'crow_shut', dx: 0, dy: 0 };
          if (t < 1.0) return { img: 'crow_wings_shut', dx: 0, dy: t < 0.8 ? -1 : 0, ox: 10 };
          return { img: 'crow_shut', dx: 0, dy: 0 };
        }
        if (a.mode === 'peck') {
          const down = (t >= 0.2 && t < 0.42) || (t >= 0.62 && t < 0.84);
          return { img: down ? 'crow_peck' : 'crow', dx: down ? 1 : 0, dy: down ? 1 : 0 };
        }
        if (a.mode === 'turn') {
          if (t < 1.0) return { img: 'fish', dx: 0, dy: Math.floor(t / 0.3) % 2 ? -1 : 0, flip: true };
          return { img: 'fish', dx: 0, dy: 0 };
        }
        if (a.mode === 'wiggle') return { img: 'fish_happy', dx: t < 0.9 ? Math.floor(t / 0.11) % 2 : 0, dy: 0 };
        if (a.mode === 'blow') return { img: t < 0.5 ? 'fish_shut' : 'fish_delight', dx: 0, dy: 0 };
      }
      if (a.kind === 'envy') {
        if (a.t < 0) return { img: c.spriteName, dx: 0, dy: 0 };
        if (!isFish) {
          if (a.t < 0.55) return { img: 'crow_lean', dx: 1, dy: 0 };
          if (a.t < 1.35) return { img: 'crow_puff', dx: 0, dy: a.t < 0.65 ? -1 : 0 };
          return { img: 'crow_snub', dx: 0, dy: 0 };
        }
        if (a.t < 0.4) return { img: 'fish_delight', dx: 0, dy: 0 };
        if (a.t < 1.5) {
          const k = Math.floor((a.t - 0.4) / 0.27) % 2;
          return { img: 'fish_push', dx: k ? 2 : 1, dy: 0 };
        }
        return { img: 'fish_sly', dx: 1, dy: 0 };
      }
      const p = a.t / a.dur;
      img = isFish ? 'fish_happy' : 'crow_tilt';
      dy = isFish ? (p < 0.25 ? -2 : p < 0.48 ? -1 : 0) : (p < 0.2 ? 1 : p < 0.55 ? -1 : 0);
      return { img, dx, dy };
    }

    if (c.inBed()) return { img: c.shutName, dx: 0, dy: Math.sin(now * 2.1 + cfg.phase) > 0.55 ? 1 : 0 };
    if (c.state === 'act' && c.pose && c.pose.img === 'crow_snub') return { img: 'crow_snub', dx: 0, dy: 0 };
    if (now - (c.ateAt || -999) < 8) return { img: isFish ? 'fish_happy' : 'crow_happy', dx: 0, dy: Math.sin(now * 4.2 + cfg.phase) > 0.4 ? -1 : 0 };
    if (isFish && feedVal < L.hungry) return { img: 'fish_hungry', dx: 0, dy: Math.sin(now * 3.0 + cfg.phase) > 0.6 ? 1 : 0 };
    if (c.dozy()) {
      const cyc = (now + cfg.blinkOffset) % 3.0;
      return { img: cyc < 0.32 ? c.shutName : c.drowsyName, dx: 0, dy: Math.sin(now * 1.6 + cfg.phase) > 0.65 ? 1 : 0 };
    }

    // 平时自然眨眼，小鱼轻微浮动，乌鸦偶尔歪头或低头看一眼。
    const blinkCyc = (now + cfg.blinkOffset) % cfg.blinkPeriod;
    if (blinkCyc < 0.14) {
      img = c.shutName;
    } else if (!isFish) {
      const glance = (now + 1.3) % 6.2;
      if (feedVal < L.hungry && glance < 0.8) img = 'crow_lean';
      else if (glance < 0.75) img = 'crow_tilt';
    }
    dy = Math.sin(now * (isFish ? 2.6 : 1.8) + cfg.phase) > (isFish ? 0.45 : 0.72) ? -1 : 0;
    return { img, dx, dy };
  }

  // 平时两只各自隔六到十秒随机做一个小动作，不连着重复，睡觉，犯困，饿着，刚吃完或生闷气时不做。
  const IDLE_POOL = { fish: ['turn', 'wiggle', 'blow'], crow: ['preen', 'stretch', 'peck'] };
  const IDLE_DUR = { turn: 1.25, wiggle: 1.0, blow: 1.5, preen: 1.4, stretch: 1.3, peck: 1.05 };

  function tickIdle(cfg, c, feedVal, dt) {
    const key = c === Nest.fish ? 'fish' : 'crow';
    const calm = !c.inBed() && !c.dozy() && Nest.clock - (c.ateAt || -999) >= 8 && feedVal >= lines().hungry && !(c.state === 'act' && c.pose && c.pose.img === 'crow_snub');
    if (cfg.action || !calm) { cfg.idleIn = null; return; }
    if (cfg.idleIn == null) cfg.idleIn = 6 + Math.random() * 4;
    cfg.idleIn -= dt;
    if (cfg.idleIn > 0) return;
    const pool = IDLE_POOL[key].filter((m) => m !== cfg.lastIdle);
    const mode = pool[Math.floor(Math.random() * pool.length)];
    cfg.lastIdle = mode;
    cfg.idleIn = null;
    cfg.action = { kind: 'idle', mode, t: 0, dur: IDLE_DUR[mode], stage: 0 };
  }

  function stepFx(cfg, c, feedVal, dt) {
    tickIdle(cfg, c, feedVal, dt);
    if (cfg.action) {
      const a = cfg.action;
      a.t += dt;
      if (a.kind === 'greet') {
        if (c === Nest.fish && a.mode === 'normal' && !isFishTeary(c, feedVal)) {
          const specs = [[0.45, 18, 12, false], [0.88, 16, 11, true], [1.3, 19, 12, false]];
          while (a.stage < specs.length && a.t >= specs[a.stage][0]) {
            const [, bx, by, big] = specs[a.stage++];
            spawnFx(cfg, 'bubble', bx, by, 0.9, big);
          }
        } else if (c === Nest.crow && a.mode === 'hungry' && a.stage === 0 && a.t >= 0.35) {
          a.stage = 1;
          spawnFx(cfg, 'dots', 14, 3, 0.95);
        }
      } else if (a.kind === 'idle' && a.mode === 'blow' && !isFishTeary(c, feedVal)) {
        const specs = [[0.45, 19, 12, true], [0.9, 18, 12, false], [1.3, 20, 12, false]];
        while (a.stage < specs.length && a.t >= specs[a.stage][0]) {
          const [, bx, by, big] = specs[a.stage++];
          spawnFx(cfg, 'bubble', bx, by, 1.0, big);
        }
      } else if (a.kind === 'envy' && c === Nest.crow && a.stage === 0 && a.t >= 1.35) {
        a.stage = 1;
        spawnFx(cfg, 'dots', 3, 3, 0.85);
      } else if (a.kind === 'poke' && c === Nest.fish && !isFishTeary(c, feedVal)) {
        const specs = [[0.2, 17, 11, true], [0.62, 19, 12, false]];
        while (a.stage < specs.length && a.t >= specs[a.stage][0]) {
          const [, bx, by, big] = specs[a.stage++];
          spawnFx(cfg, 'bubble', bx, by, 0.9, big);
        }
      }
      if (a.t >= a.dur) cfg.action = null;
    }
    for (let i = cfg.fx.length - 1; i >= 0; i--) {
      cfg.fx[i].age += dt;
      if (cfg.fx[i].age >= cfg.fx[i].life) cfg.fx.splice(i, 1);
    }
    cfg.fxTimer += dt;
    if (c.inBed()) {
      if (cfg.fxTimer >= 2.2) { cfg.fxTimer = 0; spawnFx(cfg, 'z'); }
    } else if (Nest.clock - (c.ateAt || -999) < 8) {
      if (cfg.fxTimer >= 1.8) { cfg.fxTimer = 0; spawnFx(cfg, 'heart'); }
    } else if (c === Nest.fish && !cfg.action && !isFishTeary(c, feedVal)) {
      if (cfg.fxTimer >= 2.8) { cfg.fxTimer = 0; spawnFx(cfg, 'bubble', 18, 11, 0.9, true); }
    } else if (cfg.fxTimer > 4) {
      cfg.fxTimer = 0;
    }
  }

  function drawMiniFx(g, fx) {
    const p = fx.age / fx.life;
    const x = Math.round(fx.x);
    const y = Math.round(fx.y - p * (fx.kind === 'bubble' ? 8.5 : 3.0));
    g.globalAlpha = Math.max(0, 1 - Math.max(0, (p - 0.65) / 0.35));
    if (fx.kind === 'heart') Nest.fx.miniHeart(g, x - 1, y);
    else if (fx.kind === 'bubble') Nest.fx.miniBubble(g, x, y, fx.big);
    else if (fx.kind === 'z') Nest.drawRows(g, ['xx', '.x', 'xx'], { x: '#CEB89C' }, x, y);
    else if (fx.kind === 'dots') {
      const n = p < 0.25 ? 1 : p < 0.5 ? 2 : 3;
      g.fillStyle = '#F6E7D2';
      for (let k = 0; k < n; k++) g.fillRect(x + k * 2, Math.round(fx.y), 1, 1);
    }
    g.globalAlpha = 1;
  }

  function drawAvatar(cfg, c, feedVal, dt) {
    const cvs = cfg.cvs;
    if (!cvs) return;
    if (dt > 0) stepFx(cfg, c, feedVal, dt);
    const g = cvs.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cvs.width, cvs.height);

    const frame = pickPortraitFrame(cfg, c, feedVal, Nest.clock);
    const im = Nest.img[frame.img] || Nest.img[c.spriteName];
    if (!im) return;

    const ax = Math.floor(cvs.width / 2) + (frame.dx || 0);
    const topY = cfg.topPad + (frame.dy || 0);
    const ox = frame.ox ?? (im.width === 18 && frame.img !== 'crow_puff' ? 8 : Math.floor(im.width / 2));
    const flip = frame.flip ? !cfg.flip : cfg.flip;
    g.save();
    if (flip) {
      g.translate(ax * 2, 0);
      g.scale(-1, 1);
    }
    g.drawImage(im, ax - ox, topY);
    g.restore();
    Nest.hats?.drawOnBody?.(g, c, ax, topY, flip, frame.img);

    for (const fx of cfg.fx) drawMiniFx(g, fx);
  }

  function renderDomOne(cfg) {
    const c = cfg.who();
    if (!c) return 80;
    const L = lines();
    const feedVal = Nest.feed ? Nest.feed.value(c) : 80;
    const wakeVal = Nest.alert ? Nest.alert.value(c) : 90;
    const tag = creatureTag(c, feedVal);

    ui.setTag(cfg.tag, tag.text, tag.cls);

    const feedCls = feedVal < L.hungry ? 'alert' : '';
    cfg.feedBar.style.width = `${feedVal}%`;
    cfg.feedBar.className = 'hFill' + (feedCls ? ` ${feedCls}` : '');
    cfg.feedNum.textContent = String(feedVal);
    cfg.feedNum.className = 'hNum' + (feedCls ? ` ${feedCls}` : '');

    const wakeCls = wakeVal < 45 ? 'dim' : 'sky';
    cfg.wakeBar.style.width = `${wakeVal}%`;
    cfg.wakeBar.className = `hFill ${wakeCls}`;
    cfg.wakeNum.textContent = String(wakeVal);
    cfg.wakeNum.className = `hNum ${wakeCls}`;
    return feedVal;
  }

  function render() {
    if (!Nest.fish || !Nest.crow) return;
    const fishFeed = renderDomOne(cards.fish);
    const crowFeed = renderDomOne(cards.crow);
    const sum = summaryState(fishFeed, crowFeed);
    ui.setTag(summaryEl, sum.text, sum.cls);
    drawAvatar(cards.fish, Nest.fish, fishFeed, 0);
    drawAvatar(cards.crow, Nest.crow, crowFeed, 0);
    lastDomAt = Nest.clock;
    lastAnimAt = Nest.clock;
  }

  function draw() {
    if (panel.hidden || !Nest.fish || !Nest.crow) return;
    const dt = lastAnimAt < 0 ? 0 : Math.min(0.1, Math.max(0, Nest.clock - lastAnimAt));
    lastAnimAt = Nest.clock;
    const fishFeed = Nest.feed ? Nest.feed.value(Nest.fish) : 80;
    const crowFeed = Nest.feed ? Nest.feed.value(Nest.crow) : 80;
    drawAvatar(cards.fish, Nest.fish, fishFeed, dt);
    drawAvatar(cards.crow, Nest.crow, crowFeed, dt);
    if (Nest.clock - lastDomAt >= 0.3 || Nest.clock < lastDomAt) {
      renderDomOne(cards.fish);
      renderDomOne(cards.crow);
      const sum = summaryState(fishFeed, crowFeed);
      ui.setTag(summaryEl, sum.text, sum.cls);
      lastDomAt = Nest.clock;
    }
  }

  bHealth.onclick = () => {
    if (!ui.toggleHome(panel)) return;
    greetOnOpen();
    render();
  };

  Nest.feed?.onChange?.(() => { if (!panel.hidden) render(); });
  Nest.alert?.onChange?.(() => { if (!panel.hidden) render(); });
  Nest.hats?.onChange?.(() => { if (!panel.hidden) render(); });

  Nest.healthUi = { render, draw, pokeAvatar, greetOnOpen };
})();
