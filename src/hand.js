// 屋里的鼠标：点一下鱼、乌鸦、亮片、架上的罐子有反应；按住不放或拖一下就拎起来，松手按甩的速度丢出去；
// 点一下窗帘、台灯就开关
// 窗口四边留给拖窗口（ui.js），这里不管
(() => {
  const EDGE_ZONE = 12;
  Nest.onEdge = (ev) => ev.clientX < EDGE_ZONE || ev.clientY < EDGE_ZONE ||
    ev.clientX > innerWidth - EDGE_ZONE || ev.clientY > innerHeight - EDGE_ZONE;

  const hand = { x: 0, y: 0, holding: null, trail: [], press: null, pending: null };
  const HOLD_SEC = 0.25, HOLD_MOVE = 2;      // 按住这么久或挪这么远才算拎，不然算点一下
  const MAX_V = 260;
  // 拎着时最多贴到屋子边上，不跟着鼠标出窗口
  const HOLD = { x0: 10, x1: 110, y0: 3, y1: 66 };
  const clampHold = () => {
    hand.x = Math.max(HOLD.x0, Math.min(HOLD.x1, hand.x));
    hand.y = Math.max(HOLD.y0, Math.min(HOLD.y1, hand.y));
  };

  // 坐标都用画布里的像素（120x90）
  // 按下去：点中好几样（比如缸里的小鱼身子挡着鱼食罐）就挑中心离鼠标最近的；一样近就按这个顺序：
  // 亮片（最小）、两只里后画的、先画的、架上的东西
  hand.down = (x, y) => {
    hand.x = x; hand.y = y;
    const dist = (h) => { const c = h.center(); return Math.hypot(c.x - x, c.y - y); };
    const hits = [Nest.shineActs.handle, ...[...Nest.creatures].reverse(), Nest.props.handle].filter((h) => h.hit(x, y));
    const who = hits.reduce((best, h) => (!best || dist(h) < dist(best) ? h : best), null);
    if (!who) { hand.press = { x, y }; return false; }
    hand.pending = { who, x, y, t: Nest.clock };
    return true;
  };
  function grab(who) {
    hand.pending = null;
    hand.holding = who;
    clampHold();
    hand.trail = [{ x: hand.x, y: hand.y, t: Nest.clock }];
    who.pickUp();
  }
  // 按住不动也会拎起来：每帧看一眼
  hand.update = () => {
    const p = hand.pending;
    if (p && Nest.clock - p.t >= HOLD_SEC) grab(p.who);
  };
  hand.move = (x, y) => {
    hand.x = x; hand.y = y;
    const p = hand.pending;
    if (p && Math.hypot(x - p.x, y - p.y) >= HOLD_MOVE) grab(p.who);
    if (!hand.holding) return;
    clampHold();
    hand.trail.push({ x, y, t: Nest.clock });
    while (hand.trail.length > 2 && Nest.clock - hand.trail[0].t > 0.1) hand.trail.shift();
  };
  hand.up = () => {
    // 没拎东西：几乎没挪就算点了一下
    const p = hand.press;
    hand.press = null;
    if (p && Math.hypot(hand.x - p.x, hand.y - p.y) < 3) Nest.room.click(p.x, p.y);
    if (hand.pending) {                                                  // 点了一下
      const w = hand.pending.who;
      if (w.poke) w.poke(); else Nest.acts.poke(w);
      hand.pending = null;
    }
    const who = hand.holding;
    if (!who) return;
    hand.holding = null;
    // 按最近 0.1 秒挪了多少算甩出去的速度
    const a = hand.trail[0], dt = Math.max(0.016, Nest.clock - a.t);
    const clamp = (v) => Math.max(-MAX_V, Math.min(MAX_V, v));
    const vx = clamp((hand.x - a.x) / dt), vy = clamp((hand.y - a.y) / dt);
    who.throwAt(hand.x, hand.y - 1, vx, vy);
  };

  const cvs = document.getElementById('room');
  const toCanvas = (ev) => {
    const r = cvs.getBoundingClientRect();
    return [(ev.clientX - r.left) * 120 / r.width, (ev.clientY - r.top) * 90 / r.height];
  };
  cvs.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || Nest.onEdge(ev)) return;
    hand.down(...toCanvas(ev));
    cvs.setPointerCapture(ev.pointerId);
  });
  cvs.addEventListener('pointermove', (ev) => hand.move(...toCanvas(ev)));
  cvs.addEventListener('pointerup', () => hand.up());
  cvs.addEventListener('pointercancel', () => hand.up());

  Nest.hand = hand;
})();
