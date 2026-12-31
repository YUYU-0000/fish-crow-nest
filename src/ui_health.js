// 左侧小叶子健康状态面板，分开展示小鱼和乌鸦的饱食度，清醒值与按状态打招呼的实时头像。
(() => {
  const ui = Nest.ui;
  const $ = (id) => document.getElementById(id);

  const bHealth = $('bHealth');
  const panel = $('health');
  const summaryEl = $('hSummary');
  const cards = {
    fish: {
      who: () => Nest.fish,
      card: $('hCardFish'),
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
      fx: [],
      fxTimer: 0,
    },
    crow: {
      who: () => Nest.crow,
      card: $('hCardCrow'),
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
      fx: [],
      fxTimer: 0,
    },
  };

  let lastDomAt = -999;
  let lastAnimAt = -999;

  ui.registerGroup(bHealth, [panel]);

  ui.registerTips({
    hHeadRow: '饿没饿，困不困，都在这看。左边头像点一下会理你。',
    hCardFish: '饿了就拎鱼食罐到缸上晃两下，你忙着没喂我也会喂她。',
    hCardCrow: '晃浆果罐或者花生罐掉吃的就行。吃饱了别硬塞，塞了也不吃。',
  });

  function creatureTag(c, feedVal) {
    if (c.inBed()) return { text: c.napUntil ? '打盹' : '熟睡', cls: 'dim' };
    if (feedVal < 25) return { text: '饿了', cls: 'alert' };
    if (feedVal < 45) return { text: '有点饿', cls: 'alert' };
    if (Nest.alert.half(c)) return { text: '半醒', cls: 'sky' };
    if (Nest.alert.groggy(c)) return { text: '迷糊', cls: 'sky' };
    if (Nest.alert.drowsy(c)) return { text: '困倦', cls: 'sky' };
    if (feedVal >= 85) return { text: '吃饱了', cls: 'gold' };
    return { text: '精神', cls: 'gold' };
  }

  function summaryState(fishFeed, crowFeed) {
    const f = Nest.fish, c = Nest.crow;
    if (f.inBed() && c.inBed()) return { text: '都在睡', cls: 'dim' };
    if (fishFeed < 45 && crowFeed < 45) return { text: '两只都饿了', cls: 'alert' };
    if (fishFeed < 45) return { text: '小鱼饿了', cls: 'alert' };
    if (crowFeed < 45) return { text: '乌鸦饿了', cls: 'alert' };
    if (f.inBed() || c.inBed() || f.dozy() || c.dozy()) return { text: '犯困了', cls: 'sky' };
    if (fishFeed >= 85 && crowFeed >= 85) return { text: '都吃饱了', cls: 'gold' };
    return { text: '都好好的', cls: 'dim' };
  }

  function spawnFx(cfg, kind, x, y, life, big = false, drift = 0) {
    if (cfg.fx.length >= 5) cfg.fx.shift();
    cfg.fx.push({
      kind,
      x: x ?? (kind === 'heart' ? 17 : 18),
      y: y ?? (kind === 'z' ? 5 : 11),
      age: 0,
      life: life ?? (kind === 'z' ? 1.5 : 0.9),
      big,
      drift,
    });
  }

  // 点进健康面板时按两只当下状态打招呼，正常活泼迎接，饿了讨食暗示，睡着不吵醒。
  function greetOnOpen() {
    for (const [key, cfg] of Object.entries(cards)) {
      const c = cfg.who();
      if (!c) continue;
      cfg.fx.length = 0;
      cfg.fxTimer = 0;
      if (c.inBed()) {
        cfg.action = null;
        spawnFx(cfg, 'z');
        continue;
      }
      const feedVal = Nest.feed ? Nest.feed.value(c) : 80;
      const mode = feedVal < 45 ? 'hungry' : 'normal';
      const dur = key === 'fish' ? (mode === 'hungry' ? 1.55 : 1.65) : (mode === 'hungry' ? 1.6 : 1.75);
      cfg.action = { kind: 'greet', mode, t: 0, dur, stage: 0 };
    }
  }

  // 点击左侧小头像时的轻快互动，小鱼开心地轻蹦吐一串泡，乌鸦歪头冒小爱心。
  function pokeAvatar(key) {
    const cfg = cards[key];
    const c = cfg.who();
    if (!c || c.inBed()) return;
    cfg.action = { kind: 'poke', mode: 'poke', t: 0, dur: 1.15, stage: 0 };
    const teary = key === 'fish' && ((Nest.feed ? Nest.feed.value(c) : 80) < 45 || c.crying);
    if (key === 'fish' && !teary) spawnFx(cfg, 'bubble', 18, 12, 0.9, false, 0);
    else if (key === 'crow') spawnFx(cfg, 'heart');
  }

  for (const [key, cfg] of Object.entries(cards)) {
    if (!cfg.box) continue;
    cfg.box.addEventListener('click', () => pokeAvatar(key));
  }

  function pickPortraitFrame(cfg, c, feedVal, now) {
    const isFish = c === Nest.fish;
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
            if (a.t >= 0.34 && a.t < 0.62) dy = -1;
            else if (a.t >= 0.78 && a.t < 1.06) dy = -1;
            return { img, dx, dy };
          }
          if (a.t < 0.32) return { img: 'fish_delight', dx: 0, dy: 0 };
          if (a.t < 0.7) {
            const k = (a.t - 0.32) / 0.38;
            return { img: 'fish_happy', dx: k < 0.6 ? 1 : 0, dy: -Math.round(Math.sin(k * Math.PI) * 2) };
          }
          if (a.t >= 0.88 && a.t < 1.14) return { img: 'fish_happy', dx: 0, dy: -1 };
          return { img: 'fish_happy', dx: 0, dy: 0 };
        }
        if (a.mode === 'hungry') {
          if (a.t >= 0.25 && a.t < 1.25) return { img: 'crow_peck', dx: 1, dy: 0 };
          return { img: 'crow', dx: 0, dy: 0 };
        }
        if (a.t < 0.18) return { img: 'crow_preen', dx: 0, dy: 0 };
        if (a.t < 0.34) return { img: 'crow_preen2', dx: 0, dy: 0 };
        if (a.t < 0.46) return { img: 'crow_mid', dx: 0, dy: 0 };
        if (a.t < 0.72) return { img: 'crow', dx: 0, dy: a.t < 0.58 ? -1 : 0 };
        if (a.t < 0.88) return { img: 'crow_shut', dx: 0, dy: 0 };
        return { img: 'crow_soft', dx: 0, dy: 0 };
      }
      const p = a.t / a.dur;
      img = isFish ? 'fish_happy' : 'crow_tilt';
      if (isFish) dy = p < 0.25 ? -2 : p < 0.48 ? -1 : 0;
      else dy = p < 0.2 ? 1 : p < 0.55 ? -1 : 0;
      return { img, dx, dy };
    }

    if (c.inBed()) {
      img = c.shutName;
      dy = Math.sin(now * 2.1 + cfg.phase) > 0.55 ? 1 : 0;
      return { img, dx, dy };
    }

    if (c.state === 'act' && c.pose && c.pose.img === 'crow_snub') {
      return { img: 'crow_snub', dx: 0, dy: 0 };
    }

    const justAte = now - (c.ateAt || -999) < 8;
    if (justAte) {
      img = isFish ? 'fish_happy' : 'crow_happy';
      dy = Math.sin(now * 4.2 + cfg.phase) > 0.4 ? -1 : 0;
      return { img, dx, dy };
    }

    if (isFish && feedVal < 45) {
      img = 'fish_hungry';
      dy = Math.sin(now * 3.0 + cfg.phase) > 0.6 ? 1 : 0;
      return { img, dx, dy };
    }

    if (c.dozy()) {
      const cyc = (now + cfg.blinkOffset) % 3.0;
      img = cyc < 0.32 ? c.shutName : c.drowsyName;
      dy = Math.sin(now * 1.6 + cfg.phase) > 0.65 ? 1 : 0;
      return { img, dx, dy };
    }

    // 平时自然眨眼，小鱼轻微浮动，乌鸦偶尔歪头或低头看一眼。
    const blinkCyc = (now + cfg.blinkOffset) % cfg.blinkPeriod;
    if (blinkCyc < 0.14) {
      img = c.shutName;
    } else if (!isFish) {
      const glance = (now + 1.3) % 6.2;
      if (feedVal < 45 && glance < 0.8) img = 'crow_lean';
      else if (glance < 0.75) img = 'crow_tilt';
    }
    if (isFish) {
      dy = Math.sin(now * 2.6 + cfg.phase) > 0.45 ? -1 : 0;
    } else {
      dy = Math.sin(now * 1.8 + cfg.phase) > 0.72 ? -1 : 0;
    }
    return { img, dx, dy };
  }

  function stepFx(cfg, c, feedVal, dt) {
    if (cfg.action) {
      const a = cfg.action;
      a.t += dt;
      if (a.kind === 'greet') {
        if (c === Nest.fish) {
          if (a.mode === 'normal' && !c.crying) {
            const specs = [
              [0.5, 18, 12, false, 0],
              [0.74, 17, 11, true, 0],
              [0.98, 18, 12, false, 0],
            ];
            while (a.stage < specs.length && a.t >= specs[a.stage][0]) {
              const [, bx, by, big, drift] = specs[a.stage++];
              spawnFx(cfg, 'bubble', bx, by, 0.9, big, drift);
            }
          }
        } else if (a.mode === 'hungry' && a.stage === 0 && a.t >= 0.35) {
          a.stage = 1;
          spawnFx(cfg, 'dots', 14, 3, 0.95);
        }
      } else if (a.kind === 'poke' && c === Nest.fish && feedVal >= 45 && !c.crying) {
        const specs = [
          [0.24, 17, 11, true, 0],
          [0.48, 18, 12, false, 0],
        ];
        while (a.stage < specs.length && a.t >= specs[a.stage][0]) {
          const [, bx, by, big, drift] = specs[a.stage++];
          spawnFx(cfg, 'bubble', bx, by, 0.9, big, drift);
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
    } else if (c === Nest.fish && !cfg.action && feedVal >= 45 && !c.crying) {
      if (cfg.fxTimer >= 2.8) { cfg.fxTimer = 0; spawnFx(cfg, 'bubble', 18, 11, 0.9, true, 0); }
    } else if (cfg.fxTimer > 4) {
      cfg.fxTimer = 0;
    }
  }

  function drawMiniFx(g, fx) {
    const p = fx.age / fx.life;
    const x = Math.round(fx.x);
    const y = Math.round(fx.y - p * (fx.kind === 'bubble' ? 8.5 : 3.0));
    g.globalAlpha = Math.max(0, 1 - Math.max(0, (p - 0.65) / 0.35));
    if (fx.kind === 'heart') {
      Nest.drawRows(g, ['x.x', 'xxx', '.x.'], { x: '#F07A8E' }, x - 1, y);
    } else if (fx.kind === 'bubble') {
      const bx = x + Math.round(p * (fx.drift || 0));
      if (fx.big) Nest.drawRows(g, ['oo', 'oh'], { o: '#8CCBE6', h: '#E8F7FF' }, bx, y);
      else { g.fillStyle = '#CFEFFF'; g.fillRect(bx, y, 1, 1); }
    } else if (fx.kind === 'z') {
      Nest.drawRows(g, ['xx', '.x', 'xx'], { x: '#CEB89C' }, x, y);
    } else if (fx.kind === 'dots') {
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
    const ox = im.width === 18 ? 8 : Math.floor(im.width / 2);
    g.save();
    if (cfg.flip) {
      g.translate(ax * 2, 0);
      g.scale(-1, 1);
    }
    g.drawImage(im, ax - ox, topY);
    g.restore();
    Nest.hats?.drawOnBody?.(g, c, ax, topY, cfg.flip, frame.img);

    for (const fx of cfg.fx) drawMiniFx(g, fx);
  }

  function renderDomOne(cfg) {
    const c = cfg.who();
    if (!c) return 80;
    const feedVal = Nest.feed ? Nest.feed.value(c) : 80;
    const wakeVal = Nest.alert ? Nest.alert.value(c) : 90;
    const tag = creatureTag(c, feedVal);

    ui.setTag(cfg.tag, tag.text, tag.cls);

    const feedCls = feedVal < 45 ? 'alert' : '';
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
  Nest.hats?.onChange?.(() => { if (!panel.hidden) render(); });

  Nest.healthUi = { render, draw, pokeAvatar, greetOnOpen };
})();
