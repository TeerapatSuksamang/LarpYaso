// Pure pointer-gesture rules (GDD p.12). No DOM or Three.js, so tests can drive them directly.
// A press only becomes a tap if it is released inside the slop. Moving past the slop pans and
// a second finger pinches, so a drag can never build, demolish or toggle anything.

export const TAP_SLOP = { mouse: 5, pen: 8, touch: 10 }; // CSS px
export const slopFor = (type) => TAP_SLOP[type] ?? TAP_SLOP.touch;
export const ZOOM_STEP = 1.25; // on-screen + / − buttons

export class GestureTracker {
  constructor() {
    this.points = new Map(); // pointerId -> {x, y}
    this.reset();
  }

  reset() {
    this.points.clear();
    this.state = 'idle'; // idle | press | drag | pinch | spent
    this.start = null;
    this.pinch = null;
  }

  get count() {
    return this.points.size;
  }

  measure() {
    const [a, b] = [...this.points.values()];
    return { dist: Math.hypot(b.x - a.x, b.y - a.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
  }

  down(id, x, y, type = 'mouse') {
    this.points.set(id, { x, y });
    if (this.points.size === 1) {
      this.state = 'press';
      this.start = { x, y, type };
      return { kind: 'press' };
    }
    // A second finger turns a press or drag into a pinch. The gesture can no longer become a tap.
    this.state = 'pinch';
    this.pinch = this.measure();
    return { kind: 'pinchStart' };
  }

  move(id, x, y) {
    const p = this.points.get(id);
    if (!p) return { kind: 'none' };
    const dx = x - p.x;
    const dy = y - p.y;
    p.x = x;
    p.y = y;
    if (this.state === 'press') {
      if (Math.hypot(x - this.start.x, y - this.start.y) <= slopFor(this.start.type)) return { kind: 'none' };
      this.state = 'drag';
      return { kind: 'dragStart', dx: x - this.start.x, dy: y - this.start.y };
    }
    if (this.state === 'drag') return { kind: 'drag', dx, dy };
    if (this.state === 'pinch' && this.points.size >= 2) {
      const prev = this.pinch;
      const now = this.measure();
      this.pinch = now;
      return {
        kind: 'pinch', factor: prev.dist > 0 ? now.dist / prev.dist : 1,
        cx: now.cx, cy: now.cy, dx: now.cx - prev.cx, dy: now.cy - prev.cy,
      };
    }
    return { kind: 'none' };
  }

  up(id) {
    if (!this.points.has(id)) return { kind: 'none' };
    this.points.delete(id);
    const was = this.state;
    if (this.points.size === 0) {
      const start = this.start;
      this.reset();
      return was === 'press' ? { kind: 'tap', type: start.type } : { kind: 'end', was };
    }
    // Lifting one finger of a pinch leaves the other inert until it lifts too, so the view never jumps.
    if (was === 'pinch' && this.points.size === 1) this.state = 'spent';
    return { kind: 'none' };
  }

  cancel(id) {
    this.points.delete(id);
    if (this.points.size === 0) this.reset();
    else if (this.state === 'pinch') this.state = 'spent';
    return { kind: 'end' };
  }
}

export const entityKey = (e) => (!e ? '' : e.kind === 'road' ? `road:${e.bx},${e.bz}` : `${e.kind}:${e.id}`);

// Two-step confirm: the first tap previews, a second tap on the same target confirms.
// pending: {kind: 'place'|'move'|'road', rect} | {kind: 'bulldoze', entity} | {kind: 'crosswalk', target}
// tap: {x, z, entity, target}
export function confirmsPending(pending, tap) {
  if (!pending || !tap) return false;
  switch (pending.kind) {
    case 'place':
    case 'move':
    case 'road': {
      const r = pending.rect;
      return !!r && tap.x >= r.x && tap.x < r.x + r.w && tap.z >= r.z && tap.z < r.z + r.d;
    }
    case 'bulldoze':
      return !!tap.entity && entityKey(tap.entity) === entityKey(pending.entity);
    case 'crosswalk':
      return !!tap.target && tap.target === pending.target;
    default:
      return false;
  }
}
