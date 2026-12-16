import { WORLD_CELLS_X, WORLD_CELLS_Z } from '../config/constants.js';

// Sub-cell grid (240 x 240). Stores occupancy, river mask and road-mouth mask.
// occ: 0 empty, >0 building id, -1 road
export class GridManager {
  constructor() {
    this.w = WORLD_CELLS_X;
    this.h = WORLD_CELLS_Z;
    this.occ = new Int32Array(this.w * this.h);
    this.river = new Uint8Array(this.w * this.h);
    this.mouth = new Uint8Array(this.w * this.h);
    this.generateRiver();
  }

  idx(x, z) {
    return z * this.w + x;
  }

  inBounds(x, z) {
    return x >= 0 && z >= 0 && x < this.w && z < this.h;
  }

  isRiver(x, z) {
    return this.inBounds(x, z) && this.river[this.idx(x, z)] === 1;
  }

  // Scenic river winding West -> East across the middle Plant row (z 80..159).
  riverCenterZ(x) {
    return 134 + 7 * Math.sin(x * 0.045 + 0.6) + 3 * Math.sin(x * 0.13);
  }

  riverHalfWidth(x) {
    return 4.5 + 1.2 * Math.sin(x * 0.07);
  }

  generateRiver() {
    this.river.fill(0);
    for (let x = 0; x < this.w; x++) {
      const cz = this.riverCenterZ(x + 0.5);
      const hw = this.riverHalfWidth(x + 0.5);
      for (let z = 0; z < this.h; z++) {
        if (Math.abs(z + 0.5 - cz) <= hw) this.river[this.idx(x, z)] = 1;
      }
    }
  }

  fillRect(x0, z0, w, d, value) {
    for (let z = z0; z < z0 + d; z++) {
      for (let x = x0; x < x0 + w; x++) this.occ[this.idx(x, z)] = value;
    }
  }

  // true when every cell in the rect satisfies fn(index)
  rectEvery(x0, z0, w, d, fn) {
    for (let z = z0; z < z0 + d; z++) {
      for (let x = x0; x < x0 + w; x++) {
        if (!fn(this.idx(x, z), x, z)) return false;
      }
    }
    return true;
  }

  // true when any 4-neighbour perimeter cell around the rect satisfies fn(x, z)
  touches(x0, z0, w, d, fn) {
    for (let x = x0; x < x0 + w; x++) {
      if (this.inBounds(x, z0 - 1) && fn(x, z0 - 1)) return true;
      if (this.inBounds(x, z0 + d) && fn(x, z0 + d)) return true;
    }
    for (let z = z0; z < z0 + d; z++) {
      if (this.inBounds(x0 - 1, z) && fn(x0 - 1, z)) return true;
      if (this.inBounds(x0 + w, z) && fn(x0 + w, z)) return true;
    }
    return false;
  }

  // true when a cell just outside the FRONT edge satisfies fn(x, z).
  // Models face +Z and render with rotation.y = rot × 90°, so the front is
  // rot 0 → +Z (z0+d), 1 → +X (x0+w), 2 → −Z (z0−1), 3 → −X (x0−1).
  touchesFront(x0, z0, w, d, rot, fn) {
    const along = rot % 2 === 0;
    const line = [z0 + d, x0 + w, z0 - 1, x0 - 1][rot];
    const [from, to] = along ? [x0, x0 + w] : [z0, z0 + d];
    for (let i = from; i < to; i++) {
      const [x, z] = along ? [i, line] : [line, i];
      if (this.inBounds(x, z) && fn(x, z)) return true;
    }
    return false;
  }

  clearOccupancy() {
    this.occ.fill(0);
    this.mouth.fill(0);
  }
}
