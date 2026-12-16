import * as THREE from 'three';
import { BUILDING_BY_ID } from '../data/buildings.js';
import {
  bfsRoute, citizenSpeedFactor, citizenTarget, MAX_CITIZENS, ObjectPool, smoothstep,
} from './crowdMath.js';
import { buildCitizenProcedural, fitActor, makeShadowDisc } from './CrowdModels.js';
import {
  bezier, BLOCK, curveLength, headingYaw, lerpAngle, traversal, WALK_OFFSET,
} from './laneMath.js';
import { Y } from './Surfaces.js';

const HUMANS = ['humans/boy.glb', 'humans/girl.glb', 'humans/man.glb', 'humans/woman.glb'];
const HUMAN_HEIGHT = 1.05;
const WALK_Y = Y.walk;
const DESTINATIONS = new Set(['commercial', 'industrial', 'services']);
const BASE_SPEED = 1.15; // world units per second
const POP_TIME = 0.45;
const SPAWN_EVERY = 0.6;

const isDestination = (def) => DESTINATIONS.has(def.category) || def.id === 'park';

// Cozy chibi citizens. They pop out of connected houses, stroll along the cream sidewalk on the right-hand
// side of the road (never in the car lanes), visit a shop, factory, service building or park, and come home.
// Pooled and capped; the number outdoors follows population, happiness and air quality.
export class CitizenSystem {
  constructor({ scene, world, assets, state }) {
    this.world = world;
    this.state = state;
    this.group = new THREE.Group();
    this.group.name = 'citizens';
    scene.add(this.group);
    this.spawnTimer = 0;
    this.P = { x: 0, z: 0, tx: 0, tz: 0 };
    this.tmp = new Float64Array(8);
    this.ready = false;
    this.has = (bx, bz) => this.world.roads.has(bx, bz);

    this.pool = new ObjectPool((i) => this.makeCitizen(i), MAX_CITIZENS);
    Promise.all(HUMANS.map((p) => assets.ensureByPath(p))).then((protos) => {
      this.pool.items.forEach((c, i) => {
        const proto = protos[i % 4];
        if (!proto) return;
        c.pivot.remove(c.model);
        c.model = fitActor(proto, { height: HUMAN_HEIGHT });
        c.pivot.add(c.model);
      });
    }).finally(() => { this.ready = true; });
  }

  makeCitizen(i) {
    const root = new THREE.Group();
    const pivot = new THREE.Group();
    const model = buildCitizenProcedural(i);
    pivot.add(model);
    const shadow = makeShadowDisc(0.26, 0.2);
    shadow.position.y = 0.02;
    root.add(shadow, pivot);
    root.visible = false;
    this.group.add(root);
    return {
      root, pivot, model, shadow, state: 'off', age: 0, leg: 0, timer: 0, phase: Math.random() * 6,
      route: null, k: 0, n: 0, curve: new Float64Array(8), len: 1, s: 0, t0: 0, t1: 1,
      home: null, dest: null, door: { x: 0, z: 0 }, x: 0, z: 0, hx: 0, hz: 1, yaw: 0, pace: 1,
    };
  }

  // ---------- buildings and doors ----------
  // Road block next to a building and the point on its edge that faces that block.
  access(b) {
    const roads = this.world.roads;
    const cx = b.x0 + b.fw / 2;
    const cz = b.z0 + b.fd / 2;
    let best = null;
    let bestD = Infinity;
    const probe = (x, z) => {
      const bx = Math.floor(x / BLOCK);
      const bz = Math.floor(z / BLOCK);
      if (!roads.has(bx, bz)) return;
      const d = Math.hypot(bx * BLOCK + BLOCK / 2 - cx, bz * BLOCK + BLOCK / 2 - cz);
      if (d < bestD) { bestD = d; best = { bx, bz }; }
    };
    for (let x = b.x0 - 1; x <= b.x0 + b.fw; x++) { probe(x, b.z0 - 1); probe(x, b.z0 + b.fd); }
    for (let z = b.z0; z < b.z0 + b.fd; z++) { probe(b.x0 - 1, z); probe(b.x0 + b.fw, z); }
    if (!best) return null;
    const px = best.bx * BLOCK + BLOCK / 2;
    const pz = best.bz * BLOCK + BLOCK / 2;
    best.door = {
      x: Math.min(b.x0 + b.fw, Math.max(b.x0, px)),
      z: Math.min(b.z0 + b.fd, Math.max(b.z0, pz)),
    };
    return best;
  }

  pickTrip() {
    const homes = [];
    const dests = [];
    for (const b of this.world.buildings.values()) {
      if (b.wild || !b.active) continue;
      const def = BUILDING_BY_ID[b.defId];
      if (def.category === 'residential') { if (b.connected) homes.push(b); }
      else if (isDestination(def)) dests.push(b);
    }
    if (!homes.length || !dests.length) return null;
    for (let attempt = 0; attempt < 4; attempt++) {
      const home = homes[(Math.random() * homes.length) | 0];
      const dest = dests[(Math.random() * dests.length) | 0];
      const a = this.access(home);
      const d = this.access(dest);
      if (!a || !d) continue;
      const route = bfsRoute(this.has, a.bx, a.bz, d.bx, d.bz);
      if (!route || route.length < 4) continue; // needs at least two blocks
      return { home, dest, a, d, route };
    }
    return null;
  }

  // ---------- movement ----------
  dirAt(route, k) {
    const n = route.length / 2;
    const i = Math.max(0, Math.min(n - 2, k));
    return [Math.sign(route[(i + 1) * 2] - route[i * 2]), Math.sign(route[(i + 1) * 2 + 1] - route[i * 2 + 1])];
  }

  // Curve of traversal k: dir in = from previous block, dir out = towards next block.
  blockCurve(c, k, out) {
    const r = c.route;
    const n = c.n;
    const [dinx, dinz] = this.dirAt(r, k - 1 < 0 ? 0 : k - 1);
    const [doutx, doutz] = k >= n - 1 ? [dinx, dinz] : this.dirAt(r, k);
    traversal(out, r[k * 2] * BLOCK + BLOCK / 2, r[k * 2 + 1] * BLOCK + BLOCK / 2, dinx, dinz, doutx, doutz, WALK_OFFSET);
  }

  line(c, x0, z0, x1, z1) {
    const q = c.curve;
    q[0] = x0; q[1] = z0; q[6] = x1; q[7] = z1;
    q[2] = x0 + (x1 - x0) / 3; q[3] = z0 + (z1 - z0) / 3;
    q[4] = x0 + ((x1 - x0) * 2) / 3; q[5] = z0 + ((z1 - z0) * 2) / 3;
  }

  // Load stage k of the trip: -1 door -> sidewalk, 0..n-1 blocks, n sidewalk -> door.
  loadStage(c) {
    const { k, n } = c;
    const startDoor = c.leg === 0 ? c.homeDoor : c.destDoor;
    const endDoor = c.leg === 0 ? c.destDoor : c.homeDoor;
    c.s = 0;
    if (k === -1) {
      this.blockCurve(c, 0, this.tmp);
      bezier(this.tmp, 0.5, this.P);
      this.line(c, startDoor.x, startDoor.z, this.P.x, this.P.z);
      c.t0 = 0; c.t1 = 1;
    } else if (k < n) {
      this.blockCurve(c, k, c.curve);
      c.t0 = k === 0 ? 0.5 : 0;
      c.t1 = k === n - 1 ? 0.5 : 1;
    } else {
      this.blockCurve(c, n - 1, this.tmp);
      bezier(this.tmp, 0.5, this.P);
      this.line(c, this.P.x, this.P.z, endDoor.x, endDoor.z);
      c.t0 = 0; c.t1 = 1;
    }
    c.len = Math.max(0.3, curveLength(c.curve) * (c.t1 - c.t0));
  }

  startLeg(c, route, fromDoor, toDoor) {
    c.route = route;
    c.n = route.length / 2;
    c.k = -1;
    c.homeDoor = fromDoor;
    c.destDoor = toDoor;
    this.loadStage(c);
    bezier(c.curve, c.t0, this.P);
    c.x = this.P.x; c.z = this.P.z;
    c.hx = this.P.tx; c.hz = this.P.tz;
    c.yaw = headingYaw(c.hx, c.hz);
    this.place(c);
  }

  spawn() {
    const trip = this.pickTrip();
    if (!trip) return false;
    const c = this.pool.acquire();
    if (!c) return false;
    c.home = trip.home;
    c.dest = trip.dest;
    c.leg = 0;
    c.pace = 0.85 + Math.random() * 0.3;
    c.age = 0;
    c.state = 'in';
    c.tripDoors = [trip.a.door, trip.d.door];
    c.back = null;
    c.root.visible = true;
    c.root.scale.setScalar(0.001);
    this.startLeg(c, trip.route, trip.a.door, trip.d.door);
    return true;
  }

  place(c) {
    c.root.position.set(c.x, WALK_Y, c.z);
    c.root.rotation.y = c.yaw;
  }

  popOut(c, next) {
    c.state = next;
    c.age = 0;
  }

  release(c) {
    c.root.visible = false;
    c.state = 'off';
    c.route = null;
    c.home = null;
    c.dest = null;
    this.pool.release(c);
  }

  // The walker's current or next road block was demolished: it simply shrinks away on the spot.
  brokenRoute(c) {
    const r = c.route;
    const i = Math.max(0, Math.min(c.n - 1, c.k));
    if (!this.has(r[i * 2], r[i * 2 + 1])) return true;
    const j = Math.min(c.n - 1, i + 1);
    return !this.has(r[j * 2], r[j * 2 + 1]);
  }

  update(dt) {
    if (!this.ready) return;
    const m = this.state.metrics;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = SPAWN_EVERY;
      const target = citizenTarget(m.population, m.happiness, m.environment);
      let live = 0;
      for (const c of this.pool.active) if (c.state !== 'out' && c.state !== 'gone') live++;
      if (live < target) this.spawn();
      else if (live > target + 1) {
        const c = this.pool.active.find((x) => x.state === 'walk' || x.state === 'visit' || x.state === 'in');
        if (c) this.popOut(c, 'gone');
      }
    }
    const speedMul = citizenSpeedFactor(m.happiness, m.environment) * BASE_SPEED;
    const list = this.pool.active;
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i];
      c.age += dt;
      switch (c.state) {
        case 'in': {
          const k = smoothstep(c.age / POP_TIME);
          c.root.scale.setScalar(Math.max(0.001, k));
          if (k >= 1) c.state = 'walk';
          this.walk(c, dt, speedMul);
          break;
        }
        case 'walk':
          this.walk(c, dt, speedMul);
          break;
        case 'out':
        case 'gone': {
          const k = 1 - smoothstep(c.age / POP_TIME);
          c.root.scale.setScalar(Math.max(0.001, k));
          if (k > 0) break;
          if (c.state === 'gone') this.release(c);
          else this.finishOut(c);
          break;
        }
        case 'visit':
          if (c.age >= c.timer) this.beginReturn(c);
          break;
        default:
      }
    }
  }

  finishOut(c) {
    if (c.leg === 0) {
      // went inside the destination; wait there, then come back out
      c.state = 'visit';
      c.age = 0;
      c.timer = 3 + Math.random() * 6;
      c.root.visible = false;
    } else {
      this.release(c);
    }
  }

  beginReturn(c) {
    const a = this.access(c.dest);
    const d = this.access(c.home);
    const route = a && d ? bfsRoute(this.has, a.bx, a.bz, d.bx, d.bz) : null;
    if (!route || route.length < 4) { this.release(c); return; }
    c.leg = 1;
    c.age = 0;
    c.state = 'in';
    c.root.visible = true;
    c.root.scale.setScalar(0.001);
    this.startLeg(c, route, a.door, d.door);
  }

  walk(c, dt, speedMul) {
    if (this.brokenRoute(c)) { this.popOut(c, 'gone'); return; }
    const v = speedMul * c.pace;
    c.s += (v * dt) / c.len;
    let guard = 4;
    while (c.s >= 1 && guard-- > 0) {
      c.k++;
      if (c.k > c.n) { this.popOut(c, 'out'); c.s = 1; break; }
      this.loadStage(c);
    }
    bezier(c.curve, c.t0 + (c.t1 - c.t0) * Math.min(1, c.s), this.P);
    c.x = this.P.x;
    c.z = this.P.z;
    c.hx = this.P.tx;
    c.hz = this.P.tz;
    c.yaw = lerpAngle(c.yaw, headingYaw(c.hx, c.hz), Math.min(1, dt * 10));
    // waddle: sway (roll) and hop locked to distance walked
    c.phase += v * dt * 5.2;
    const sway = Math.sin(c.phase);
    c.pivot.rotation.z = sway * 0.17;
    c.pivot.position.y = Math.abs(sway) * 0.07;
    this.place(c);
  }

  stats() {
    const byState = {};
    for (const c of this.pool.active) byState[c.state] = (byState[c.state] ?? 0) + 1;
    return { active: this.pool.active.length, pool: this.pool.size, byState, ready: this.ready };
  }
}
