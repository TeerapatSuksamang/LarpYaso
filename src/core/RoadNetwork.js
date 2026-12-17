import {
  MAIN_ROAD_BX_END,
  MAIN_ROAD_BX_START,
  MAIN_ROAD_BZ,
  ROAD_BLOCKS_X,
  ROAD_BLOCKS_Z,
  ROAD_SIZE,
} from '../config/constants.js';

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

// Road blocks are 4x4 and live on a 4-cell lattice (bx, bz). They stay one connected
// graph rooted at the city entrance tile.
export class RoadNetwork {
  constructor(grid, plants) {
    this.grid = grid;
    this.plants = plants;
    this.blocks = new Map(); // key -> {bx, bz, arch: null|'entrance'|'exit', bridge}
    this.mouths = []; // open dead-end continuation blocks [{bx,bz}]
    this.version = 0;
    this.seed();
  }

  key(bx, bz) {
    return bz * ROAD_BLOCKS_X + bx;
  }

  has(bx, bz) {
    return this.inLattice(bx, bz) && this.blocks.has(this.key(bx, bz));
  }

  get(bx, bz) {
    return this.inLattice(bx, bz) ? this.blocks.get(this.key(bx, bz)) ?? null : null;
  }

  inLattice(bx, bz) {
    return bx >= 0 && bz >= 0 && bx < ROAD_BLOCKS_X && bz < ROAD_BLOCKS_Z;
  }

  seed() {
    this.blocks.clear();
    for (let bx = MAIN_ROAD_BX_START; bx <= MAIN_ROAD_BX_END; bx++) {
      const arch = bx === MAIN_ROAD_BX_START ? 'entrance' : bx === MAIN_ROAD_BX_END ? 'exit' : null;
      this.attach(bx, MAIN_ROAD_BZ, arch);
    }
    this.recomputeMouths();
  }

  reset() {
    this.seed();
    this.version++;
  }

  // Derived on attachment, including save restoration. The river mask stays intact below the deck.
  spansWater(bx, bz) {
    return !this.grid.rectEvery(bx * ROAD_SIZE, bz * ROAD_SIZE, ROAD_SIZE, ROAD_SIZE, i => !this.grid.river[i]);
  }

  // low-level: add block + mark occupancy
  attach(bx, bz, arch = null) {
    this.blocks.set(this.key(bx, bz), { bx, bz, arch, bridge: this.spansWater(bx, bz) });
    this.grid.fillRect(bx * ROAD_SIZE, bz * ROAD_SIZE, ROAD_SIZE, ROAD_SIZE, -1);
  }

  // low-level: remove block + clear occupancy
  detach(bx, bz) {
    const b = this.get(bx, bz);
    this.blocks.delete(this.key(bx, bz));
    this.grid.fillRect(bx * ROAD_SIZE, bz * ROAD_SIZE, ROAD_SIZE, ROAD_SIZE, 0);
    return b;
  }

  neighborCount(bx, bz) {
    let n = 0;
    for (const [dx, dz] of DIRS) if (this.has(bx + dx, bz + dz)) n++;
    return n;
  }

  neighborMask(bx, bz) {
    return DIRS.map(([dx, dz]) => this.has(bx + dx, bz + dz));
  }

  canPlace(bx, bz) {
    if (!this.inLattice(bx, bz)) return { ok: false, reason: 'อยู่นอกแผนที่' };
    const x0 = bx * ROAD_SIZE;
    const z0 = bz * ROAD_SIZE;
    if (!this.plants.isCellUnlocked(x0, z0)) return { ok: false, reason: 'Plant นี้ยังล็อกอยู่ — ซื้อปลดล็อกก่อน' };
    if (this.has(bx, bz)) return { ok: false, reason: 'มีถนนอยู่แล้ว', silent: true };
    const free = this.grid.rectEvery(x0, z0, ROAD_SIZE, ROAD_SIZE, (i) => this.grid.occ[i] === 0);
    if (!free) return { ok: false, reason: 'ทับอาคารหรือต้นไม้' };
    let touching = false;
    for (const [dx, dz] of DIRS) if (this.has(bx + dx, bz + dz)) touching = true;
    if (!touching) return { ok: false, reason: 'ถนนต้องเชื่อมต่อกับเครือข่ายถนนเดิม' };
    return { ok: true, bridge: this.spansWater(bx, bz) };
  }

  place(bx, bz) {
    this.attach(bx, bz, null);
    this.version++;
  }

  // BFS from the entrance tile: are all blocks reachable?
  isConnected() {
    let start = null;
    for (const b of this.blocks.values()) if (b.arch === 'entrance') start = b;
    if (!start) return false;
    const seen = new Set([this.key(start.bx, start.bz)]);
    const queue = [start];
    while (queue.length) {
      const cur = queue.pop();
      for (const [dx, dz] of DIRS) {
        const nx = cur.bx + dx;
        const nz = cur.bz + dz;
        const k = this.key(nx, nz);
        if (this.inLattice(nx, nz) && this.blocks.has(k) && !seen.has(k)) {
          seen.add(k);
          queue.push(this.blocks.get(k));
        }
      }
    }
    return seen.size === this.blocks.size;
  }

  // Shortest four-way route between two blocks (GDD p.11), inclusive. Null when unreachable.
  path(from, to) {
    if (!this.has(from.bx, from.bz) || !this.has(to.bx, to.bz)) return null;
    const goal = this.key(to.bx, to.bz);
    const prev = new Map([[this.key(from.bx, from.bz), -1]]);
    const queue = [from];
    for (let i = 0; i < queue.length; i++) {
      const cur = queue[i];
      const ck = this.key(cur.bx, cur.bz);
      if (ck === goal) {
        const out = [];
        for (let k = ck; k !== -1; k = prev.get(k)) {
          const b = this.blocks.get(k);
          out.push({ bx: b.bx, bz: b.bz });
        }
        return out.reverse();
      }
      for (const [dx, dz] of DIRS) {
        const nx = cur.bx + dx;
        const nz = cur.bz + dz;
        if (!this.has(nx, nz)) continue;
        const k = this.key(nx, nz);
        if (prev.has(k)) continue;
        prev.set(k, ck);
        queue.push({ bx: nx, bz: nz });
      }
    }
    return null;
  }

  // Dead-end roads keep a free 4x4 "mouth" in front of them. Buildings may not cover it.
  recomputeMouths() {
    const g = this.grid;
    g.mouth.fill(0);
    this.mouths.length = 0;
    for (const b of this.blocks.values()) {
      if (b.arch) continue;
      let count = 0;
      let dx = 0;
      let dz = 0;
      for (const [ddx, ddz] of DIRS) {
        if (this.has(b.bx + ddx, b.bz + ddz)) {
          count++;
          dx = ddx;
          dz = ddz;
        }
      }
      if (count !== 1) continue;
      const mx = b.bx - dx;
      const mz = b.bz - dz;
      if (!this.inLattice(mx, mz)) continue;
      const x0 = mx * ROAD_SIZE;
      const z0 = mz * ROAD_SIZE;
      if (!this.plants.isCellUnlocked(x0, z0)) continue;
      if (!g.rectEvery(x0, z0, ROAD_SIZE, ROAD_SIZE, (i) => g.occ[i] === 0)) continue;
      this.mouths.push({ bx: mx, bz: mz });
      for (let z = z0; z < z0 + ROAD_SIZE; z++) for (let x = x0; x < x0 + ROAD_SIZE; x++) g.mouth[g.idx(x, z)] = 1;
    }
  }
}
