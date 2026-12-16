import {
  NPC_LIMITS, NPC_MAX_BUBBLES, NPC_MOTO_MAX_BLOCKS, NPC_SPEED, NPC_WALK_MAX_BLOCKS, ROAD_SIZE, VEHICLES,
} from '../config/constants.js';
import { BUILDING_BY_ID } from '../data/buildings.js';

// Representative residents (GDD p.10–11). They only illustrate the city: a visit never pays,
// heals or taxes anything. Plain data, no Three.js or DOM. Times are game seconds, so pause
// freezes them and 2× doubles them (Game passes dtMs × speed).

const WALK_SIDE = 1.6; // sidewalk centre from the road centre line
const LANE_SIDE = -0.6; // left-hand traffic (Thailand): negative = left of travel
// Names match the model: man/boy or woman/girl.
const NAMES = {
  he: ['สมชาย', 'มานะ', 'ปิติ', 'วีระ', 'ธนา', 'อรุณ', 'วิชัย', 'เอก', 'ต้น', 'บุญมี', 'กล้า'],
  she: ['สมหญิง', 'มานี', 'ชูใจ', 'ดวงใจ', 'นภา', 'ประภา', 'สุดา', 'พร', 'ฝน', 'น้ำ', 'แก้ว'],
};
const LOOKS = [['man', 0.4], ['woman', 0.4], ['boy', 0.1], ['girl', 0.1]];
const ACTIVITY_TH = {
  rest: 'พักอยู่บ้าน', work: 'ไปทำงาน', shop: 'ไปซื้อของ', park: 'ไปเดินเล่นที่สวน',
  hospital: 'ไปโรงพยาบาล', stroll: 'เดินเล่นแถวบ้าน', wait: 'รออยู่', sick: 'ป่วย พักอยู่บ้าน',
};
const TRAVEL_TH = { rest: 'กำลังกลับบ้าน' };
const INSIDE_TH = { work: 'กำลังทำงาน', shop: 'กำลังซื้อของ', park: 'พักผ่อนในสวน', hospital: 'กำลังรักษาตัว' };
export const MODE_TH = { walk: 'เดิน', moto: 'มอเตอร์ไซค์', car: 'รถยนต์' };
// Activity length in game seconds [min, max].
const STAY = { rest: [5, 10], sick: [8, 12], work: [10, 16], shop: [4, 8], park: [6, 10], hospital: [8, 8], wait: [4, 6] };
const CARE_COOLDOWN = 45; // after a hospital visit, live normally for a while even if health stays low
const SPEAKER_COOLDOWN = 15;
const LINE_COOLDOWN = 20;
const BUBBLE_TTL = 5;

const isWork = (def) => def.category === 'industrial' || def.category === 'commercial';
const isStore = (def) => def.category === 'commercial';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Draw limits for a population, interpolated between the GDD p.11 test points.
export function npcLimits(population) {
  if (population <= 0) return { walkers: 0, cars: 0, motos: 0 };
  const L = NPC_LIMITS;
  let i = L.length - 2;
  while (i > 0 && L[i].population > population) i--;
  const a = L[i];
  const b = L[i + 1];
  const t = Math.min(1, (population - a.population) / (b.population - a.population));
  const lerp = (k) => Math.round(a[k] + (b[k] - a[k]) * t);
  return { walkers: Math.min(population, Math.max(1, lerp('walkers'))), cars: lerp('cars'), motos: lerp('motos') };
}

// Travel band by road blocks between the two front entrances.
export function travelMode(blocks) {
  if (blocks <= NPC_WALK_MAX_BLOCKS) return 'walk';
  return blocks <= NPC_MOTO_MAX_BLOCKS ? 'moto' : 'car';
}

export class NpcSystem {
  constructor(state, world, bus, { seed = 7, clock = null } = {}) {
    this.clock = clock; // game seconds from the city clock; standalone use accumulates dt
    this.state = state;
    this.world = world;
    this.bus = bus;
    this.rand = mulberry32(seed);
    this.agents = [];
    this.bubbles = [];
    this.lineAt = {};
    this.nextId = 1;
    this.time = 0;
    this.dirty = true;
    this.lastHealth = null;
    this.lastPollution = null;
    bus.on('world:changed', () => { this.dirty = true; });
    bus.on('economy:tick', () => this.onTick());
    bus.on('reset', () => {
      this.agents = [];
      this.bubbles = [];
      this.lineAt = {};
      this.dirty = true;
    });
  }

  // ---------- lifecycle ----------
  update(dtMs) {
    const dt = dtMs / 1000;
    if (dt <= 0) return;
    this.time = this.clock ? this.clock() : this.time + dt;
    if (this.dirty) this.sync();
    for (const a of [...this.agents]) this.step(a, dt);
    this.updateBubbles();
  }

  // Homes with occupants (GDD p.06): an empty new house sends nobody out.
  homes() {
    return this.world.list().filter((b) => b.active && BUILDING_BY_ID[b.defId].category === 'residential'
      && this.occupants(b) > 0 && this.world.doorOf(b));
  }

  occupants(b) {
    return this.state.metrics.growth?.occupancy?.[b.id] ?? BUILDING_BY_ID[b.defId].stats.pop;
  }

  // Match the visible residents to the draw limit, rehome orphans and repair routes.
  sync() {
    this.dirty = false;
    const homes = this.homes();
    const limits = npcLimits(this.state.metrics.population);
    for (const a of [...this.agents]) {
      if (!homes.some((h) => h.id === a.homeId)) {
        const home = this.pickHome(homes);
        if (!home) this.retire(a);
        else a.homeId = home.id;
      }
    }
    for (const a of [...this.agents]) if (this.agents.includes(a)) this.repair(a);
    // retire extras, preferring residents who are indoors
    const extra = this.agents.length - limits.walkers;
    if (extra > 0) {
      const order = [...this.agents].sort((p, q) => (p.state === 'travel') - (q.state === 'travel'));
      for (const a of order.slice(0, extra)) this.retire(a);
    }
    while (this.agents.length < limits.walkers && homes.length) this.spawn(this.pickHome(homes));
    this.limits = limits;
  }

  pickHome(homes) {
    if (!homes.length) return null;
    // fill homes in proportion to capacity
    let best = null;
    let score = Infinity;
    for (const h of homes) {
      const n = this.agents.filter((a) => a.homeId === h.id).length;
      const s = (n + this.rand() * 0.1) / this.occupants(h);
      if (s < score) {
        score = s;
        best = h;
      }
    }
    return best;
  }

  spawn(home) {
    const id = this.nextId++;
    let r = this.rand();
    let look = LOOKS[0][0];
    for (const [name, w] of LOOKS) {
      if (r < w) {
        look = name;
        break;
      }
      r -= w;
    }
    const door = this.world.doorOf(home);
    const a = {
      id, look,
      name: (look === 'man' || look === 'boy' ? NAMES.he : NAMES.she)[Math.floor(this.rand() * 11)],
      child: look === 'boy' || look === 'girl',
      homeId: home.id, at: home.id, workId: null, destId: null,
      state: 'home', activity: 'rest', next: 'work', parkDone: false,
      timer: 0.5 + this.rand() * 4, // staggered first departure
      careAt: 0, lastSpeech: -Infinity, reactAt: null,
      route: null, mode: 'walk', vehicle: null, riding: false,
      pos: { x: door.x, z: door.z }, heading: 0, walked: 0,
    };
    this.agents.push(a);
    return a;
  }

  retire(a) {
    this.agents = this.agents.filter((x) => x !== a);
    this.bubbles = this.bubbles.filter((b) => b.agentId !== a.id);
    if (this.state.selected?.kind === 'npc' && this.state.selected.id === a.id) this.bus.emit('npc:changed', { id: a.id });
  }

  has(id) {
    return this.agents.some((a) => a.id === id);
  }

  get(id) {
    return this.agents.find((a) => a.id === id) ?? null;
  }

  changed(a) {
    if (this.state.selected?.kind === 'npc' && this.state.selected.id === a.id) this.bus.emit('npc:changed', { id: a.id });
  }

  // ---------- per-agent state machine ----------
  step(a, dt) {
    if (a.reactAt !== null && this.time >= a.reactAt) {
      a.reactAt = null;
      this.react(a);
    }
    if (a.state === 'travel') return this.move(a, dt);
    a.timer -= dt;
    if (a.timer <= 0) this.finish(a);
  }

  stay(a, kind) {
    const [lo, hi] = STAY[kind];
    a.timer = lo + this.rand() * (hi - lo);
  }

  // The current activity ended: record it, then choose again.
  finish(a) {
    if (a.state === 'inside') {
      if (a.activity === 'work') a.next = 'shop';
      else if (a.activity === 'shop') a.next = 'rest';
      else if (a.activity === 'hospital') {
        a.careAt = this.time + CARE_COOLDOWN;
        a.next = 'rest';
      }
    } else if (a.state === 'home' && (a.activity === 'rest' || a.activity === 'sick')) {
      if (a.activity === 'rest') a.next = 'work';
      a.parkDone = false;
    }
    this.decide(a);
  }

  // GDD p.10 priority table: the first eligible activity with an available destination.
  decide(a) {
    const m = this.state.metrics;
    const atHome = a.state === 'home' && a.at === a.homeId;
    if (Math.round(m.health) < 40 && this.time >= a.careAt) {
      const hospital = this.pickDest(a, (d) => d.id === 'hospital');
      if (hospital) return this.go(a, 'hospital', hospital);
      if (atHome) {
        a.activity = 'sick';
        a.careAt = this.time + CARE_COOLDOWN;
        this.say(a, 'sick');
        this.stay(a, 'sick');
        return this.changed(a);
      }
      return this.goHome(a);
    }
    if (a.next === 'rest') {
      if (!atHome) return this.goHome(a);
      a.activity = 'rest';
      this.stay(a, 'rest');
      return this.changed(a);
    }
    if (a.next === 'work') {
      const keep = this.world.buildings.get(a.workId);
      const work = keep && keep.active && this.world.doorOf(keep) && !a.child ? keep : this.pickDest(a, isWork);
      if (work && !a.child) {
        a.workId = work.id;
        return this.go(a, 'work', work);
      }
      a.next = 'shop'; // no workplace yet: skip to the next activity
    }
    if (Math.round(m.happiness) < 75 && !a.parkDone) {
      a.parkDone = true;
      const park = this.pickDest(a, (d) => d.id === 'park');
      if (park) return this.go(a, 'park', park);
      if (atHome) return this.stroll(a);
    }
    if (a.next === 'shop') {
      const store = this.pickDest(a, isStore);
      if (store) return this.go(a, 'shop', store);
      a.next = 'rest';
      a.wantsStore = true; // ask for one on the way home
      if (!atHome) return this.goHome(a);
    }
    if (!atHome) return this.goHome(a);
    a.activity = 'rest';
    a.next = 'work';
    this.stay(a, 'wait');
    return this.changed(a);
  }

  goHome(a) {
    const home = this.world.buildings.get(a.homeId);
    if (!home) return this.retire(a);
    return this.go(a, 'rest', home);
  }

  // Choose among the three nearest reachable destinations to vary errands.
  pickDest(a, accept) {
    const from = this.originOf(a);
    if (!from) return null;
    const options = [];
    for (const b of this.world.list()) {
      if (!b.active || b.id === a.at) continue;
      const def = BUILDING_BY_ID[b.defId];
      if (def.isTree || !accept(def)) continue;
      const door = this.world.doorOf(b);
      if (!door) continue;
      const path = this.world.roads.path(from, door);
      if (path) options.push({ b, n: path.length });
    }
    if (!options.length) return null;
    options.sort((p, q) => p.n - q.n);
    const near = options.slice(0, 3);
    return near[Math.floor(this.rand() * near.length)].b;
  }

  // Where the next trip starts: the street underfoot, else the door of the current building.
  originOf(a) {
    const street = a.onStreet && this.streetBlock(a.pos);
    if (street) return { ...street, x: a.pos.x, z: a.pos.z };
    const at = this.world.buildings.get(a.at);
    return at ? this.world.doorOf(at) : null;
  }

  // Road block under a point; door points sit on the building edge, so look half a cell around.
  streetBlock(p) {
    for (const [dx, dz] of [[0, 0], [0, -0.5], [0, 0.5], [-0.5, 0], [0.5, 0]]) {
      const b = this.world.roadBlockAt(p.x + dx, p.z + dz);
      if (this.world.roads.has(b.bx, b.bz)) return b;
    }
    return null;
  }

  go(a, activity, dest) {
    const from = this.originOf(a);
    const to = this.world.doorOf(dest);
    const route = from && to ? this.route(a, from, to) : null;
    if (!route) return this.wait(a);
    a.state = 'travel';
    a.activity = activity;
    a.destId = dest.id;
    a.route = route;
    a.mode = route.mode;
    a.vehicle = route.vehicle;
    a.onStreet = true;
    if (a.wantsStore && activity === 'rest') {
      a.wantsStore = false;
      this.say(a, 'store');
    }
    this.changed(a);
  }

  // Fallback when unhappy without a park: a short loop on a road near home.
  stroll(a) {
    const from = this.originOf(a);
    if (!from) return this.wait(a);
    const near = [...this.world.roads.blocks.values()]
      .map((b) => ({ b, n: Math.abs(b.bx - from.bx) + Math.abs(b.bz - from.bz) }))
      .filter((o) => o.n >= 1 && o.n <= 3);
    if (!near.length) return this.wait(a);
    const via = near[Math.floor(this.rand() * near.length)].b;
    const out = this.world.roads.path(from, via);
    const back = this.world.roads.path(via, from);
    if (!out || !back) return this.wait(a);
    a.state = 'travel';
    a.activity = 'stroll';
    a.destId = a.homeId;
    a.route = this.walkRoute(out.concat(back.slice(1)), from, from);
    a.mode = 'walk';
    a.vehicle = null;
    a.onStreet = true;
    this.changed(a);
  }

  wait(a) {
    a.state = 'wait';
    a.activity = 'wait';
    this.stay(a, 'wait');
    this.changed(a);
  }

  // ---------- routes ----------
  // Door to door along the road graph. Points carry ride=true where a vehicle is drawn.
  route(a, from, to) {
    const blocks = this.world.roads.path(from, to);
    if (!blocks) return null;
    let mode = a.child ? 'walk' : travelMode(blocks.length - 1);
    let vehicle = null;
    if (mode !== 'walk') {
      const lim = this.limits ?? npcLimits(this.state.metrics.population);
      const busy = this.agents.filter((x) => x !== a && x.state === 'travel' && x.mode === mode).length;
      const models = VEHICLES.filter((v) => v.kind === mode && v.unlockLevel <= this.state.level);
      if (busy >= (mode === 'car' ? lim.cars : lim.motos) || !models.length) mode = 'walk';
      else vehicle = models[Math.floor(this.rand() * models.length)].modelPath;
    }
    const r = mode === 'walk' ? this.walkRoute(blocks, from, to) : this.rideRoute(blocks, from, to);
    r.mode = mode;
    r.vehicle = vehicle;
    return r;
  }

  // Offset polyline through block centres. At a turn both offsets add up to a corner point.
  offsetLine(blocks, side) {
    const c = blocks.map((b) => ({ x: b.bx * ROAD_SIZE + ROAD_SIZE / 2, z: b.bz * ROAD_SIZE + ROAD_SIZE / 2 }));
    const normal = (p, q) => {
      const dx = Math.sign(q.x - p.x);
      const dz = Math.sign(q.z - p.z);
      return { x: -dz * side, z: dx * side };
    };
    const pts = [];
    for (let i = 0; i < c.length; i++) {
      const nin = i > 0 ? normal(c[i - 1], c[i]) : null;
      const nout = i < c.length - 1 ? normal(c[i], c[i + 1]) : null;
      if (nin && nout && nin.x === -nout.x && nin.z === -nout.z) {
        pts.push({ x: c[i].x + nin.x, z: c[i].z + nin.z }, { x: c[i].x + nout.x, z: c[i].z + nout.z }); // U-turn
        continue;
      }
      const straight = nin && nout && nin.x === nout.x && nin.z === nout.z;
      const n = straight ? nin : { x: (nin?.x ?? 0) + (nout?.x ?? 0), z: (nin?.z ?? 0) + (nout?.z ?? 0) };
      pts.push({ x: c[i].x + n.x, z: c[i].z + n.z });
    }
    return { pts, c };
  }

  walkRoute(blocks, from, to) {
    const start = { x: from.x ?? blocks[0].bx * ROAD_SIZE + 2, z: from.z ?? blocks[0].bz * ROAD_SIZE + 2 };
    const end = { x: to.x, z: to.z };
    if (blocks.length === 1) return this.finishRoute([start, end].map((p) => ({ ...p, ride: false })), 0);
    // keep to the sidewalk on the door's side of the first street
    const c0 = { x: blocks[0].bx * ROAD_SIZE + 2, z: blocks[0].bz * ROAD_SIZE + 2 };
    const c1 = { x: blocks[1].bx * ROAD_SIZE + 2, z: blocks[1].bz * ROAD_SIZE + 2 };
    const dx = Math.sign(c1.x - c0.x);
    const dz = Math.sign(c1.z - c0.z);
    const side = (start.x - c0.x) * -dz + (start.z - c0.z) * dx < 0 ? -WALK_SIDE : WALK_SIDE;
    const { pts, c } = this.offsetLine(blocks, side);
    const last = c[c.length - 1];
    const tail = pts[pts.length - 1];
    const out = [start, ...pts];
    // cross the last street if the destination door is on the far sidewalk
    if ((end.x - last.x) * (tail.x - last.x) + (end.z - last.z) * (tail.z - last.z) < 0) {
      out.push({ x: 2 * last.x - tail.x, z: 2 * last.z - tail.z });
    }
    out.push(end);
    return this.finishRoute(out.map((p) => ({ ...p, ride: false })), blocks.length - 1);
  }

  rideRoute(blocks, from, to) {
    const { pts } = this.offsetLine(blocks, LANE_SIDE);
    const out = [{ x: from.x, z: from.z, ride: false }, ...pts.map((p) => ({ ...p, ride: true })), { x: to.x, z: to.z, ride: false }];
    return this.finishRoute(out, blocks.length - 1);
  }

  finishRoute(points, blockSteps) {
    const pts = points.filter((p, i) => i === 0 || Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z) > 1e-6);
    if (pts.length === 1) pts.push({ ...pts[0] });
    return { points: pts, i: 0, t: 0, blockSteps, rerouted: false };
  }

  move(a, dt) {
    const r = a.route;
    const pts = r.points;
    let left = dt;
    while (left > 0 && r.i < pts.length - 1) {
      const p = pts[r.i];
      const q = pts[r.i + 1];
      const len = Math.hypot(q.x - p.x, q.z - p.z);
      const ride = p.ride && q.ride;
      const speed = ride ? NPC_SPEED[a.mode] : NPC_SPEED.walk;
      a.riding = ride;
      if (len > 1e-6) a.heading = Math.atan2(q.x - p.x, q.z - p.z);
      const room = len - r.t;
      if (left * speed < room) {
        r.t += left * speed;
        if (!ride) a.walked += left * speed;
        left = 0;
      } else {
        left -= room / speed;
        if (!ride) a.walked += room;
        r.i++;
        r.t = 0;
      }
    }
    const p = pts[r.i];
    const q = pts[Math.min(r.i + 1, pts.length - 1)];
    const len = Math.hypot(q.x - p.x, q.z - p.z);
    const s = len > 1e-6 ? r.t / len : 0;
    a.pos = { x: p.x + (q.x - p.x) * s, z: p.z + (q.z - p.z) * s };
    if (r.i >= pts.length - 1) this.arrive(a);
  }

  arrive(a) {
    const dest = this.world.buildings.get(a.destId);
    a.route = null;
    a.riding = false;
    a.onStreet = false;
    if (!dest) return this.wait(a);
    a.at = dest.id;
    a.state = dest.id === a.homeId ? 'home' : 'inside';
    if (a.activity === 'stroll') a.activity = 'rest';
    if (a.state === 'home') {
      a.activity = a.activity === 'sick' ? 'sick' : 'rest';
      if (a.next !== 'rest') a.next = 'rest';
      this.stay(a, 'rest');
    } else {
      this.stay(a, a.activity);
      if (a.activity === 'work' && isStore(BUILDING_BY_ID[dest.defId])) this.say(a, 'power');
    }
    this.changed(a);
  }

  // A road or building changed: keep valid trips, reroute broken ones once, otherwise rechoose.
  repair(a) {
    const street = a.onStreet && !this.streetBlock(a.pos);
    if (a.state !== 'travel') {
      if (street || !this.world.buildings.has(a.at)) {
        const home = this.world.buildings.get(a.homeId);
        if (!home) return this.retire(a);
        a.at = home.id;
        a.state = 'home';
        a.activity = 'rest';
        a.onStreet = false;
        const door = this.world.doorOf(home);
        if (door) a.pos = { x: door.x, z: door.z };
        this.stay(a, 'rest');
      }
      return;
    }
    const roads = this.world.roads;
    const r = a.route;
    const dest = this.world.buildings.get(a.destId);
    const door = dest && this.world.doorOf(dest);
    const end = r.points[r.points.length - 1];
    const onRoad = (p) => roads.has(Math.floor(p.x / ROAD_SIZE), Math.floor(p.z / ROAD_SIZE));
    const ahead = r.points.slice(r.i + 1, -1).every(onRoad);
    const here = this.streetBlock(a.pos) ?? { bx: -1, bz: -1 };
    const sameDoor = door && Math.abs(door.x - end.x) < 1e-6 && Math.abs(door.z - end.z) < 1e-6;
    if (sameDoor && ahead && (dest.active || dest.id === a.homeId)) return;
    if (!roads.has(here.bx, here.bz)) {
      // the street under them is gone: start over from home
      const home = this.world.buildings.get(a.homeId);
      const hd = home && this.world.doorOf(home);
      if (!hd) return this.retire(a);
      Object.assign(a, { state: 'home', at: home.id, route: null, riding: false, onStreet: false, pos: { x: hd.x, z: hd.z } });
      this.stay(a, 'rest');
      return this.changed(a);
    }
    if (!r.rerouted && door && (dest.active || dest.id === a.homeId)) {
      const next = this.route(a, { ...here, x: a.pos.x, z: a.pos.z }, door);
      if (next) {
        next.rerouted = true;
        a.route = next;
        a.mode = next.mode;
        a.vehicle = next.vehicle;
        return this.changed(a);
      }
    }
    // destination gone or unreachable: wait on the sidewalk, then choose again
    a.route = null;
    a.riding = false;
    a.onStreet = true;
    this.wait(a);
  }

  // ---------- speech (GDD p.10 and p.12) ----------
  lines() {
    const m = this.state.metrics;
    const has = (pred) => this.world.list().some((b) => b.active && pred(BUILDING_BY_ID[b.defId]));
    return {
      sick: { prio: 5, icon: '🤒', text: 'ไม่สบายเลย… อยากให้มีโรงพยาบาล', on: () => Math.round(m.health) < 40 && !has((d) => d.id === 'hospital') },
      power: { prio: 4, icon: '⚡', text: 'ร้านเราต้องการไฟเพิ่ม!', on: () => m.demand > 0 && m.powerRatio < 1 },
      waste: { prio: 3, icon: '🗑️', text: 'ขยะกองเต็มแล้ว!', on: () => m.waste.level >= 2 },
      pollution: { prio: 3, icon: '😷', text: 'วันนี้อากาศแย่จัง แค่ก ๆ', on: () => Math.round(m.pollution) >= 51 },
      store: { prio: 2, icon: '🛒', text: 'อยากให้มีร้านค้าใกล้บ้านจัง', on: () => !has(isStore) },
      recovery: { prio: 1, icon: '😊', text: 'ออกไปเดินเล่นได้แล้ว!', on: () => true },
      happy: { prio: 1, icon: '👋', text: 'เมืองนี้น่าอยู่จัง!', on: () => Math.round(m.happiness) >= 90 },
    };
  }

  say(a, key) {
    const line = this.lines()[key];
    if (!line || !line.on()) return false;
    if (this.time - a.lastSpeech < SPEAKER_COOLDOWN) return false;
    if (this.time - (this.lineAt[key] ?? -Infinity) < LINE_COOLDOWN) return false;
    if (this.bubbles.some((b) => b.key === key || b.agentId === a.id)) return false;
    if (this.bubbles.length >= NPC_MAX_BUBBLES) {
      const low = this.bubbles.reduce((p, q) => (q.prio < p.prio ? q : p));
      if (low.prio >= line.prio) return false;
      this.bubbles = this.bubbles.filter((b) => b !== low);
    }
    a.lastSpeech = this.time;
    this.lineAt[key] = this.time;
    this.bubbles.push({ agentId: a.id, key, prio: line.prio, icon: line.icon, text: line.text, until: this.time + BUBBLE_TTL });
    return true;
  }

  // Drop expired bubbles and requests whose problem is solved.
  updateBubbles() {
    if (!this.bubbles.length) return;
    const lines = this.lines();
    this.bubbles = this.bubbles.filter((b) => b.until > this.time && lines[b.key].on() && this.has(b.agentId));
  }

  // After each economy tick, residents react at staggered times to the latest results.
  onTick() {
    const m = this.state.metrics;
    this.improved = this.lastHealth !== null
      && (Math.round(m.health) > Math.round(this.lastHealth) || Math.round(m.pollution) <= Math.round(this.lastPollution) - 5);
    this.lastHealth = m.health;
    this.lastPollution = m.pollution;
    this.dirty = true; // arrivals change the visible resident count
    for (const a of this.agents) a.reactAt = this.time + 0.5 + this.rand() * 6;
  }

  react(a) {
    if (a.state !== 'travel') return;
    const keys = ['sick', 'waste', 'pollution'];
    if (a.activity === 'work') keys.splice(1, 0, 'power');
    if (this.improved) keys.push('recovery');
    if (this.rand() < 0.3) keys.push('happy');
    for (const k of keys) if (this.say(a, k)) return;
  }

  // ---------- read-only views ----------
  describe(id) {
    const a = this.get(id);
    if (!a) return null;
    const name = (bid) => {
      const b = this.world.buildings.get(bid);
      return b ? BUILDING_BY_ID[b.defId].th : '—';
    };
    const m = this.state.metrics;
    const label = a.state === 'inside' ? INSIDE_TH : a.state === 'travel' ? TRAVEL_TH : {};
    const doing = label[a.activity] ?? ACTIVITY_TH[a.activity];
    return {
      kind: 'npc',
      id: a.id,
      th: a.name,
      en: a.child ? 'Child' : 'Resident',
      icon: { man: '👨', woman: '👩', boy: '👦', girl: '👧' }[a.look],
      home: name(a.homeId),
      activity: doing,
      destination: a.state === 'travel' ? name(a.destId) : name(a.at),
      mode: a.state === 'travel' ? MODE_TH[a.mode] : '—',
      health: Math.round(m.health),
      happiness: Math.round(m.happiness),
      anchor: { x: a.pos.x, z: a.pos.z, h: 1.2 },
    };
  }

  // Bubbles with world positions for main.js to project.
  speech() {
    return this.bubbles.map((b) => {
      const a = this.get(b.agentId);
      return { ...b, x: a.pos.x, z: a.pos.z, visible: a.state === 'travel' };
    });
  }
}
