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
const CLEAR_BEFORE_PED = 5; // the second clearance: a pending walk request is served after it
const CAR_TURN_MAX = 4; // game seconds a single waiting vehicle gets between pedestrian groups
const START_PHASE = 5; // a newly lit signal starts all-red so current movements clear first

// Edge id between a block and its neighbour in direction d (same id from either side).
export function edgeId(bx, bz, d) {
  if (d === 0) return `${bx},${bz},x`;
  if (d === 1) return `${bx - 1},${bz},x`;
  if (d === 2) return `${bx},${bz},z`;
  return `${bx},${bz - 1},z`;
}

// The two curb points of a crossing that spans a road running along `axis`.
function curbEnds(x, z, axis) {
  const w = 1.6; // sidewalk line, as in the NPC sidewalk graph
  return axis === 'x' ? [{ x, z: z - w }, { x, z: z + w }] : [{ x: x - w, z }, { x: x + w, z }];
}

export class RoadControls {
  constructor(roads) {
    this.roads = roads;
    // Junction has a pedestrian request (derived from the curb queues; tests may override).
    this.pedWaiting = (key) => this.junctionRequested(key);
    // Vehicle hooks set by the NPC system: a vehicle is on the stripes / waits at the stripes.
    this.vehicleAt = () => false;
    this.vehicleQueued = () => false;
    this.junctionBusy = () => false;
    this.reset();
  }

  reset() {
    this.crossings = new Set(); // junction edges with stripes
    this.removed = new Set(); // junction edges the player cleared (remembered)
    this.mid = new Set(); // straight blocks with a manual crossing (block keys)
    this.arms = new Map(); // junction block key -> arm bit mask at the last sync
    this.lights3 = new Map(); // junction block key -> three-way preference (kept while four-way)
    this.signals = new Map(); // junction block key -> {i, t}; live only, never saved
    this.ped = new Map(); // crossing id -> {state, t, waiting:Set, crossers:Map, passed}; live only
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
    return this.crossingIds().map((id) => this.crossingGeom(id));
  }

  // ---------- crossing identity and geometry (shared by NPCs and render) ----------
  // Ids: a junction edge "bx,bz,axis", or "m:<blockKey>" for a mid-block crossing.
  crossingIds() {
    return [...this.crossings, ...[...this.mid].map((k) => `m:${k}`)];
  }

  crossingExists(id) {
    return id.startsWith('m:') ? this.mid.has(Number(id.slice(2))) : this.crossings.has(id);
  }

  // The two blocks an edge joins, and the junction that draws it (the lower key), with the
  // direction from that junction towards the other block.
  edgeOwner(e) {
    const [bx, bz, axis] = e.split(',');
    const a = { bx: Number(bx), bz: Number(bz) };
    const b = axis === 'x' ? { bx: a.bx + 1, bz: a.bz } : { bx: a.bx, bz: a.bz + 1 };
    const ka = this.roads.key(a.bx, a.bz);
    const kb = this.roads.key(b.bx, b.bz);
    const junctions = [ka, kb].filter((k) => this.arms.has(k));
    const own = junctions.length ? Math.min(...junctions) : ka;
    return own === ka
      ? { ...a, key: ka, dir: axis === 'x' ? 0 : 2, junctions }
      : { ...b, key: kb, dir: axis === 'x' ? 1 : 3, junctions };
  }

  // {x, z, axis, ends:[p, q], junctions}: centre, the road direction it spans, and its two curbs.
  crossingGeom(id) {
    if (id.startsWith('m:')) {
      const b = this.roads.blocks.get(Number(id.slice(2)));
      const x = b.bx * ROAD_SIZE + ROAD_SIZE / 2;
      const z = b.bz * ROAD_SIZE + ROAD_SIZE / 2;
      const axis = this.mask(b.bx, b.bz) === 0b0011 ? 'x' : 'z';
      return { id, x, z, axis, ends: curbEnds(x, z, axis), junctions: [] };
    }
    const o = this.edgeOwner(id);
    const mark = this.armMark(o.bx, o.bz, o.dir);
    return { id, ...mark, ends: curbEnds(mark.x, mark.z, mark.axis), junctions: o.junctions, owner: o };
  }

  litJunctionsOf(id) {
    return id.startsWith('m:') ? [] : this.edgeOwner(id).junctions.filter((k) => this.lightsOn(k));
  }

  // ---------- pedestrian signals at every crossing (GDD p.11, test 20) ----------
  pedEntry(id) {
    let p = this.ped.get(id);
    if (!p) this.ped.set(id, (p = { state: 'idle', t: 0, waiting: new Set(), crossers: new Map(), passed: false }));
    return p;
  }

  pedJoin(id, who) {
    const p = this.pedEntry(id);
    p.mark ??= this.crossingGeom(id);
    p.waiting.add(who);
  }

  pedLeave(id, who) { this.ped.get(id)?.waiting.delete(who); }

  // Forget a resident everywhere (retired, rerouted or arrived).
  pedForget(who) {
    for (const p of this.ped.values()) {
      p.waiting.delete(who);
      p.crossers.delete(who);
    }
  }

  pedMayStart(id) { return this.ped.get(id)?.state === 'walk'; }

  pedStart(id, who, remaining, speed) {
    const p = this.pedEntry(id);
    p.waiting.delete(who);
    p.crossers.set(who, { remaining, speed });
  }

  pedProgress(id, who, remaining) {
    const c = this.ped.get(id)?.crossers.get(who);
    if (c) c.remaining = remaining;
  }

  pedDone(id, who) { this.ped.get(id)?.crossers.delete(who); }

  // Whole game seconds until the last crosser reaches the far curb (rounded up).
  clearanceLeft(p) {
    let t = 0;
    for (const c of p.crossers.values()) t = Math.max(t, c.remaining / c.speed);
    return Math.ceil(t - 1e-9);
  }

  // What both curb signals show: {figure: 'stand'|'walk', countdown: whole seconds or null}.
  pedSignal(id) {
    const p = this.ped.get(id);
    if (!p || p.state !== 'walk') {
      const countdown = p && p.state === 'clear' ? this.clearanceLeft(p) : null;
      return { figure: 'stand', countdown, state: p?.state ?? 'idle', queue: p?.waiting.size ?? 0 };
    }
    return { figure: 'walk', countdown: null, state: 'walk', queue: p.waiting.size };
  }

  // Must vehicles stop before these stripes? Committed vehicles (past the line) ignore it.
  vehicleHold(id) {
    const p = this.ped.get(id);
    if (!p) return false;
    if (p.crossers.size > 0 || p.state === 'walk' || p.state === 'clear') return true;
    // A request makes drivers yield, except where vehicle lights already decide (signalised).
    return p.state === 'requested' && this.litJunctionsOf(id).length === 0;
  }

  // During the one-car turn between groups the vehicle reports that it went through.
  notePass(id) {
    const p = this.ped.get(id);
    if (p?.state === 'car') p.passed = true;
  }

  junctionRequested(key) {
    for (const [id, p] of this.ped) {
      if (!p.waiting.size || id.startsWith('m:')) continue;
      if (this.edgeOwner(id).junctions.includes(key)) return true;
    }
    return false;
  }

  junctionCrossers(key) {
    for (const [id, p] of this.ped) {
      if (!p.crossers.size || id.startsWith('m:')) continue;
      if (this.edgeOwner(id).junctions.includes(key)) return true;
    }
    return false;
  }

  // A shared crossing needs every lit junction it touches to reach its pedestrian phase together.
  partnersReady(key) {
    for (const [id, p] of this.ped) {
      if (!p.waiting.size || id.startsWith('m:')) continue;
      const lit = this.litJunctionsOf(id);
      if (!lit.includes(key)) continue;
      for (const other of lit) {
        const s = this.signals.get(other);
        if (other !== key && !(s && (s.i === CLEAR_BEFORE_PED || s.i === PED_PHASE))) return false;
      }
    }
    return true;
  }

  // Advance every crossing's pedestrian signal (after the vehicle signals).
  advancePed(dt) {
    for (const [id, p] of this.ped) {
      const exists = this.crossingExists(id);
      if (!exists) {
        // Removed stripes: the pair goes once anyone crossing reaches the sidewalk.
        p.waiting.clear();
        if (!p.crossers.size) this.ped.delete(id);
        else p.state = 'clear';
        continue;
      }
      const lit = this.litJunctionsOf(id);
      if (lit.length) {
        const walk = lit.every((k) => {
          const s = this.signals.get(k);
          return s && s.i === PED_PHASE && s.t < T.pedStart;
        });
        const inPed = lit.some((k) => this.signals.get(k)?.i === PED_PHASE);
        p.state = walk ? 'walk' : p.crossers.size || inPed ? 'clear' : p.waiting.size ? 'requested' : 'idle';
        continue;
      }
      const next = () => {
        p.state = p.waiting.size ? 'requested' : 'idle';
        p.t = 0;
      };
      p.t += dt;
      if (p.state === 'idle') {
        if (p.waiting.size) next();
      } else if (p.state === 'requested') {
        if (!p.waiting.size) next(); // nobody left: cancel the request
        else if (!this.vehicleAt(id)) { p.state = 'walk'; p.t = 0; } // committed vehicles have passed
      } else if (p.state === 'walk') {
        if (p.t >= T.pedStart) { p.state = 'clear'; p.t = 0; }
      } else if (p.state === 'clear') {
        if (!p.crossers.size) {
          if (this.vehicleQueued(id)) Object.assign(p, { state: 'car', t: 0, passed: false });
          else next();
        }
      } else if (p.state === 'car') {
        if (p.passed || !this.vehicleQueued(id) || p.t >= CAR_TURN_MAX) next();
      }
    }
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
      for (;;) {
        if (s.i === PED_PHASE) {
          // Walk for 3 s, then hold every vehicle until the last pedestrian has crossed.
          if (s.t < T.pedStart) break;
          if (this.junctionCrossers(key)) { s.t = T.pedStart; break; }
          s.t -= T.pedStart;
          s.i = 0;
          continue;
        }
        const time = SIGNAL_PHASES[s.i].time;
        if (s.t < time) break;
        if (SIGNAL_PHASES[s.i].id === 'clear' && this.junctionBusy(key)) {
          s.t = time;
          break;
        }
        if (s.i === CLEAR_BEFORE_PED && this.pedWaiting(key)) {
          if (!this.partnersReady(key)) { s.t = time; break; } // wait for the other junction
          s.t -= time;
          s.i = PED_PHASE;
          continue;
        }
        s.t -= time;
        s.i = (s.i + 1) % SIGNAL_PHASES.length;
        if (s.i === PED_PHASE) s.i = 0;
      }
    }
    this.advancePed(dtSec);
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
