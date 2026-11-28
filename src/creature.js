// 小鱼和乌鸦共用的身体
// 会的：走（各自走法）、蹦着走、跳到某处、被拎着、被丢出去落地弹、进鱼缸、睡窝和在窝里坐坐蹦蹦，
// 还有照着编排演一小段（play，具体的戏在 acts.js、reactions.js、meet.js）
// 什么时候睡、两只怎么互相跟着归 life.js，醒到什么程度归 alert.js
// 数值照 art/NOTES.md 和 art/ 里的定稿脚本（held_anim、throw、bowl、sleep）
(() => {
  const W = 120;
  const { rnd } = Nest;

  // 蹦一下：(横向缩放, 纵向缩放, 离地高度)：蹲、拉长起跳、最高、下落拉长、落地压扁、回弹
  const HOP = [[1.2, 0.8, 0], [0.9, 1.15, 3], [1, 1, 7], [0.92, 1.1, 4], [1.25, 0.75, 0], [1.05, 0.95, 0]];
  const HELD_TICK = 6 / 32;   // 拎着的动画每格秒数
  const GRAV = 260;
  const X_MIN = 8, X_MAX = W - 8;
  const WATER = 'rgba(111,178,204,0.28)';

  // 一块小画布，用来给泡在水里的身子上一层水色
  const tmp = document.createElement('canvas');
  tmp.width = tmp.height = 48;
  const tctx = tmp.getContext('2d');
  tctx.imageSmoothingEnabled = false;

  class Creature {
    constructor(o) {
      Object.assign(this, o);
      this.y = this.floor;      // 脚底所在行，什么状态都用它
      this.face = 1;            // 1 朝右，-1 朝左
      this.vx = this.vy = 0;
      this.sq = this.sqv = 0;   // 压扁弹簧
      this.wig = 0;             // 抖动的横向偏移
      this.then = null;         // 走到地方以后要做的事
      this.night = Nest.alert.night();   // 今晚的小本子：半夜醒着、清醒值、攒的烦……（alert.js），白天一到换新
      this.task = 0;            // 现在这件事的编号：被你拎起来就换一个，之前排好的"过一会儿再做"都作废（guard、Nest.after）
      this.idle(rnd(0.5, 2));
    }

    setState(s) { this.state = s; this.t = 0; this.wig = 0; }
    // 被打断：你把它正在弄的东西拿走了（props.js），这件事就算了：之前排好的都作废，嘴里叼的掉下去，
    // 冒个问号；站在桌上、架上的先跳回地上再发呆。busy 是它在忙什么（'props' 在弄罐子盖子绿植），发呆时清掉
    interrupt() {
      if (!['idle', 'walk', 'hop', 'jump', 'act'].includes(this.state)) return;
      this.task++;
      this.then = null;
      Nest.props.dropFrom(this);
      Nest.fx.question(this.x + 2 * this.face, this.y - this.img.height - 6);
      if (this.y < this.floor - 1) this.jumpTo(this.x, this.floor, 0.35, 4, () => this.idle());
      else this.idle(Nest.rnd(0.8, 1.5));
    }
    // 包一层：到时候还是同一件事才做，中间被拎起来过就不做了；alive() 问还算不算数
    guard(fn) {
      const task = this.task;
      const g = (...a) => (this.task === task ? fn(...a) : undefined);
      g.alive = () => this.task === task;
      return g;
    }
    // 睡着了（窝里或地毯上）；inBed：睡着或者正在躺下去
    asleep() { return this.state === 'sleep'; }
    inBed() { return this.state === 'sleep' || this.state === 'settle'; }
    asleepInNest() { return this.asleep() && !this.floorBed; }
    // 闲着（发呆、走路、蹦着走）才能被叫去干别的
    isFree() { return ['idle', 'walk', 'hop'].includes(this.state) && !this.carrying; }   // 嘴里叼着罐子的在忙（props.js）
    // 在窝里坐下歇几秒，歇够了自己跳下来（updateSit）
    sitDown(sec) { this.setState('sit'); this.sitFor = sec; }
    idle(wait) {
      this.busy = null;                                 // 手头的事做完了（busy 见 interrupt）
      this.setState('idle');
      this.y = this.floor;
      this.wait = wait ?? rnd(this.restMin, this.restMax);
    }

    // ---------- 拿主意 ----------
    think() {
      if (!Nest.life.decide(this)) this.wander();
    }
    wander() {
      let tx = rnd(this.xMin, this.xMax);
      for (let i = 0; i < 10 && Math.abs(tx - this.x) < 15; i++) tx = rnd(this.xMin, this.xMax);   // 别挑脚边，试几次就够
      this.goTo(tx);
    }
    // 走到窝边跳进去，进去以后做 then
    intoNest(then) {
      const n = this.nest;
      this.goTo(n.approach, () => this.jumpTo(n.x, n.y, 0.5, n.h, then, true));
    }
    outOfNest(then = () => this.idle()) {
      this.jumpTo(this.nest.approach, this.floor, 0.45, 10, then);
    }
    goToBed() { this.intoNest(() => this.settle()); }
    goNap(sec) { this.napUntil = Nest.clock + sec; this.goToBed(); }
    goSit(sec) { this.intoNest(() => this.sitDown(sec)); }
    goBounce(n) { this.intoNest(() => this.bounce(n)); }
    // 在窝上蹦：窝软，落下去压得更扁
    bounce(n) {
      if (n <= 0) return this.outOfNest();
      const k = this.nest;
      this.jumpTo(k.x, k.y, 0.4, 8, () => { this.sqv += 10; this.bounce(n - 1); }, true);
    }
    // 坐在窝里左右看看
    updateSit(dt) {
      this.t += dt;
      if (Nest.life.sleepy(this)) return this.settle();
      this.face = Math.floor(this.t / 1.2) % 2 ? -this.nest.face : this.nest.face;
      if (this.t > this.sitFor) this.outOfNest();
    }

    // ---------- 地上走 ----------
    goTo(tx, then = null) {
      this.tx = tx;
      this.then = then;
      if (Math.abs(tx - this.x) < 1) return this.arrive();
      this.face = tx > this.x ? 1 : -1;
      this.setState(this.chooseGait(Math.abs(tx - this.x)));
    }
    reached() { return (this.x - this.tx) * this.face >= 0; }
    arrive() {
      const next = this.then;
      this.then = null;
      if (next) next(); else this.idle();
    }

    // 困着的时候走得慢、蹦得矮、换困眼（半夜醒着又困、刚被拽下来还迷糊、早上刚睡醒，alert.js 的 dozy）
    dozy() { return this.night.pulled || Nest.alert.dozy(this); }
    pace() { return this.dozy() ? 0.55 : 1; }
    hopStep() { return this.hop.step / this.pace(); }
    hopFrame() { return this.hop.seq[Math.floor(this.t / this.hopStep()) % this.hop.seq.length]; }
    hopLift() { return HOP[this.hopFrame()][2] * (this.dozy() ? 0.6 : 1); }
    updateHop(dt) {
      this.t += dt;
      if (this.hopLift() > 0) this.x += this.face * this.hop.speed * this.pace() * dt;   // 离地时才往前
      if (!this.reached()) return;
      this.x = this.tx;
      if (Math.floor(this.t / this.hopStep()) % this.hop.seq.length === 0) this.arrive();  // 蹦完这一下再停
    }

    // ---------- 跳到某处（进出鱼缸、上下窝） ----------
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

    // ---------- 拎起、丢出 ----------
    pickUp() {
      this.task++;                                      // 被打断：之前排好的事都作废
      this.setState('held');
      this.then = null;
      this.napUntil = 0;
      Nest.life.pickedUp(this);                         // 睡觉时间被拽下来，落地以后迷糊一下（disturb.js 的 afterPull）
      Nest.shineActs.dropFrom(this);                    // 嘴里叼着亮片就掉地上
      Nest.props.dropFrom(this);                        // 叼着罐子就掉下去
      Nest.acts.dropBlanket(this, true);                // 垫子拽到一半就放回去，盖着的被子掀开
      this.heldKind = Math.floor(Math.random() * this.held.counts.length);
    }
    throwAt(x, yTop, vx, vy) {
      Nest.life.thrown(this, Math.hypot(vx, vy));       // 白天真丢出去才算（下午打盹用）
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
      if (Nest.inBowl(this.x, this.y - 4) && this.vy > 0) return this.dunk(2.2, true);   // 掉进鱼缸
      if (this.vy > 0 && Nest.inNestCatch(this.x, this.y - this.vy * dt, this.y)) return this.caught();   // 落到窝上
      if (this.x < X_MIN || this.x > X_MAX) {                                     // 撞墙
        this.x = Math.max(X_MIN, Math.min(X_MAX, this.x));
        this.sqv += Math.min(4, Math.abs(this.vx) / 120);
        if (Math.abs(this.vx) > 60) Nest.alert.jolt(this);                          // 撞得狠，半夜醒着的更精神
        this.vx = -this.vx * 0.6;
      }
      if (this.y - this.img.height < 2 && this.vy < 0) {                          // 撞天花板
        this.y = 2 + this.img.height;
        this.sqv += Math.min(4, -this.vy / 120);
        if (-this.vy > 60) Nest.alert.jolt(this);
        this.vy = -this.vy * 0.5;
      }
      if (this.y >= this.floor) {                                                 // 落地，够快就弹
        this.y = this.floor;
        if (this.vy > 45) {
          this.sqv += Math.min(11, this.vy / 22);
          Nest.fx.dust(this.x, this.y, Math.min(8, Math.round(this.vy / 30)));
          this.vy = -this.vy * 0.55;
          this.vx *= 0.8;
        } else {
          this.vx = this.vy = 0;
          this.idle(this.night.pulled ? 0.3 : undefined);     // 半夜被拽下来的，落地马上迷糊（life.js）
        }
      }
    }

    // ---------- 编排好的小段动作（acts.js 里写） ----------
    // a: { dur, step(t, dt, c), done(c), pose: { nest, floor, water } }
    // 演完叫 done 交代下一步；done 没交代（还停在 act），就回去发呆，不会卡在半空
    // step 里改 this.pose：img 换图，dx/dy 整格偏移，q 转几个直角（打滚用，直角转像素不走样）
    play(a) {
      this.setState('act');
      this.act = a;
      this.pose = { img: null, dx: 0, dy: 0, q: 0, ...a.pose };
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

    // 丢到窝上被接住：垫子软，陷下去弹一下（不扬灰），挪到自己的位置，再看它想干嘛（acts.js）
    caught() {
      this.vx = 0;
      this.sqv += Math.min(5, this.vy / 40);
      this.vy = 0;
      this.y = this.nest.y;
      this.x = Math.max(92, Math.min(111, this.x));
      Nest.wake.landedInNest(this);                     // 另一只在窝里睡着，可能被扑腾醒
      Nest.acts.seq(this, [{ d: 0.45 }], { nest: true }, () => {
        const n = this.nest;
        this.jumpTo(n.x, n.y, 0.3, 3, () => Nest.acts.inNestChoice(this), true);
      });
    }

    // ---------- 缸沿：走到缸边跳上去站着，then 在上面做事；做完 offRim 跳下来 ----------
    onRim(then) {
      const b = Nest.BOWL;
      this.goTo(44, () => this.jumpTo(b.x + 5, b.y - b.r + 3, 0.5, 12, then));
    }
    offRim() { this.jumpTo(56, this.floor, 0.5, 10, () => this.idle()); }   // 跳远一点，别踩着刚出缸的她

    // ---------- 鱼缸 ----------
    // 掉进水里：鱼游一会儿，乌鸦扑腾着出来；swim 是鱼在水里待几秒
    // thrown：被丢进来的（半夜被丢进水会醒，alert.js 的 splash）；自己跳进来游的不算
    dunk(swim, thrown = false) {
      const b = Nest.BOWL;
      Nest.fx.splash(this.x, b.y - b.r + 3, 14);
      this.sqv += 5;
      this.y = b.y + 6;
      if (thrown) Nest.alert.splash(this);   // 半夜被丢进水：乌鸦一下醒透带起床气，小鱼被凉水激醒（alert.js）
      this.setState(this.bowl.flail ? 'flail' : 'swim');
      this.swimFor = swim;
      Nest.acts.maybeBowlDuo();      // 另一只也在水里，就有两只的戏
    }
    updateWater(dt) {
      const b = Nest.BOWL;
      this.t += dt;
      if (this.state === 'swim') {
        this.x = b.x + Math.sin(this.t * 1.6) * 2.5;
        this.y = b.y + 6 + Math.sin(this.t * 3.1) * 1.2;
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
    // 两只的戏演完，乌鸦跳出缸；angry：背对着缸生气地甩水
    dunkOut(angry = false) { this.angryShake = angry; this.leaveBowl(10); }
    leaveBowl(n) {
      const b = Nest.BOWL;
      Nest.fx.splash(this.x, b.y - b.r + 3, n);
      Nest.shineActs.outOfBowl(this);                   // 缸底有亮片的话，她偶尔叼出来
      this.jumpTo(this.bowl.outX, this.floor, 0.55, 16, () => {
        Nest.shineActs.landed(this);
        if (this.bowl.flail) this.shake(); else this.idle();
      });
    }
    shake() {
      this.setState('shake');
      if (this.angryShake) {
        this.face = this.x > Nest.BOWL.x ? 1 : -1;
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

    // ---------- 睡窝 ----------
    settle() {
      this.setState('settle');
      this.face = this.nest.face;
      // 另一只已经睡着了：轻轻挨着躺下，冒个小爱心
      const o = this === Nest.crow ? Nest.fish : Nest.crow;
      if (o.asleep()) Nest.fx.heart(this.x - 2, this.y - 16);
    }
    updateSleep(dt) {
      this.t += dt;
      if (this.state === 'settle' && this.t > 0.8) {
        this.setState('sleep');
        Nest.life.fellAsleep(this);
      }
      if (this.state === 'sleep') {
        this.sq = Math.sin(this.t * 2.2) * 0.06;     // 呼吸
        this.sleepExtras?.(dt);
        Nest.life.tick(this);                        // 到了失眠的点就自己醒（wake.js 接着演）
        if (this.state !== 'sleep') return;
      }
      if (!Nest.life.sleepy(this)) {                 // 醒了，跳下来
        this.sq = 0;
        this.sleepImg = null;
        Nest.acts.dropBlanket(this);                   // 盖着的被子掀开
        if (this.floorBed) { this.floorBed = false; Nest.alert.wokeUp(this); return Nest.acts.stretch(this); }   // 在地毯上睡的，原地起来
        const nap = this.napUntil;
        this.napUntil = 0;
        if (!nap) Nest.alert.wokeUp(this);              // 睡了一夜：先迷糊一会儿
        this.outOfNest(nap ? undefined : () => Nest.acts.stretch(this));   // 睡了一夜起来，伸个懒腰
      }
    }
    inNest() {
      if (['settle', 'sleep', 'sit'].includes(this.state)) return !this.floorBed;     // 赌气睡在地毯上的不算
      if (this.state === 'act') return !!this.pose.nest;
      return this.state === 'jump' && this.jump.toNest && (this.jump.fromNest || this.t > this.jump.dur * 0.55);
    }

    // ---------- 每帧 ----------
    update(dt) {
      if (this.state !== 'sleep') this.updateSquash(dt);
      switch (this.state) {
        case 'idle':
          this.wait -= dt;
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
      if (!this.sq && !this.sqv) return;
      this.sqv += (-220 * this.sq - 7 * this.sqv) * dt;
      this.sq = Math.max(-0.35, Math.min(0.45, this.sq + this.sqv * dt));
      if (Math.abs(this.sq) < 0.004 && Math.abs(this.sqv) < 0.05) this.sq = this.sqv = 0;
    }

    // ---------- 鼠标点中 ----------
    get img() {
      if (this.state === 'act' && this.pose.img) return Nest.img[this.pose.img];
      if (this.state === 'sleep') return Nest.img[this.sleepImg || this.shutName];   // 被灯晃到的乌鸦埋着头睡
      return Nest.img[this.dozy() ? this.drowsyName : this.spriteName];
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
    center() { const b = this.box(); return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }; }   // 跟别的东西挤在一块时比谁离鼠标近（hand.js）

    // ---------- 画 ----------
    onFloor() {
      if (this.state === 'act') return !!this.pose.floor;
      if (this.state === 'sleep') return !!this.floorBed;
      return ['idle', 'walk', 'hop', 'fall', 'shake'].includes(this.state) ||
        (this.state === 'jump' && this.jump.ty >= this.floor - 1);
    }
    // 以 (ax, ay) 为准点画：缩放、翻转都绕着它
    blit(ctx, im, sx0, sy0, w, h, ax, ay, ox, oy, scaleX, scaleY, flip) {
      const dw = Math.max(1, Math.round(w * scaleX)), dh = Math.max(1, Math.round(h * scaleY));
      const left = Math.round(ax - ox * dw / w), top = Math.round(ay - oy * dh / h);
      ctx.save();
      if (flip) { ctx.translate(Math.round(ax) * 2, 0); ctx.scale(-1, 1); }
      ctx.drawImage(im, sx0, sy0, w, h, left, top, dw, dh);
      ctx.restore();
    }
    // 脚下地面在哪一行：平时是自己的地板线，绕着地毯跑的时候跟着 y 走（有远近）
    groundY() { return this.state === 'act' && this.pose.roam ? Math.round(this.y) : this.floor; }
    inWater() { return this.state === 'swim' || this.state === 'flail' || (this.state === 'act' && this.pose.water); }
    drawBody(ctx, lift, scaleX, scaleY) {
      const s = this.img;
      const flip = this.face !== this.nativeFace;
      const pose = this.state === 'act' ? this.pose : null;
      const ax = this.x + this.wig + (pose ? pose.dx : 0), ay = this.y - lift + (pose ? pose.dy : 0);
      // 身子中间在第 8 列（探身、叼东西的图嘴长出去，宽 18，也按身子对齐）；张翅膀那张两边各宽两格，在第 10 列
      const ox = pose && pose.img === 'crow_wings_shut' ? 10 : 8;
      // 打滚：绕身子中间转直角
      if (pose && pose.q && !this.inWater()) {
        ctx.save();
        ctx.translate(Math.round(ax), Math.round(ay - s.height / 2));
        ctx.rotate(pose.q * Math.PI / 2 * this.face);
        if (flip) ctx.scale(-1, 1);
        const dw = Math.max(1, Math.round(s.width * scaleX)), dh = Math.max(1, Math.round(s.height * scaleY));
        ctx.drawImage(s, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
        return ctx.restore();
      }
      if (!this.inWater()) {
        return this.blit(ctx, s, 0, 0, s.width, s.height, ax, ay, ox, s.height, scaleX, scaleY, flip);
      }
      // 泡在水里：先画到小画布，盖一层水色，只留在缸里的那部分
      tctx.clearRect(0, 0, 48, 48);
      const bx0 = Math.round(ax) - 24, oy = Math.round(ay) - 40;
      this.blit(tctx, s, 0, 0, s.width, s.height, ax - bx0, ay - oy, s.width / 2, s.height, scaleX, scaleY, flip);
      const b = Nest.BOWL;
      tctx.save();
      tctx.globalCompositeOperation = 'source-atop';
      tctx.beginPath();
      tctx.arc(b.x - bx0 + 0.5, b.y - oy + 0.5, b.r - 1, 0, Math.PI * 2);
      tctx.clip();
      tctx.fillStyle = WATER;
      tctx.fillRect(0, b.y - 6 - oy, 48, 48);      // 水面以下
      tctx.restore();
      ctx.drawImage(tmp, bx0, oy);
    }
    drawHeld(ctx) {
      const sec = this.t;
      const frame = Math.floor(sec / HELD_TICK) % this.held.counts[this.heldKind];
      const lively = this.held.lively.includes(this.heldKind);
      const sq = -0.3 * Math.exp(-sec * 5) * Math.cos(sec * 15);   // 刚拎起弹一下
      const wig = Math.round(Math.sin(sec * (lively ? 22 : 6)));
      const flip = lively && Math.floor(sec * 2) % 2 === 1;          // 活泼的一秒翻两次
      // 鼠标捏在后颈：格子里 (16, 7)
      this.blit(ctx, Nest.img[this.held.sheet], frame * 32, this.heldKind * 32, 32, 32,
        Nest.hand.x + wig, Nest.hand.y, 16, 7, (1 + sq * 0.8) * 0.94, (1 - sq) * 1.08, flip);
    }
    draw(ctx) {
      if (this.onFloor()) {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(Math.round(this.x) - 5, this.groundY(), 10, 1);
      }
      if (this.state === 'held') return this.drawHeld(ctx);
      if (this.state === 'hop') {
        const [hx, hy] = HOP[this.hopFrame()];
        return this.drawBody(ctx, this.hopLift(), hx, hy);
      }
      if (this.state === 'walk') return this.drawGait(ctx);
      // 飞着的时候顺着速度拉长一点
      const st = this.state === 'fall' ? Math.min(0.22, Math.abs(this.vy) / 1100) : 0;
      this.drawBody(ctx, 0, 1 + this.sq * 0.8 - st * 0.5, 1 - this.sq + st);
    }

    // 各自的走法，crow.js / fish.js 里覆盖
    chooseGait() { return 'hop'; }
    updateGait() {}
    drawGait(ctx) { this.drawBody(ctx, 0, 1, 1); }
  }

  Nest.Creature = Creature;
})();
