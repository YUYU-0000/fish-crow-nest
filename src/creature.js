// 小鱼和乌鸦共用的身体：走、蹦、被拎着、被丢出去落地弹
// 数值照 art/NOTES.md 和 art/held_anim.py、art/throw.py
(() => {
  const W = 120;
  const rnd = (a, b) => a + Math.random() * (b - a);

  // 蹦一下：(横向缩放, 纵向缩放, 离地高度)，蹲、拉长起跳、最高、下落拉长、落地压扁、回弹
  const HOP = [[1.2, 0.8, 0], [0.9, 1.15, 3], [1, 1, 7], [0.92, 1.1, 4], [1.25, 0.75, 0], [1.05, 0.95, 0]];

  // 被拎着：t 每 6/32 秒走一格；刚拎起弹一下；活泼的状态抖得快、一秒翻两次
  const HELD_TICK = 6 / 32;

  // 丢出去
  const GRAV = 260;
  const X_MIN = 8, X_MAX = W - 8;

  class Creature {
    constructor(o) {
      Object.assign(this, o);
      this.state = 'idle';
      this.wait = rnd(0.5, 2);
      this.face = 1;          // 1 朝右，-1 朝左
      this.t = 0;
      this.y = this.floor;    // 脚底所在行
      this.vx = 0; this.vy = 0;
      this.sq = 0; this.sqv = 0;
    }

    get sprite() { return Nest.img[this.spriteName]; }

    // 现在身子占的框，给鼠标点中用
    box() {
      const s = this.sprite;
      const lift = this.state === 'hop' ? HOP[this.hopFrame()][2] : 0;
      const bottom = (this.state === 'fall' ? this.y : this.floor) - lift;
      return { x0: this.x - s.width / 2, x1: this.x + s.width / 2, y0: bottom - s.height, y1: bottom };
    }
    hit(px, py) {
      if (this.state === 'held') return false;
      const b = this.box();
      return px >= b.x0 - 1 && px <= b.x1 + 1 && py >= b.y0 - 1 && py <= b.y1 + 1;
    }

    // ---------- 平时：发呆一会儿，挑个地方走过去 ----------
    pickTarget() {
      let tx;
      do { tx = rnd(this.xMin, this.xMax); } while (Math.abs(tx - this.x) < 15);
      this.tx = tx;
      this.face = tx > this.x ? 1 : -1;
      this.t = 0;
      this.state = this.chooseGait(Math.abs(tx - this.x));
    }
    arrive() {
      this.state = 'idle';
      this.wait = rnd(this.restMin, this.restMax);
    }
    reached() { return (this.x - this.tx) * this.face >= 0; }

    hopFrame() {
      return this.hop.seq[Math.floor(this.t / this.hop.step) % this.hop.seq.length];
    }
    updateHop(dt) {
      this.t += dt;
      // 只有离地的时候往前挪
      if (HOP[this.hopFrame()][2] > 0) this.x += this.face * this.hop.speed * dt;
      const cycleEnd = Math.floor(this.t / this.hop.step) % this.hop.seq.length === 0;
      if (this.reached()) { this.x = this.tx; if (cycleEnd) this.arrive(); }
    }

    // ---------- 拎起、丢出 ----------
    pickUp() {
      this.state = 'held';
      this.heldT = 0;
      this.heldKind = Math.floor(Math.random() * this.held.counts.length);
    }
    throwAt(x, yTop, vx, vy) {
      this.state = 'fall';
      this.x = x;
      this.y = yTop + this.sprite.height;
      this.vx = vx; this.vy = vy;
      this.face = vx > 5 ? 1 : vx < -5 ? -1 : this.face;
    }
    updateFall(dt) {
      this.vy += GRAV * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= 0.998;
      if (this.x < X_MIN || this.x > X_MAX) {        // 撞墙弹回来
        this.x = Math.max(X_MIN, Math.min(X_MAX, this.x));
        this.sqv += Math.min(4, Math.abs(this.vx) / 120);
        this.vx = -this.vx * 0.6;
      }
      const top = this.y - this.sprite.height;
      if (top < 2 && this.vy < 0) {                   // 撞到天花板也弹回来，不飞出画面
        this.y = 2 + this.sprite.height;
        this.sqv += Math.min(4, -this.vy / 120);
        this.vy = -this.vy * 0.5;
      }
      if (this.y >= this.floor) {                     // 落地：够快就弹起来，扬点灰
        this.y = this.floor;
        if (this.vy > 45) {
          this.sqv += Math.min(11, this.vy / 22);
          const n = Math.min(8, Math.round(this.vy / 30));
          for (let i = 0; i < n; i++) {
            const side = i % 2 ? 1 : -1;
            Nest.dust.push({ x: this.x + side * (3 + Math.random() * 5), y: this.y - 1, life: 0.5, rise: 3 + Math.random() * 5 });
          }
          this.vy = -this.vy * 0.55;
          this.vx *= 0.8;
        } else {
          this.vx = this.vy = 0;
          this.arrive();
        }
      }
    }
    updateSquash(dt) {
      if (!this.sq && !this.sqv) return;
      this.sqv += (-220 * this.sq - 7 * this.sqv) * dt;
      this.sq = Math.max(-0.35, Math.min(0.45, this.sq + this.sqv * dt));
      if (Math.abs(this.sq) < 0.004 && Math.abs(this.sqv) < 0.05) this.sq = this.sqv = 0;
    }

    update(dt) {
      this.updateSquash(dt);
      switch (this.state) {
        case 'idle':
          this.wait -= dt;
          if (this.wait <= 0) this.pickTarget();
          break;
        case 'hop': this.updateHop(dt); break;
        case 'held': this.heldT += dt; break;
        case 'fall': this.updateFall(dt); break;
        default: this.updateGait(dt);
      }
    }

    // ---------- 画 ----------
    shadow(ctx) {
      if (this.state === 'held') return;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(Math.round(this.x) - 5, this.floor, 10, 1);
    }
    // 以 (ax, ay) 为准点画图：缩放、翻转都绕着它
    blit(ctx, im, sx0, sy0, w, h, ax, ay, ox, oy, scaleX, scaleY, flip) {
      const dw = Math.max(1, Math.round(w * scaleX)), dh = Math.max(1, Math.round(h * scaleY));
      const left = Math.round(ax - ox * dw / w), top = Math.round(ay - oy * dh / h);
      ctx.save();
      if (flip) { ctx.translate(Math.round(ax) * 2, 0); ctx.scale(-1, 1); }
      ctx.drawImage(im, sx0, sy0, w, h, left, top, dw, dh);
      ctx.restore();
    }
    drawBody(ctx, lift, scaleX, scaleY) {
      const s = this.sprite;
      const flip = this.face !== this.nativeFace;
      const bottom = (this.state === 'fall' ? this.y : this.floor) - lift;
      this.blit(ctx, s, 0, 0, s.width, s.height, this.x, bottom, s.width / 2, s.height, scaleX, scaleY, flip);
    }
    drawHeld(ctx) {
      const sec = this.heldT;
      const n = this.held.counts[this.heldKind];
      const frame = Math.floor(sec / HELD_TICK) % n;
      const lively = this.held.lively.includes(this.heldKind);
      const sq = -0.3 * Math.exp(-sec * 5) * Math.cos(sec * 15);
      const scaleX = (1 + sq * 0.8) * 0.94, scaleY = (1 - sq) * 1.08;
      const wig = Math.round(Math.sin(sec * (lively ? 22 : 6)));
      const flip = lively && Math.floor(sec * 2) % 2 === 1;
      // 鼠标捏在后颈：格子里 (16, 7)
      this.blit(ctx, Nest.img[this.held.sheet], frame * 32, this.heldKind * 32, 32, 32,
        Nest.hand.x + wig, Nest.hand.y, 16, 7, scaleX, scaleY, flip);
    }
    draw(ctx) {
      this.shadow(ctx);
      if (this.state === 'held') return this.drawHeld(ctx);
      if (this.state === 'hop') {
        const [hx, hy, lift] = HOP[this.hopFrame()];
        return this.drawBody(ctx, lift, hx, hy);
      }
      if (this.state === 'fall') {
        const st = Math.min(0.22, Math.abs(this.vy) / 1100);   // 飞的时候顺着速度拉长一点
        return this.drawBody(ctx, 0, 1 + this.sq * 0.8 - st * 0.5, 1 - this.sq + st);
      }
      if (this.state === 'idle' && this.sq) return this.drawBody(ctx, 0, 1 + this.sq * 0.8, 1 - this.sq);
      this.drawGait(ctx);
    }

    // 各自的走法，crow.js / fish.js 里覆盖
    chooseGait() { return 'hop'; }
    updateGait() {}
    drawGait(ctx) { this.drawBody(ctx, 0, 1, 1); }
  }

  Nest.Creature = Creature;
  Nest.HOP = HOP;
})();
