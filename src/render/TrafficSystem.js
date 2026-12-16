import * as THREE from 'three';
import { VEHICLES } from '../config/constants.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { MAX_VEHICLES, ObjectPool, smoothstep, unlockedVehicles, vehicleTarget } from './crowdMath.js';
import { buildVehicleProcedural, CAR_COLORS, fitActor, makeShadowDisc, VEHICLE_SPECS } from './CrowdModels.js';
import {
  bezier, BLOCK, curveLength, DIRS4, followSpeed, headingYaw, latX, latZ, LANE_OFFSET, leadGap, lerpAngle, traversal,
} from './laneMath.js';
import { Y } from './Surfaces.js';

// Which toy shape stands in for each VEHICLES entry (tiers themselves are defined in constants.js).
const KIND = {
  'cars/classic_car.glb': 'compact',
  'cars/old_scooter.glb': 'scooter',
  'cars/old_pickup_truck.glb': 'pickup',
  'cars/delivery_rider.glb': 'scooter',
  'cars/old_wagon.glb': 'van',
  'cars/modern_suv.glb': 'van',
  'cars/electric_scooter.glb': 'scooter',
  'cars/modern_electric_car.glb': 'sedan',
};
// Art that faces another way than +Z can be turned here (radians).
const GLB_YAW = {};
const SPEED = { scooter: 2.7, compact: 2.2, sedan: 2.3, pickup: 2.0, van: 1.9 };
const STOP_GAP = 1.5;
const SLOW_GAP = 3.0;
const FADE_IN = 0.6; // seconds
const FADE_OUT = 0.4;
const SPAWN_EVERY = 0.7;
const GRIDLOCK_AFTER = 3;
const MIN_SPAWN_DIST = 2.2;
const kindOf = (v) => KIND[v.modelPath] ?? 'compact';

// Two-lane toy traffic on the 4x4 road lattice. Cars drive on the right-hand lane of each block,
// follow smooth bezier turns through junctions, and swing round a 180° arc at dead ends.
// Everything is pooled: no per-frame allocation, and a car only disappears when the very block it is
// standing on is demolished.
export class TrafficSystem {
  constructor({ scene, world, assets, state }) {
    this.world = world;
    this.state = state;
    this.group = new THREE.Group();
    this.group.name = 'traffic';
    scene.add(this.group);
    this.protos = new Map();
    this.freeModels = new Map(); // modelPath -> [Group]
    this.ready = false;
    this.spawnTimer = 0;
    this.activeBuildings = 0;
    this.P = { x: 0, z: 0, tx: 0, tz: 0 };
    this.tmp = new Float64Array(8);

    this.pool = new ObjectPool((i) => this.makeCar(i), MAX_VEHICLES);
    Promise.all(VEHICLES.map((v) => assets.ensureByPath(v.modelPath).then((p) => p && this.protos.set(v.modelPath, p))))
      .finally(() => { this.ready = true; });
  }

  makeCar(id) {
    const root = new THREE.Group();
    root.visible = false;
    const shadow = makeShadowDisc(0.55, 0.9);
    shadow.position.y = 0.02;
    root.add(shadow);
    this.group.add(root);
    return {
      id, wait: 0, root, shadow, model: null, vehicle: null, kind: 'compact', state: 'off', age: 0,
      curve: new Float64Array(8), len: 4, t: 0, bx: 0, bz: 0, nbx: 0, nbz: 0, pbx: 0, pbz: 0,
      dinx: 1, dinz: 0, doutx: 1, doutz: 0, x: 0, z: 0, hx: 1, hz: 0, yaw: 0, speed: 0, desired: 2,
    };
  }

  // Cached model per vehicle type; created once, then handed back and forth.
  takeModel(v, seed) {
    const free = this.freeModels.get(v.modelPath);
    if (free?.length) return free.pop();
    const kind = kindOf(v);
    const proto = this.protos.get(v.modelPath);
    if (proto) return fitActor(proto, { length: VEHICLE_SPECS[kind].l, yaw: GLB_YAW[v.modelPath] ?? 0 });
    return buildVehicleProcedural(kind, seed % CAR_COLORS.length);
  }

  giveModel(car) {
    if (!car.model) return;
    car.root.remove(car.model);
    const list = this.freeModels.get(car.vehicle.modelPath) ?? [];
    list.push(car.model);
    this.freeModels.set(car.vehicle.modelPath, list);
    car.model = null;
  }

  // ----- graph helpers -----
  has(bx, bz) { return this.world.roads.has(bx, bz); }

  center(b) { return b * BLOCK + BLOCK / 2; }

  // Start the traversal of block (car.bx, car.bz) entering with heading din. Picks the exit now.
  beginBlock(car) {
    const { bx, bz, dinx, dinz } = car;
    let n = 0;
    let weight = 0;
    const roads = this.world.roads;
    for (const [dx, dz] of DIRS4) {
      if (dx === -dinx && dz === -dinz) continue;
      if (!roads.has(bx + dx, bz + dz)) continue;
      weight += dx === dinx && dz === dinz ? 3 : 1;
      n++;
    }
    let doutx = -dinx;
    let doutz = -dinz; // no way on: dead end, so turn round
    if (n > 0) {
      let pick = Math.random() * weight;
      for (const [dx, dz] of DIRS4) {
        if (dx === -dinx && dz === -dinz) continue;
        if (!roads.has(bx + dx, bz + dz)) continue;
        pick -= dx === dinx && dz === dinz ? 3 : 1;
        if (pick <= 0) { doutx = dx; doutz = dz; break; }
        doutx = dx; doutz = dz;
      }
    }
    car.doutx = doutx;
    car.doutz = doutz;
    car.nbx = bx + doutx;
    car.nbz = bz + doutz;
    traversal(car.curve, this.center(bx), this.center(bz), dinx, dinz, doutx, doutz, LANE_OFFSET);
    car.len = Math.max(0.5, curveLength(car.curve));
    car.t = 0;
  }

  spawn(level) {
    const roads = this.world.roads;
    const blocks = [...roads.blocks.values()];
    if (!blocks.length) return false;
    const tiers = unlockedVehicles(VEHICLES, level);
    if (!tiers.length) return false;
    for (let attempt = 0; attempt < 6; attempt++) {
      const b = blocks[(Math.random() * blocks.length) | 0];
      const dirs = DIRS4.filter(([dx, dz]) => roads.has(b.bx + dx, b.bz + dz));
      if (!dirs.length) continue;
      const [dx, dz] = dirs[(Math.random() * dirs.length) | 0];
      traversal(this.tmp, this.center(b.bx), this.center(b.bz), dx, dz, dx, dz, LANE_OFFSET);
      bezier(this.tmp, 0.5, this.P);
      if (this.crowded(this.P.x, this.P.z)) continue;
      const car = this.pool.acquire();
      if (!car) return false;
      const v = tiers[(Math.random() * tiers.length) | 0];
      car.vehicle = v;
      car.kind = kindOf(v);
      car.model = this.takeModel(v, (Math.random() * 97) | 0);
      car.root.add(car.model);
      car.bx = b.bx; car.bz = b.bz; car.dinx = dx; car.dinz = dz;
      car.pbx = b.bx - dx; car.pbz = b.bz - dz;
      this.beginBlock(car);
      car.t = 0.5;
      car.desired = SPEED[car.kind] * (0.9 + Math.random() * 0.2);
      car.speed = 0;
      car.age = 0;
      car.state = 'in';
      car.x = this.P.x; car.z = this.P.z; car.hx = this.P.tx; car.hz = this.P.tz;
      car.yaw = headingYaw(car.hx, car.hz);
      car.root.visible = true;
      car.root.scale.setScalar(0.001);
      this.place(car);
      return true;
    }
    return false;
  }

  crowded(x, z) {
    for (const c of this.pool.active) if (Math.hypot(c.x - x, c.z - z) < MIN_SPAWN_DIST) return true;
    return false;
  }

  retire(car) {
    if (car.state === 'out') return;
    car.state = 'out';
    car.age = 0;
  }

  release(car) {
    this.giveModel(car);
    car.root.visible = false;
    car.state = 'off';
    this.pool.release(car);
  }

  // The road under the car's *next* block was demolished: turn back inside this block along the opposite lane.
  turnBack(car) {
    const cx = this.center(car.bx);
    const cz = this.center(car.bz);
    const c = car.curve;
    const ex = cx - car.dinx * (BLOCK / 2) + latX(-car.dinx, -car.dinz, LANE_OFFSET);
    const ez = cz - car.dinz * (BLOCK / 2) + latZ(-car.dinx, -car.dinz, LANE_OFFSET);
    const reach = Math.max(0.8, Math.hypot(ex - car.x, ez - car.z) * 0.45);
    c[0] = car.x; c[1] = car.z;
    c[2] = car.x + car.hx * reach; c[3] = car.z + car.hz * reach;
    c[4] = ex + car.dinx * reach; c[5] = ez + car.dinz * reach;
    c[6] = ex; c[7] = ez;
    car.doutx = -car.dinx;
    car.doutz = -car.dinz;
    car.nbx = car.pbx;
    car.nbz = car.pbz;
    car.len = Math.max(0.5, curveLength(c));
    car.t = 0;
  }

  place(car) {
    car.root.position.set(car.x, Y.street, car.z);
    car.root.rotation.y = car.yaw;
  }

  update(dt) {
    if (!this.ready) return;
    const level = this.state.level;
    const roads = this.world.roads;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = SPAWN_EVERY;
      let active = 0;
      for (const b of this.world.buildings.values()) if (!b.wild && b.active && BUILDING_BY_ID[b.defId].category !== 'infrastructure') active++;
      this.activeBuildings = active;
      const target = vehicleTarget(roads.blocks.size, active, level);
      const live = this.pool.active.filter((c) => c.state !== 'out').length;
      if (live < target) this.spawn(level);
      else if (live > target) this.retire(this.pool.active.find((c) => c.state !== 'out'));
    }

    const list = this.pool.active;
    for (let i = list.length - 1; i >= 0; i--) {
      const car = list[i];
      car.age += dt;
      if (car.state === 'out') {
        const k = 1 - smoothstep(car.age / FADE_OUT);
        car.root.scale.setScalar(Math.max(0.001, k));
        if (k <= 0) this.release(car);
        continue;
      }
      // Only the tile directly underneath removes a car.
      if (!roads.has(car.bx, car.bz)) { this.retire(car); continue; }
      if (!roads.has(car.nbx, car.nbz)) {
        if (roads.has(car.pbx, car.pbz) && car.t < 0.98 && !(car.doutx === -car.dinx && car.doutz === -car.dinz)) this.turnBack(car);
      }
      if (car.state === 'in') {
        const k = smoothstep(car.age / FADE_IN);
        car.root.scale.setScalar(Math.max(0.001, k));
        if (k >= 1) car.state = 'run';
      }
      this.drive(car, list, dt);
    }
  }

  drive(car, list, dt) {
    // spacing: slow behind the nearest car ahead in the same lane
    let gap = Infinity;
    for (let j = 0; j < list.length; j++) {
      const o = list[j];
      if (o === car || o.state === 'out') continue;
      const g = leadGap(car.x, car.z, car.hx, car.hz, o.x, o.z, o.hx, o.hz);
      if (g === Infinity || g >= gap) continue;
      // two cars that each see the other ahead (in the middle of a junction): only the higher id waits
      if (o.id < car.id && leadGap(o.x, o.z, o.hx, o.hz, car.x, car.z, car.hx, car.hz) !== Infinity) continue;
      gap = g;
    }
    // gridlock breaker: after a long stop, edge forward and let the queue clear
    car.wait = car.speed < 0.05 && gap < SLOW_GAP ? car.wait + dt : Math.max(0, car.wait - dt);
    if (car.wait > GRIDLOCK_AFTER) {
      gap = Infinity;
      if (car.wait > GRIDLOCK_AFTER + 1.2) car.wait = 0;
    }
    const target = followSpeed(gap, car.desired, STOP_GAP, SLOW_GAP);
    car.speed += (target - car.speed) * Math.min(1, dt * (target < car.speed ? 7 : 2.5));

    car.t += (car.speed * dt) / car.len;
    let guard = 3;
    while (car.t >= 1 && guard-- > 0) {
      // arrive in the next block
      const nx = car.nbx;
      const nz = car.nbz;
      if (!this.has(nx, nz)) { this.retire(car); return; }
      car.pbx = car.bx; car.pbz = car.bz;
      car.bx = nx; car.bz = nz;
      car.dinx = car.doutx; car.dinz = car.doutz;
      this.beginBlock(car);
    }
    bezier(car.curve, Math.min(1, car.t), this.P);
    car.x = this.P.x;
    car.z = this.P.z;
    car.hx = this.P.tx;
    car.hz = this.P.tz;
    car.yaw = lerpAngle(car.yaw, headingYaw(car.hx, car.hz), Math.min(1, dt * 12));
    this.place(car);
  }

  stats() {
    const byKind = {};
    for (const c of this.pool.active) byKind[c.kind] = (byKind[c.kind] ?? 0) + 1;
    return { active: this.pool.active.length, pool: this.pool.size, byKind, ready: this.ready };
  }
}
