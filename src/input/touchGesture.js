// Touch gesture recogniser (pure: no DOM). One finger drag pans, two fingers pinch-zoom and pan,
// and a short stationary touch is a tap. Nothing is placed or selected until the finger lifts as a tap.
export class TouchTracker {
  constructor(slop = 8) {
    this.slop = slop;
    this.pts = new Map(); // id -> {x, y}
    this.reset();
  }

  reset() {
    this.moved = false;
    this.multi = false;
    this.start = null;
    this.lastDist = 0;
    this.lastMid = null;
  }

  get count() { return this.pts.size; }

  two() {
    const [a, b] = [...this.pts.values()];
    return { dist: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  }

  down(id, x, y) {
    if (this.pts.size === 0) this.reset();
    this.pts.set(id, { x, y });
    if (this.pts.size === 1) {
      this.start = { x, y };
    } else if (this.pts.size === 2) {
      this.multi = true;
      const t = this.two();
      this.lastDist = t.dist;
      this.lastMid = { x: t.mx, y: t.my };
    }
  }

  // Returns {type:'pan', dx, dy} | {type:'pinch', factor, cx, cy, dx, dy} | null
  move(id, x, y) {
    const p = this.pts.get(id);
    if (!p) return null;
    const px = p.x;
    const py = p.y;
    p.x = x;
    p.y = y;
    if (this.pts.size >= 2) {
      const t = this.two();
      const out = {
        type: 'pinch',
        factor: this.lastDist > 0 ? t.dist / this.lastDist : 1,
        cx: t.mx, cy: t.my, dx: t.mx - this.lastMid.x, dy: t.my - this.lastMid.y,
      };
      this.lastDist = t.dist;
      this.lastMid = { x: t.mx, y: t.my };
      this.moved = true;
      return out;
    }
    if (!this.moved && Math.hypot(x - this.start.x, y - this.start.y) <= this.slop) return null;
    if (!this.moved) {
      this.moved = true;
      return { type: 'pan', dx: x - this.start.x, dy: y - this.start.y }; // include the slop distance so it does not jump
    }
    return { type: 'pan', dx: x - px, dy: y - py };
  }

  // Returns 'tap' once, when the last finger of a stationary single touch lifts.
  up(id) {
    if (!this.pts.delete(id)) return null;
    if (this.pts.size === 1) this.moved = true; // a finger left a pinch: the rest is a pan, never a tap
    if (this.pts.size > 0) return null;
    const tap = !this.moved && !this.multi;
    this.reset();
    return tap ? 'tap' : null;
  }

  cancel() {
    this.pts.clear();
    this.reset();
  }
}
