import * as THREE from 'three';
import { ROAD_BLOCKS_X, ROAD_BLOCKS_Z, ROAD_SIZE } from '../config/constants.js';
import { createArch } from './ProceduralModels.js';

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const CAP = ROAD_BLOCKS_X * ROAD_BLOCKS_Z;

const STREET = [new THREE.Color(0xe8a87c), new THREE.Color(0xdf9a6c)]; // warm terracotta, alternating per block
const SIDEWALK = 0xfbf3e4; // cream curb
const STRIPE = 0xfffaf0;
const DASH = 0xfff1cf;

const HALF = 1.2; // half street width
const STREET_H = 0.1;
const WALK_H = 0.2; // raised sidewalk

// Draws every road block with instanced meshes: terracotta street, raised cream sidewalks,
// lane dashes and zebra crosswalks at intersections. Neighbouring blocks connect automatically.
export class RoadRenderer {
  constructor(scene, world) {
    this.world = world;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.seenVersion = -1;

    const unit = new THREE.BoxGeometry(1, 1, 1);
    const mk = (color, cap, shadow = false) => {
      const m = new THREE.InstancedMesh(unit, new THREE.MeshStandardMaterial({ color, roughness: 0.95 }), cap);
      m.receiveShadow = true;
      m.castShadow = shadow;
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    };
    this.street = mk(0xffffff, CAP * 5);
    this.walk = mk(SIDEWALK, CAP * 8, true);
    this.stripe = mk(STRIPE, CAP * 16);
    this.dash = mk(DASH, CAP * 4);
    this.arches = new Map();
    this.dummy = new THREE.Object3D();
  }

  put(mesh, i, x, y, z, sx, sy, sz) {
    const d = this.dummy;
    d.position.set(x, y + sy / 2, z);
    d.scale.set(sx, sy, sz);
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
  }

  sync() {
    const roads = this.world.roads;
    if (roads.version === this.seenVersion) return;
    this.seenVersion = roads.version;
    let ns = 0;
    let nw = 0;
    let nz = 0;
    let nd = 0;
    const live = new Set();
    for (const b of roads.blocks.values()) {
      const cx = b.bx * ROAD_SIZE + ROAD_SIZE / 2;
      const cz = b.bz * ROAD_SIZE + ROAD_SIZE / 2;
      const color = STREET[(b.bx + b.bz) & 1];
      const addStreet = (x, z, sx, sz) => {
        this.put(this.street, ns, x, 0, z, sx, STREET_H, sz);
        this.street.setColorAt(ns, color);
        ns++;
      };
      addStreet(cx, cz, HALF * 2, HALF * 2);

      const has = DIRS.map(([dx, dz]) => roads.has(b.bx + dx, b.bz + dz));
      const count = has.filter(Boolean).length;
      const band = 2 - HALF; // 0.8 sidewalk depth

      DIRS.forEach(([dx, dz], i) => {
        const horiz = dx !== 0;
        if (has[i]) {
          // street arm
          addStreet(cx + dx * 1.6, cz + dz * 1.6, horiz ? 0.8 : HALF * 2, horiz ? HALF * 2 : 0.8);
          // two sidewalk corner segments flanking the arm
          for (const s of [-1, 1]) {
            const px = horiz ? cx + dx * (HALF + band / 2) : cx + s * (HALF + band / 2);
            const pz = horiz ? cz + s * (HALF + band / 2) : cz + dz * (HALF + band / 2);
            this.put(this.walk, nw++, px, 0, pz, band, WALK_H, band);
          }
          if (count >= 3) {
            // zebra crosswalk on this arm (stripes run along the street)
            for (let k = -1.5; k <= 1.5; k += 1) {
              const off = k * 0.5;
              const sx = horiz ? cx + dx * 1.55 : cx + off;
              const sz = horiz ? cz + off : cz + dz * 1.55;
              this.put(this.stripe, nz++, sx, STREET_H, sz, horiz ? 0.55 : 0.2, 0.015, horiz ? 0.2 : 0.55);
            }
          } else {
            this.put(this.dash, nd++, cx + dx * 1.35, STREET_H, cz + dz * 1.35, horiz ? 0.55 : 0.12, 0.015, horiz ? 0.12 : 0.55);
          }
        } else {
          // closed side: full-width raised sidewalk
          const px = cx + dx * (HALF + band / 2);
          const pz = cz + dz * (HALF + band / 2);
          this.put(this.walk, nw++, px, 0, pz, horiz ? band : ROAD_SIZE, WALK_H, horiz ? ROAD_SIZE : band);
        }
      });

      if (b.arch) {
        const k = roads.key(b.bx, b.bz);
        live.add(k);
        if (!this.arches.has(k)) {
          const a = createArch(b.arch);
          a.position.set(cx, WALK_H, cz);
          this.group.add(a);
          this.arches.set(k, a);
        }
      }
    }
    for (const [k, a] of this.arches) {
      if (!live.has(k)) {
        this.group.remove(a);
        this.arches.delete(k);
      }
    }
    for (const [m, n] of [
      [this.street, ns],
      [this.walk, nw],
      [this.stripe, nz],
      [this.dash, nd],
    ]) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }
    if (this.street.instanceColor) this.street.instanceColor.needsUpdate = true;
  }
}
