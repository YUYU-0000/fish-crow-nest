// 两只共用的身体，加上乌鸦和小鱼各自的走法和设定。
(() => {
  const { rnd, clamp } = Nest;
  const P = () => Nest.place;
  const hasPlace = (...k) => Nest.hasPlace(...k);

  // 蹦一下每一帧的离地高度，形态直接走逐帧像素图集不整体缩放。
  const HOP_LIFT = [0, 3, 7, 4, 0, 0];
  const HELD_TICK = 6 / 32;
  const GRAV = 260;
  const WATER = 'rgba(111,178,204,0.28)';
  let swimSeq = 0;

  // 泡在水里时借这块小画布盖一层水色。
  const tmp = document.createElement('canvas');
  tmp.width = tmp.height = 48;
  const tctx = tmp.getContext('2d');
  tctx.imageSmoothingEnabled = false;

  class Creature {
    constructor(o) {
      Object.assign(this, o);
      this.y = this.floor;
      this.face = 1;
      this.vx = this.vy = 0;
      this.sq = this.sqv = 0;
      this.wig = 0;
      this.then = null;
      this.night = Nest.alert.night();
      this.wake = 90;
      this.napCoolLeft = 0;
      this.napping = false;
      this.napTarget = 0;
      this.napId = 0;
      this.bouncing = false;
      this.task = 0;
      this.busy = null;
      this.pair = null;
      this.idle(rnd(0.5, 2));
    }

    get floor() { return P()[this.name].floor; }
    get xMin() { return P()[this.name].xMin; }
    get xMax() { return P()[this.name].xMax; }
    get nest() { return P().nest?.[this.name] || null; }

    setState(s) { this.state = s; this.t = 0; this.wig = 0; }

    // 记下正在弄哪几样东西，只有那几样被拿走时才打断。
    claim(...props) {
      const list = props.filter(Boolean);
      this.busy = list.length ? list : null;
    }
    busyWith(p) {
      return Array.isArray(this.busy) && this.busy.includes(p);
    }

    // 统一收尾当前占用，双人锁，嘴里叼的东西和回调。
    clearActive(isPickUp = false) {
      this.task++;
      this.then = null;
      this.busy = null;
      this.pair = null;
      this.crying = false;
      this.hatTilt = false;
      this.bouncing = false;
      Nest.emitDrop(this, isPickUp);
      this.carrying = null;
    }

    // 嘴部挂点坐标，供叼物模块共用。
    beakPos(dyOff = 8) {
      const lift = this.state === 'hop' ? this.y - this.box().y1 : 0;
      const p = this.state === 'act' ? this.pose : { dx: 0, dy: 0 };
      const reach = this.name === 'crow' ? 9 : 8;
      return { x: this.x + p.dx + this.face * reach, y: this.y + p.dy - lift - dyOff };
    }

    // 手头弄的东西被拿走时作废旧安排，松嘴冒问号。
    interrupt() {
      if (!['idle', 'walk', 'hop', 'jump', 'act'].includes(this.state)) return;
      this.clearActive(false);
      Nest.fx.question(this.x + 2 * this.face, this.y - this.img.height - 6);
      if (this.y < this.floor - 1) this.jumpTo(this.x, this.floor, 0.35, 4, () => this.idle());
      else this.idle(Nest.rnd(0.8, 1.5));
    }

    // 任务编号保护，中途被打断则回调自动失效。
    guard(fn) {
      const task = this.task;
      const g = (...a) => (this.task === task ? fn(...a) : undefined);
      g.alive = () => this.task === task;
      return g;
    }

    asleep() { return this.state === 'sleep'; }
    inBed() { return this.state === 'sleep' || this.state === 'settle'; }
    asleepInNest() { return this.asleep() && !this.floorBed; }
    canCarry(item = null) { return !this.carrying || (item && this.carrying === item); }
    isFree() { return ['idle', 'walk', 'hop'].includes(this.state) && !this.carrying && !this.pair; }
    sitDown(sec) { this.setState('sit'); this.sitFor = sec; }

    idle(wait) {
      this.busy = null;
      this.pair = null;
      this.setState('idle');
      this.y = this.floor;
      this.wait = wait ?? rnd(this.restMin, this.restMax);
    }

    // 拿主意和窝里的活动。
    think() {
      if (!Nest.life.decide(this)) this.wander();
    }
    wander() {
      const hasVis = !!Nest.visitors?.stayZone?.();
      const blocked = (x) => hasVis && !!Nest.visitors?.isBlockedX?.(x);
      const bad = (x) => Math.abs(x - this.x) < 15 || blocked(x);
      let tx = rnd(this.xMin, this.xMax);
      for (let i = 0; i < 10 && bad(tx); i++) tx = rnd(this.xMin, this.xMax);
      if (blocked(tx)) {
        const ax = Nest.visitors?.avoidX?.(this, tx);
        if (ax !== null && ax !== undefined) tx = ax;
      }
      this.goTo(tx);
    }
    intoNest(then) {
      const n = this.nest;
      if (!n) return this.idle();
      this.goTo(n.approach, () => {
        const o = Nest.other(this);
        if (P().nest?.crowOuter && o.inNest()) Nest.room.resolveSleepOrder(this);
        const order = P().nest?.crowOuter && o.inNest() ? Nest.room.sleepOrder : 'fishOuter';
        const sl = Nest.room.nestSlot(this, order) || n;
        this.jumpTo(sl.x, sl.y, 0.5, n.h, () => {
          if (P().nest?.crowOuter && o.inNest()) Nest.room.syncTentSleepPos();
          then();
        }, true);
      });
    }
    outOfNest(then = () => this.idle()) {
      const n = this.nest;
      if (!n) return then();
      this.jumpTo(n.approach, this.floor, 0.45, 10, then);
      Nest.room.syncTentSleepPos();
    }
    goToBed() {
      if (!hasPlace('nest')) { this.floorBed = true; return this.settle(); }
      this.intoNest(() => this.settle());
    }
    goNap(target) { Nest.life.beginNap(this, target); this.goToBed(); }
    goSit(sec) { if (!hasPlace('nest')) return this.idle(); this.intoNest(() => this.sitDown(sec)); }
    goBounce(n) { if (!hasPlace('nest')) return this.idle(); this.bouncing = true; this.intoNest(() => this.bounce(n)); }
    bounce(n) {
      if (n <= 0) {
        if (this.bouncing) {
          this.bouncing = false;
          Nest.spendEnergy?.(this, 1);
        }
        return this.outOfNest();
      }
      const k = this.nest;
      this.jumpTo(k.x, k.y, 0.4, 8, () => { this.sqv += 10; this.bounce(n - 1); }, true);
    }
    updateSit(dt) {
      this.t += dt;
      if (Nest.life.sleepy(this)) return this.settle();
      this.face = Math.floor(this.t / 1.2) % 2 ? -this.nest.face : this.nest.face;
      if (this.t > this.sitFor) this.outOfNest();
    }

    // 地上走和蹦，半空换目标时保留当前腾空弧线不往下掉。
    goTo(tx, then = null) {
      if (!Number.isFinite(tx)) return this.idle();
      this.tx = tx;
      this.then = then;
      if (Math.abs(tx - this.x) < 1) {
        if (this.state === 'hop' && this.hopLift() > 0) { this.tx = this.x; return; }
        return this.arrive();
      }
      this.face = tx > this.x ? 1 : -1;
      const gait = this.chooseGait(Math.abs(tx - this.x));
      if (this.state === 'hop' && gait === 'hop' && this.hopLift() > 0) return;
      this.setState(gait);
    }
    reached() { return (this.x - this.tx) * this.face >= 0; }
    arrive() {
      const next = this.then;
      this.then = null;
      if (next) next(); else this.idle();
    }

    // 困着时步子慢，蹦得矮，换困眼。
    dozy() { return this.night.pulled || Nest.alert.dozy(this); }
    pace() { return this.dozy() ? 0.55 : 1; }
    hopStep() { return this.hop.step / this.pace(); }
    hopFrame() { return this.hop.seq[Math.floor(this.t / this.hopStep()) % this.hop.seq.length]; }
    hopLift() { return HOP_LIFT[this.hopFrame()] * (this.dozy() ? 0.6 : 1); }
    updateHop(dt) {
      this.t += dt;
      if (this.hopLift() > 0) this.x += this.face * this.hop.speed * this.pace() * dt;
      if (!this.reached()) return;
      this.x = this.tx;
      if (this.hopLift() === 0) this.arrive();
    }

    // 跳到某个落点，进出鱼缸和上下窝都走这里。
    jumpTo(tx, ty, dur, h, then, toNest = false) {
      const fromNest = this.inNest();
      this.setState('jump');
      this.jump = { fx: this.x, fy: this.y, tx, ty, dur, h, then, toNest, fromNest };
      this.face = tx > this.x ? 1 : tx < this.x ? -1 : this.face;
    }
    updateJump(dt) {
      const j = this.jump;
      this.t += dt;
      const k = Math.min(1, this.t / j.dur);
      this.x = j.fx + (j.tx - j.fx) * k;
      this.y = j.fy + (j.ty - j.fy) * k - Math.sin(k * Math.PI) * j.h;
      if (k < 1) return;
      this.sqv += 6;
      if (j.ty >= this.floor - 1) Nest.fx.dust(this.x, this.floor, 4);
      j.then();
    }

    // 被拎起和丢出去。
    pickUp() {
      this.setState('held');
      this.clearActive(true);
      Nest.life.pickedUp(this);
      Nest.acts.dropBlanket(this, true);
      this.heldKind = Math.floor(Math.random() * this.held.counts.length);
    }
    throwAt(x, yTop, vx, vy) {
      Nest.life.thrown(this, Math.hypot(vx, vy));
      this.setState('fall');
      this.x = x;
      this.y = yTop + this.img.height;
      this.vx = vx; this.vy = vy;
      if (Math.abs(vx) > 5) this.face = Math.sign(vx);
    }
    updateFall(dt) {
      this.vy += GRAV * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= 0.998;
      if (Nest.inBowl(this.x, this.y - 4) && this.vy > 0) return this.dunk(2.2, true);
      if (this.vy > 0 && Nest.inNestCatch(this.x, this.y - this.vy * dt, this.y)) return this.caught();
      const bnd = P().bounds;
      if (this.x < bnd.xMin || this.x > bnd.xMax) {
        this.x = clamp(this.x, bnd.xMin, bnd.xMax);
        this.sqv += Math.min(4, Math.abs(this.vx) / 120);
        if (Math.abs(this.vx) > 60) Nest.alert.jolt(this);
        this.vx = -this.vx * 0.6;
      }
      if (this.y - this.img.height < bnd.ceil && this.vy < 0) {
        this.y = bnd.ceil + this.img.height;
        this.sqv += Math.min(4, -this.vy / 120);
        if (-this.vy > 60) Nest.alert.jolt(this);
        this.vy = -this.vy * 0.5;
      }
      if (this.y >= this.floor) {
        this.y = this.floor;
        if (this.vy > 45) {
          this.sqv += Math.min(11, this.vy / 22);
          Nest.fx.dust(this.x, this.y, Math.min(8, Math.round(this.vy / 30)));
          this.vy = -this.vy * 0.55;
          this.vx *= 0.8;
        } else {
          this.vx = this.vy = 0;
          if (this.xMin > bnd.xMin + 10 && this.x < this.xMin) {
            this.goTo(this.xMin, () => this.idle(this.night.pulled ? 0.3 : undefined));
          } else {
            this.idle(this.night.pulled ? 0.3 : undefined);
          }
        }
      }
    }

    // 编排好的小段动作，演完没交代下一步就回去发呆。
    play(a) {
      this.setState('act');
      this.act = a;
      this.pose = { img: null, dx: 0, dy: 0, q: 0, noShadow: false, ...a.pose };
    }
    updateAct(dt) {
      this.t += dt;
      this.act.step(this.t, dt, this);
      if (this.t < this.act.dur) return;
      const a = this.act;
      this.act = null;
      a.done(this);
      if (this.state === 'act' && !this.act) this.idle();
    }

    caught() {
      this.vx = 0;
      this.sqv += Math.min(5, this.vy / 40);
      this.vy = 0;
      this.y = this.nest.y;
      const nc = P().nest.catch;
      this.x = clamp(this.x, nc.landX0, nc.landX1);
      const o = Nest.other(this);
      if (P().nest?.crowOuter && o.inNest()) Nest.room.resolveSleepOrder(this);
      Nest.wake.landedInNest(this);
      Nest.acts.seq(this, [{ d: 0.45 }], { nest: true }, () => {
        const sl = Nest.room.nestSlot(this, P().nest?.crowOuter && o.inNest() ? Nest.room.sleepOrder : 'fishOuter') || this.nest;
        this.jumpTo(sl.x, sl.y, 0.3, 3, () => {
          if (P().nest?.crowOuter && o.inNest()) Nest.room.syncTentSleepPos();
          Nest.acts.inNestChoice(this);
        }, true);
      });
    }

    // 缸沿和鱼缸里。
    onRim(then) {
      const b = Nest.BOWL;
      if (!b) return this.idle();
      this.goTo(b.rimApproachX, () => this.jumpTo(b.rim.x, b.rim.y, 0.5, 12, then));
    }
    offRim() {
      const b = Nest.BOWL;
      if (!b) return this.idle();
      this.jumpTo(b.offRimX, this.floor, 0.5, 10, () => this.idle());
    }

    dunk(swim, thrown = false) {
      const b = Nest.BOWL;
      if (!b) return this.idle();
      Nest.fx.splash(this.x, b.y - b.r + 3, 14);
      this.sqv += 5;
      this.y = b.y + 6;
      if (thrown) Nest.alert.splash(this);
      this.setState(this.bowl.flail ? 'flail' : 'swim');
      this.swimFor = swim;
      this.swimId = ++swimSeq;
      Nest.acts.maybeBowlDuo();
    }
    updateWater(dt) {
      const b = Nest.BOWL;
      if (!b) return this.leaveBowl(0);
      this.t += dt;
      if (this.state === 'swim') {
        const tx = b.x + Math.sin(this.t * 1.6) * 2.5;
        const ty = b.y + 6 + Math.sin(this.t * 3.1) * 1.2;
        this.x += (tx - this.x) * Math.min(1, dt * 8);
        this.y += (ty - this.y) * Math.min(1, dt * 8);
        this.face = Math.cos(this.t * 1.6) < 0 ? -1 : 1;
        if (Math.random() < 0.06 * dt * 32) Nest.fx.bubble(this.x + this.face * 6, this.y - 6);
        if (this.t > this.swimFor) this.leaveBowl(8);
      } else {
        this.wig = Math.round(Math.sin(this.t * 22));
        this.face = Math.floor(this.t * 2) % 2 ? -1 : 1;
        this.y = b.y + 5 + Math.sin(this.t * 9);
        if (Math.random() < 0.35 * dt * 32) Nest.fx.splash(this.x, b.y - b.r + 2, 1);
        if (this.t > 1.4) this.leaveBowl(10);
      }
    }
    dunkOut(angry = false) { this.angryShake = angry; this.leaveBowl(10); }
    leaveBowl(n) {
      const b = Nest.BOWL;
      if (b && n > 0) Nest.fx.splash(this.x, b.y - b.r + 3, n);
      Nest.shineActs.outOfBowl(this);
      const landX = b ? this.bowl.outX : clamp(this.x, this.xMin, this.xMax);
      this.jumpTo(landX, this.floor, 0.55, 16, () => {
        Nest.shineActs.landed(this);
        if (this.bowl.flail) this.shake(); else this.idle();
      });
    }
    shake() {
      this.setState('shake');
      if (this.angryShake) {
        if (Nest.BOWL) this.face = this.x > Nest.BOWL.x ? 1 : -1;
        Nest.fx.angry(this.x + 3, this.y - 19);
        this.angryShake = false;
      }
    }
    updateShake(dt) {
      this.t += dt;
      if (this.t < 1) {
        this.wig = Math.round(Math.sin(this.t * 30));
        if (Math.random() < 0.5 * dt * 32) Nest.fx.drop(this.x, this.y - 8);
      } else {
        this.sqv += 4;
        this.idle();
      }
    }

    // 睡窝和醒来。
    settle() {
      this.setState('settle');
      const o = this === Nest.crow ? Nest.fish : Nest.crow;
      if (this.nest && !this.floorBed) {
        if (P().nest?.crowOuter && o.inNest()) {
          Nest.room.resolveSleepOrder(this);
          Nest.room.syncTentSleepPos();
        }
        this.face = this.nest.face;
      }
      if (o.asleep()) Nest.fx.heart(this.x - 2, this.y - 16);
    }
    updateSleep(dt) {
      this.t += dt;
      if (this.state === 'settle' && this.t > 0.8) {
        this.setState('sleep');
        Nest.life.fellAsleep(this);
      }
      if (this.state === 'sleep') {
        this.sq = !this.floorBed && P().nest?.frontMask ? 0 : Math.sin(this.t * 2.2) * 0.06;
        this.sleepExtras?.(dt);
        Nest.life.tick(this);
        if (this.state !== 'sleep') return;
      }
      if (!Nest.life.sleepy(this)) {
        this.sq = 0;
        this.sleepImg = null;
        Nest.acts.dropBlanket(this);
        if (this.floorBed) { this.floorBed = false; Nest.alert.wokeUp(this); return Nest.acts.stretch(this); }
        const nap = !!this.napping;
        if (nap) Nest.life.endedNap(this);
        else Nest.alert.wokeUp(this);
        this.outOfNest(nap ? undefined : () => Nest.acts.stretch(this));
      }
    }
    inNest() {
      if (['settle', 'sleep', 'sit'].includes(this.state)) return !this.floorBed;
      if (this.state === 'act') return !!this.pose.nest;
      return this.state === 'jump' && this.jump.toNest && (this.jump.fromNest || this.t > this.jump.dur * 0.55);
    }

    // 每帧更新。
    update(dt) {
      if (this.state !== 'sleep') this.updateSquash(dt);
      switch (this.state) {
        case 'idle':
          this.wait -= dt;
          if (!this.pair && !this.carrying && !this.busy && !Nest.visitors?.holdsCreature?.(this) && !Nest.visitors?.isPrepping?.()) {
            const ax = Nest.visitors?.avoidX?.(this);
            if (ax !== null && ax !== undefined) { this.goTo(ax); break; }
          }
          if (this.wait <= 0) this.think();
          break;
        case 'hop': this.updateHop(dt); break;
        case 'jump': this.updateJump(dt); break;
        case 'held': this.t += dt; break;
        case 'fall': this.updateFall(dt); break;
        case 'swim': case 'flail': this.updateWater(dt); break;
        case 'shake': this.updateShake(dt); break;
        case 'settle': case 'sleep': this.updateSleep(dt); break;
        case 'sit': this.updateSit(dt); break;
        case 'act': this.updateAct(dt); break;
        default: this.updateGait(dt);
      }
    }
    updateSquash(dt) {
      Nest.stepSpring(this, dt, -0.35, 0.45);
    }

    // 鼠标点中范围。
    get imgName() {
      if (this.state === 'act' && this.pose.img) return this.pose.img;
      if (this.state === 'sleep') return this.sleepImg || this.shutName;
      return this.dozy() ? this.drowsyName : this.spriteName;
    }
    get img() {
      return Nest.img[this.imgName];
    }
    box() {
      const s = this.img;
      const lift = this.state === 'hop' ? this.hopLift() : 0;
      const bottom = this.y - lift;
      return { x0: this.x - s.width / 2, x1: this.x + s.width / 2, y0: bottom - s.height, y1: bottom };
    }
    hit(px, py) {
      if (this.state === 'held') return false;
      const b = this.box();
      return px >= b.x0 - 1 && px <= b.x1 + 1 && py >= b.y0 - 1 && py <= b.y1 + 1;
    }
    center() { const b = this.box(); return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }; }

    // 绘制身体和影子。
    onFloor() {
      if (this.state === 'act') return !!this.pose.floor;
      if (this.state === 'sleep') return !!this.floorBed;
      return ['idle', 'walk', 'hop', 'fall', 'shake'].includes(this.state) ||
        (this.state === 'jump' && this.jump.ty >= this.floor - 1);
    }
    blit(ctx, im, sx0, sy0, w, h, ax, ay, ox, oy, scaleX, scaleY, flip, cacheKey = null, rowAt = 0.62, colAt = 0.45) {
      const dw = Math.max(3, Math.round(w * scaleX)), dh = Math.max(3, Math.round(h * scaleY));
      const left = Math.round(ax - ox * dw / w), top = Math.round(ay - oy * dh / h);
      ctx.save();
      if (flip) { ctx.translate(Math.round(ax) * 2, 0); ctx.scale(-1, 1); }
      if (dw === w && dh === h) {
        ctx.drawImage(im, sx0, sy0, w, h, left, top, w, h);
      } else {
        const sqIm = Nest.squash(im, dw, dh, cacheKey, sx0, sy0, w, h, rowAt, colAt);
        ctx.drawImage(sqIm, left, top);
      }
      ctx.restore();
    }
    groundY() { return this.state === 'act' && this.pose.roam ? Math.round(this.y) : this.floor; }
    inWater() { return this.state === 'swim' || this.state === 'flail' || (this.state === 'act' && this.pose.water); }
    drawBlushDot(ctx, ax, topY, flip) {
      const rx = Math.round(ax);
      const bx = this.name === 'crow' ? 2 : -3;
      const by = 5;
      ctx.save();
      if (flip) { ctx.translate(rx * 2, 0); ctx.scale(-1, 1); }
      ctx.fillStyle = '#F07A8E';
      ctx.fillRect(rx + bx, Math.round(topY) + by, 1, 1);
      ctx.restore();
    }
    drawBody(ctx, lift, scaleX, scaleY, skipHat = false) {
      const name = this.imgName;
      const s = Nest.img[name];
      const flip = this.face !== this.nativeFace;
      const pose = this.state === 'act' ? this.pose : null;
      const ax = this.x + this.wig + (pose ? pose.dx : 0), ay = this.y - lift + (pose ? pose.dy : 0);
      const ox = pose && pose.img === 'crow_wings_shut' ? 10 : pose && pose.img === 'crow_puff' ? 9 : 8;
      if (pose && pose.q && !this.inWater()) {
        ctx.save();
        ctx.translate(Math.round(ax), Math.round(ay - s.height / 2));
        ctx.rotate(pose.q * Math.PI / 2 * this.face);
        if (flip) ctx.scale(-1, 1);
        const dw = Math.max(1, Math.round(s.width * scaleX)), dh = Math.max(1, Math.round(s.height * scaleY));
        const sqIm = Nest.squash(s, dw, dh, name);
        ctx.drawImage(sqIm, -Math.round(sqIm.width / 2), -Math.round(sqIm.height / 2));
        return ctx.restore();
      }
      const dh = Math.max(3, Math.round(s.height * scaleY));
      const topY = Math.round(ay - dh);
      if (!this.inWater()) {
        this.blit(ctx, s, 0, 0, s.width, s.height, ax, ay, ox, s.height, scaleX, scaleY, flip, name);
        if (pose && pose.blush) this.drawBlushDot(ctx, ax, topY, flip);
        if (!skipHat) Nest.hats?.drawOnBody(ctx, this, ax, topY, flip, name);
        return;
      }
      tctx.clearRect(0, 0, 48, 48);
      const bx0 = Math.round(ax) - 24, oy = Math.round(ay) - 40;
      this.blit(tctx, s, 0, 0, s.width, s.height, ax - bx0, ay - oy, s.width / 2, s.height, scaleX, scaleY, flip, name);
      if (pose && pose.blush) this.drawBlushDot(tctx, ax - bx0, topY - oy, flip);
      Nest.hats?.drawOnBody(tctx, this, ax - bx0, topY - oy, flip, name);
      const b = Nest.BOWL;
      if (b) {
        tctx.save();
        tctx.globalCompositeOperation = 'source-atop';
        tctx.beginPath();
        tctx.arc(b.x - bx0 + 0.5, b.y - oy + 0.5, b.r - 1, 0, Math.PI * 2);
        tctx.clip();
        tctx.fillStyle = WATER;
        tctx.fillRect(0, b.y - 6 - oy, 48, 48);
        tctx.restore();
      }
      ctx.drawImage(tmp, bx0, oy);
    }
    drawHeld(ctx) {
      const sec = this.t;
      const frame = Math.floor(sec / HELD_TICK) % this.held.counts[this.heldKind];
      const lively = this.held.lively.includes(this.heldKind);
      const sq = -0.3 * Math.exp(-sec * 5) * Math.cos(sec * 15);
      const wig = Math.round(Math.sin(sec * (lively ? 22 : 6)));
      const flip = lively && Math.floor(sec * 2) % 2 === 1;
      this.blit(ctx, Nest.img[this.held.sheet], frame * 32, this.heldKind * 32, 32, 32,
        Nest.hand.x + wig, Nest.hand.y, 16, 7, (1 + sq * 0.8) * 0.94, (1 - sq) * 1.08, flip,
        `${this.held.sheet}_${frame}_${this.heldKind}`, this.name === 'fish' ? 0.5 : 0.56, 0.5);
      Nest.hats?.drawOnHeld(ctx, this, Nest.hand.x + wig, Nest.hand.y, this.heldKind, flip);
    }
    shadowLift() {
      if (this.state === 'hop') return this.hopLift();
      if (this.state === 'act') {
        const dy = this.pose.dy || 0;
        const base = this.pose.roam ? 0 : Math.max(0, this.floor - this.y);
        return Math.max(0, -dy + base);
      }
      if (this.state === 'jump' || this.state === 'fall') return Math.max(0, this.floor - this.y);
      return 0;
    }
    drawShadow(ctx) {
      if (!this.onFloor() || (this.state === 'act' && this.pose.noShadow)) return;
      const lift = this.shadowLift();
      const half = Math.max(2, Math.round(5 - lift * 0.18));
      const sx = Math.round(this.x + (this.state === 'act' ? this.pose.dx : 0));
      ctx.fillStyle = `rgba(0,0,0,${Math.max(0.14, 0.28 - lift * 0.006).toFixed(3)})`;
      ctx.fillRect(sx - half, this.groundY(), half * 2, 1);
    }
    drawHop(ctx) {
      const hs = this.hopSheet;
      const frame = this.hopFrame();
      const im = Nest.img[this.dozy() ? hs.drowsy : hs.normal];
      const flip = this.face !== this.nativeFace;
      const ax = this.x + this.wig, ay = this.y - this.hopLift();
      this.blit(ctx, im, frame * hs.cw, 0, hs.cw, hs.ch, ax, ay, hs.ox, hs.ch, 1, 1, flip);
      Nest.hats?.drawOnHop(ctx, this, ax, Math.round(ay - hs.ch), frame, flip);
    }
    drawHat(ctx) {
      if (!this.hat || this.state === 'held' || this.state === 'hop' || this.state === 'walk') return;
      const pose = this.state === 'act' ? this.pose : null;
      if (pose && pose.q) return;
      const name = this.imgName;
      const s = Nest.img[name];
      const flip = this.face !== this.nativeFace;
      const ax = this.x + this.wig + (pose ? pose.dx : 0), ay = this.y + (pose ? pose.dy : 0);
      const st = this.state === 'fall' ? Math.min(0.22, Math.abs(this.vy) / 1100) : 0;
      const dh = Math.max(3, Math.round(s.height * (1 - this.sq + st)));
      Nest.hats?.drawOnBody(ctx, this, ax, Math.round(ay - dh), flip, name);
    }
    draw(ctx, skipHat = false) {
      if (this.state === 'held') return this.drawHeld(ctx);
      if (this.state === 'hop') return this.drawHop(ctx);
      if (this.state === 'walk') return this.drawGait(ctx);
      const st = this.state === 'fall' ? Math.min(0.22, Math.abs(this.vy) / 1100) : 0;
      this.drawBody(ctx, 0, 1 + this.sq * 0.8 - st * 0.5, 1 - this.sq + st, skipHat);
    }

    chooseGait() { return 'hop'; }
    updateGait() {}
    drawGait(ctx) { this.drawBody(ctx, 0, 1, 1); }
  }

  // 乌鸦，近处摇摆慢走，远处双脚蹦着赶路。
  const CROW_LEAN = [-2, -1, 0, 1, 2, 1, 0, -1];
  const CROW_FEET = [0, 1, 1, 0, 0, 2, 2, 0];
  const CROW_LIFT = [0, 1, 1, 0, 0, 1, 1, 0];
  const CW = 20, CH = 15, FEET_ROW = 13, CROW_STEP = 0.11, CROW_SPEED = 12, CROW_HURRY = 45;

  class Crow extends Creature {
    sleepExtras(dt) {
      if (Math.random() < 0.02 * dt * 32) Nest.fx.z(this.x + 4, this.y - 16);
      this.heartT = (this.heartT || 0) + dt;
      if (this.heartT > 2.5) { this.heartT = 0; Nest.fx.heart(this.x - 8, this.y - 15); }
    }
    chooseGait(dist) { return dist > CROW_HURRY ? 'hop' : 'walk'; }
    updateGait(dt) {
      this.t += dt;
      this.x += this.face * CROW_SPEED * this.pace() * dt;
      if (this.reached()) { this.x = this.tx; this.arrive(); }
    }
    drawGait(ctx) {
      if (this.state !== 'walk') return this.drawBody(ctx, 0, 1, 1);
      const k = Math.floor(this.t * this.pace() / CROW_STEP) % 8;
      const x = Math.round(this.x);
      const top = this.floor - FEET_ROW - 1 - CROW_LIFT[k];
      const leanIdx = CROW_LEAN[k] + 2;
      const flip = this.face !== this.nativeFace;
      this.blit(ctx, Nest.img[this.dozy() ? 'crow_walk_drowsy' : 'crow_walk'], leanIdx * CW, CROW_FEET[k] * CH, CW, CH,
        x, top, CW / 2, 0, 1, 1, flip);
      Nest.hats?.drawOnWalk(ctx, this, x, top, leanIdx, flip);
    }
  }

  // 小鱼，一路蹦着走，偶尔跳进鱼缸游一会儿。
  const SWIM_CHANCE = 0.2;
  class Fish extends Creature {
    wander() {
      if (hasPlace('bowl') && Math.random() < SWIM_CHANCE) {
        const b = Nest.BOWL;
        return this.goTo(b.enterX, () => this.jumpTo(b.x, b.y + 6, 0.5, 14, () => this.dunk(rnd(5, 12))));
      }
      super.wander();
    }
  }

  Nest.Creature = Creature;
  Nest.spawnCreatures = () => {
    const pl = P();
    Nest.crow = new Crow({
      name: 'crow', spriteName: 'crow', shutName: 'crow_shut', drowsyName: 'crow_drowsy', nativeFace: 1,
      x: pl.crow.x, restMin: 1.5, restMax: 5,
      hop: { seq: [0, 0, 1, 2, 2, 3, 4, 5, 5], step: 0.085, speed: 30 },
      hopSheet: { normal: 'crow_hop', drowsy: 'crow_hop_drowsy', cw: 20, ch: 16, ox: 10 },
      held: { sheet: 'held_crow', counts: [40, 12, 4, 12, 4], lively: [0, 2, 4] },
      bowl: { flail: true, get outX() { return P().bowl.outX.crow; } },
    });
    Nest.fish = new Fish({
      name: 'fish', spriteName: 'fish', shutName: 'fish_shut', drowsyName: 'fish_drowsy', nativeFace: -1,
      x: pl.fish.x, restMin: 1, restMax: 4,
      hop: { seq: [0, 0, 1, 2, 2, 3, 4, 5, 5, 5], step: 0.09, speed: 22 },
      hopSheet: { normal: 'fish_hop', drowsy: 'fish_hop_drowsy', cw: 20, ch: 14, ox: 10 },
      held: { sheet: 'held_fish', counts: [4, 6, 12, 8, 12], lively: [0, 1] },
      bowl: { flail: false, get outX() { return P().bowl.outX.fish; } },
    });
    Nest.creatures = [Nest.crow, Nest.fish];
    Nest.hats?.load?.();
  };
})();
