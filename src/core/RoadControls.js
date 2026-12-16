import { ROAD_SIZE, SIGNAL_TIMING } from '../config/constants.js';

// Crosswalks and traffic lights (GDD "Crosswalks and traffic lights", "Road edits and saved
// choices", "Pedestrian crossings and signal timing"). Plain data, no Three.js or DOM.
//
// A junction is a non-protected road block with 3 or 4 connected arms. A junction crossing
// sits on an edge between two blocks, so adjacent junctions share one marking. A straight
// block (two opposite arms) may hold one manual mid-block crossing. Edits are free: no money, no XP.

export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // east, west, south, north
const OPPOSITE = [1, 0, 3, 2];
const ARM_OFFSET = 1.55; // crossing centre from the block centre, just outside the turning area
const fail = (reason) => ({ ok: false, reason });

const T = SIGNAL_TIMING;
// One signal controls the whole junction. Opposing approaches share a phase.
export const SIGNAL_PHASES = [
  { id: 'ns', ns: 'green', ew: 'red', time: T.green },
  { id: 'ns_amber', ns: 'amber', ew: 'red', time: T.amber },
  { id: 'clear', ns: 'red', ew: 'red', time: T.clearance },
  { id: 'ew', ns: 'red', ew: 'green', time: T.green },
  { id: 'ew_amber', ns: 'red', ew: 'amber', time: T.amber },
  { id: 'clear', ns: 'red', ew: 'red', time: T.clearance },
  { id: 'ped', ns: 'red', ew: 'red', walk: true, time: T.pedStart + T.pedFinish },
];
const PED_PHASE = SIGNAL_PHASES.length - 1;
const START_PHASE = 5; // a newly lit signal starts all-red so current movements clear first

// Edge id between a block and its neighbour in direction d (same id from either side).
export function edgeId(bx, bz, d) {
  if (d === 0) return `${bx},${bz},x`;
  if (d === 1) return `${bx - 1},${bz},x`;
  if (d === 2) return `${bx},${bz},z`;
  return `${bx},${bz - 1},z`;
}

export class RoadControls {
  constructor(roads) {
    this.roads = roads;
    this.pedWaiting = () => false; // hook for pedestrians waiting at a marked crossing (NPC system)
    this.reset();
  }

  reset() {
    this.crossings = new Set(); // junction edges with stripes
    this.removed = new Set(); // junction edges the player cleared (remembered)
    this.mid = new Set(); // straight blocks with a manual crossing (block keys)
    this.arms = new Map(); // junction block key -> arm bit mask at the last sync
    this.lights3 = new Map(); // junction block key -> three-way preference (kept while four-way)
    this.signals = new Map(); // junction block key -> {i, t}; live only, never saved
    this.seenRoadVersion = -1;
    this.version = 0;
  }

  // ---------- layout queries ----------
  mask(bx, bz) {
    let m = 0;
    DIRS.forEach(([dx, dz], d) => {
      if (this.roads.has(bx + dx, bz + dz)) m |= 1 << d;
    });
    return m;
  }

  armCount(mask) {
    return (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1) + ((mask >> 3) & 1);
  }

  junctionMasks() {
    const out = new Map();
    for (const b of this.roads.blocks.values()) {
      if (b.arch) continue;
      const m = this.mask(b.bx, b.bz);
      if (this.armCount(m) >= 3) out.set(this.roads.key(b.bx, b.bz), m);
    }
    return out;
  }

  isStraight(b) {
    if (!b || b.arch) return false;
    const m = this.mask(b.bx, b.bz);
    return m === 0b0011 || m === 0b1100;
  }

  // edge id -> [{key, d, isNew}] for every arm of every junction
  servedEdges(masks, previous) {
    const served = new Map();
    for (const [key, m] of masks) {
      const b = this.roads.blocks.get(key);
      for (let d = 0; d < 4; d++) {
        if (!(m & (1 << d))) continue;
        const e = edgeId(b.bx, b.bz, d);
        const old = previous?.get(key);
        const isNew = old === undefined || !(old & (1 << d));
        if (!served.has(e)) served.set(e, []);
        served.get(e).push({ key, d, isNew });
      }
    }
    return served;
  }

  // ---------- reconcile after a successful road edit ----------
  sync() {
    if (this.roads.version === this.seenRoadVersion) return false;
    this.seenRoadVersion = this.roads.version;
    const masks = this.junctionMasks();
    const served = this.servedEdges(masks, this.arms);
    for (const [e, arms] of served) {
      // A default crossing appears only on a newly connected arm, never over a remembered removal
      // that another surviving arm still serves.
      if (arms.every((a) => a.isNew) && !this.crossings.has(e)) {
        this.removed.delete(e);
        this.crossings.add(e);
      }
    }
    for (const set of [this.crossings, this.removed]) {
      for (const e of [...set]) if (!served.has(e)) set.delete(e);
    }
    for (const key of [...this.mid]) if (!this.isStraight(this.roads.blocks.get(key))) this.mid.delete(key);
    for (const [key, m] of masks) {
      if (this.armCount(m) === 3 && !this.lights3.has(key)) this.lights3.set(key, false);
    }
    for (const key of [...this.lights3.keys()]) if (!masks.has(key)) this.lights3.delete(key);
    this.arms = masks;
    this.pruneSignals();
    this.version++;
    return true;
  }

  // ---------- crossings ----------
  // What a crosswalk click at world point (x, z) would do. Never changes anything.
  target(x, z) {
    const bx = Math.floor(x / ROAD_SIZE);
    const bz = Math.floor(z / ROAD_SIZE);
    const b = this.roads.get(bx, bz);
    if (!b) return fail('เลือกบนถนนเพื่อวางทางม้าลาย');
    if (b.arch) return fail('ทางเข้าและทางออกเมืองเป็นพื้นที่ป้องกัน วางทางม้าลายไม่ได้');
    const key = this.roads.key(bx, bz);
    const m = this.mask(bx, bz);
    const n = this.armCount(m);
    const cx = bx * ROAD_SIZE + ROAD_SIZE / 2;
    const cz = bz * ROAD_SIZE + ROAD_SIZE / 2;
    if (n >= 3) {
      let dir = -1;
      let best = -Infinity;
      DIRS.forEach(([dx, dz], d) => {
        const score = dx * (x - cx) + dz * (z - cz);
        if (m & (1 << d) && score > best) {
          best = score;
          dir = d;
        }
      });
      const e = edgeId(bx, bz, dir);
      return { ok: true, kind: 'arm', bx, bz, dir, edge: e, has: this.crossings.has(e), mark: this.armMark(bx, bz, dir) };
    }
    if (this.isStraight(b)) {
      return { ok: true, kind: 'mid', bx, bz, key, has: this.mid.has(key), mark: { x: cx, z: cz, axis: m === 0b0011 ? 'x' : 'z' } };
    }
    return fail(n === 2 ? 'ทางโค้งวางทางม้าลายไม่ได้' : 'ทางตันวางทางม้าลายไม่ได้');
  }

  // Place or remove the crossing at a target. Free and awards nothing.
  toggle(x, z) {
    const t = this.target(x, z);
    if (!t.ok) return t;
    if (t.kind === 'arm') {
      if (t.has) {
        this.crossings.delete(t.edge);
        this.removed.add(t.edge);
      } else {
        this.removed.delete(t.edge);
        this.crossings.add(t.edge);
      }
    } else if (t.has) this.mid.delete(t.key);
    else this.mid.add(t.key);
    this.version++;
    return { ok: true, added: !t.has, kind: t.kind };
  }

  armMark(bx, bz, d) {
    const [dx, dz] = DIRS[d];
    return {
      x: bx * ROAD_SIZE + ROAD_SIZE / 2 + dx * ARM_OFFSET,
      z: bz * ROAD_SIZE + ROAD_SIZE / 2 + dz * ARM_OFFSET,
      axis: dx ? 'x' : 'z',
    };
  }

  // Every marking to draw, one per crossing: {x, z, axis}. axis = direction of the road it spans.
  markings() {
    const out = [];
    const drawn = new Set();
    for (const [key, m] of this.arms) {
      const b = this.roads.blocks.get(key);
      for (let d = 0; d < 4; d++) {
        if (!(m & (1 << d))) continue;
        const e = edgeId(b.bx, b.bz, d);
        if (!this.crossings.has(e) || drawn.has(e)) continue;
        drawn.add(e);
        out.push(this.armMark(b.bx, b.bz, d));
      }
    }
    for (const key of this.mid) {
      const b = this.roads.blocks.get(key);
      const cx = b.bx * ROAD_SIZE + ROAD_SIZE / 2;
      const cz = b.bz * ROAD_SIZE + ROAD_SIZE / 2;
      out.push({ x: cx, z: cz, axis: this.mask(b.bx, b.bz) === 0b0011 ? 'x' : 'z' });
    }
    return out;
  }

  // ---------- traffic lights ----------
  junctionAt(bx, bz) {
    const key = this.roads.key(bx, bz);
    const m = this.roads.inLattice(bx, bz) ? this.arms.get(key) : undefined;
    if (m === undefined) return null;
    const arms = this.armCount(m);
    const crossings = [0, 1, 2, 3].filter((d) => m & (1 << d) && this.crossings.has(edgeId(bx, bz, d))).length;
    return { key, bx, bz, mask: m, arms, crossings, lightsOn: this.lightsOn(key), locked: arms === 4 };
  }

  lightsOn(key) {
    const m = this.arms.get(key);
    if (m === undefined) return false;
    return this.armCount(m) === 4 || this.lights3.get(key) === true;
  }

  setLights(bx, bz, on) {
    const j = this.junctionAt(bx, bz);
    if (!j) return fail('ไฟจราจรมีเฉพาะที่ทางแยกสามทางและสี่แยก');
    if (j.locked) return fail('สี่แยกต้องเปิดไฟจราจรตลอดเวลา ปิดหรือรื้อไม่ได้');
    this.lights3.set(j.key, !!on);
    this.pruneSignals();
    this.version++;
    return { ok: true };
  }

  litJunctions() {
    return [...this.arms.keys()].filter((key) => this.lightsOn(key));
  }

  pruneSignals() {
    for (const key of [...this.signals.keys()]) if (!this.lightsOn(key)) this.signals.delete(key);
  }

  // Advance every lit signal by game seconds (Game passes dt × speed, so pause freezes it).
  advance(dtSec) {
    if (!(dtSec > 0)) return;
    for (const key of this.litJunctions()) {
      let s = this.signals.get(key);
      if (!s) this.signals.set(key, (s = { i: START_PHASE, t: 0 }));
      s.t += dtSec;
      while (s.t >= SIGNAL_PHASES[s.i].time) {
        s.t -= SIGNAL_PHASES[s.i].time;
        s.i = (s.i + 1) % SIGNAL_PHASES.length;
        if (s.i === PED_PHASE && !this.pedWaiting(key)) s.i = 0;
      }
    }
  }

  // {phase, ns, ew, walk} for a lit junction, null when it has no lights.
  signalAt(key) {
    if (!this.lightsOn(key)) return null;
    const p = SIGNAL_PHASES[this.signals.get(key)?.i ?? START_PHASE];
    return { phase: p.id, ns: p.ns, ew: p.ew, walk: !!p.walk };
  }

  // ---------- save ----------
  toJSON() {
    const split = (e) => {
      const [bx, bz, axis] = e.split(',');
      return [Number(bx), Number(bz), axis];
    };
    const block = (key) => {
      const b = this.roads.blocks.get(key);
      return [b.bx, b.bz];
    };
    return {
      crossings: [...this.crossings].map(split),
      removed: [...this.removed].map(split),
      mid: [...this.mid].map(block),
      lights: [...this.lights3].map(([key, on]) => [...block(key), on]),
    };
  }

  // Restore saved choices for the current (already validated) layout. Entries that no longer
  // fit the layout are dropped. Throws on a malformed record so the save is rejected whole.
  load(data) {
    const bad = () => { throw new Error('Invalid road controls'); };
    if (!data || typeof data !== 'object') bad();
    const pairs = (list, n) => {
      if (!Array.isArray(list)) bad();
      for (const item of list) {
        if (!Array.isArray(item) || item.length !== n || !Number.isSafeInteger(item[0]) || !Number.isSafeInteger(item[1])) bad();
      }
      return list;
    };
    const edges = (list) => pairs(list, 3).map(([bx, bz, axis]) => {
      if (axis !== 'x' && axis !== 'z') bad();
      return `${bx},${bz},${axis}`;
    });
    const crossings = edges(data.crossings);
    const removed = edges(data.removed);
    const mid = pairs(data.mid, 2);
    const lights = pairs(data.lights, 3);
    if (lights.some((l) => typeof l[2] !== 'boolean')) bad();

    this.reset();
    this.arms = this.junctionMasks();
    const served = this.servedEdges(this.arms, this.arms);
    for (const e of crossings) if (served.has(e)) this.crossings.add(e);
    for (const e of removed) if (served.has(e) && !this.crossings.has(e)) this.removed.add(e);
    for (const e of served.keys()) if (!this.crossings.has(e) && !this.removed.has(e)) this.crossings.add(e);
    for (const [bx, bz] of mid) {
      const b = this.roads.get(bx, bz);
      if (this.isStraight(b)) this.mid.add(this.roads.key(bx, bz));
    }
    for (const [bx, bz, on] of lights) {
      if (this.roads.inLattice(bx, bz) && this.arms.has(this.roads.key(bx, bz))) this.lights3.set(this.roads.key(bx, bz), on);
    }
    for (const [key, m] of this.arms) if (this.armCount(m) === 3 && !this.lights3.has(key)) this.lights3.set(key, false);
    this.seenRoadVersion = this.roads.version;
    this.version++;
  }
}
