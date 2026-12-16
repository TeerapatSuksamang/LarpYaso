// Pure helpers for citizens and traffic: population scaling, pools, and road-graph routing.
import { DIRS4 } from './laneMath.js';

export const MAX_CITIZENS = 50;
export const MAX_VEHICLES = 30;

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const smoothstep = (t) => { const x = clamp(t); return x * x * (3 - 2 * x); };

// How cheerful the streets are: 1 in a happy clean city, down to ~0.3 in a miserable smoggy one.
export function mood(happiness, eco = 100) {
  const h = clamp((Number.isFinite(happiness) ? happiness : 80) / 100);
  const e = clamp((Number.isFinite(eco) ? eco : 100) / 100);
  return clamp((0.3 + 0.7 * h) * (e < 0.4 ? 0.6 + e : 1), 0.15, 1);
}

// Target number of outdoor strollers. Smooth in population and happiness, capped by the pool.
export function citizenTarget(population, happiness, eco = 100, cap = MAX_CITIZENS) {
  const pop = Math.max(0, Number.isFinite(population) ? population : 0);
  if (pop <= 0) return 0;
  const raw = Math.sqrt(pop) * 2.6 * mood(happiness, eco);
  return Math.min(cap, Math.max(1, Math.round(raw)));
}

// Walking pace multiplier: gloomy or smoggy cities shuffle a little slower (never below 70%).
export const citizenSpeedFactor = (happiness, eco = 100) => 0.7 + 0.3 * mood(happiness, eco);

// Vehicles allowed by the road network and the player's level. Level gates which tiers appear.
export function vehicleTarget(roadBlocks, activeBuildings, level, cap = MAX_VEHICLES) {
  if (roadBlocks < 2 || activeBuildings < 1) return 0;
  const byRoad = Math.round(roadBlocks * 0.7);
  const byLevel = 6 + level * 4;
  const byCity = 2 + Math.round(activeBuildings * 1.5);
  return Math.max(0, Math.min(cap, byRoad, byLevel, byCity));
}

export const unlockedVehicles = (vehicles, level) => vehicles.filter((v) => v.unlockLevel <= level);

// Fixed-size pool: everything is allocated up front, then recycled. No per-frame garbage.
export class ObjectPool {
  constructor(create, size) {
    this.items = Array.from({ length: size }, (_, i) => create(i));
    this.free = this.items.slice().reverse();
    this.active = [];
  }

  get size() { return this.items.length; }

  acquire() {
    const it = this.free.pop();
    if (!it) return null;
    this.active.push(it);
    return it;
  }

  release(it) {
    const i = this.active.indexOf(it);
    if (i < 0) return false;
    this.active[i] = this.active[this.active.length - 1];
    this.active.pop();
    this.free.push(it);
    return true;
  }
}

// Shortest block-to-block path on the road lattice (BFS). Returns flat [bx,bz,bx,bz,...] or null.
export function bfsRoute(has, sx, sz, gx, gz, limit = 6000) {
  if (!has(sx, sz) || !has(gx, gz)) return null;
  if (sx === gx && sz === gz) return [sx, sz];
  const keyOf = (x, z) => z * 4096 + x;
  const prev = new Map([[keyOf(sx, sz), -1]]);
  const queue = [keyOf(sx, sz)];
  for (let head = 0; head < queue.length && queue.length < limit; head++) {
    const cur = queue[head];
    const cx = cur % 4096;
    const cz = (cur - cx) / 4096;
    for (const [dx, dz] of DIRS4) {
      const nx = cx + dx;
      const nz = cz + dz;
      const k = keyOf(nx, nz);
      if (nx < 0 || nz < 0 || prev.has(k) || !has(nx, nz)) continue;
      prev.set(k, cur);
      if (nx === gx && nz === gz) {
        const out = [];
        for (let at = k; at !== -1; at = prev.get(at)) {
          const x = at % 4096;
          out.push(x, (at - x) / 4096);
        }
        const flat = [];
        for (let i = out.length - 2; i >= 0; i -= 2) flat.push(out[i], out[i + 1]);
        return flat;
      }
      queue.push(k);
    }
  }
  return null;
}
