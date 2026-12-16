import { Y } from './Surfaces.js';
import * as THREE from 'three';
import { ROAD_BLOCKS_X, ROAD_BLOCKS_Z, ROAD_SIZE } from '../config/constants.js';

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
const STREET_H = Y.street;
const WALK_H = Y.walk; // raised sidewalk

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
    const controls = this.world.roadControls;
    const version = `${roads.version}|${controls?.version}`;
    if (version === this.seenVersion) return;
    this.seenVersion = version;
    let ns = 0;
    let nw = 0;
    let nz = 0;
    let nd = 0;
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

      // Emit each sidewalk corner once, even at bends and junctions.
      for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) {
        this.put(this.walk, nw++, cx + x, 0, cz + z, band, WALK_H, band);
      }
      DIRS.forEach(([dx, dz], i) => {
        const horiz = dx !== 0;
        if (has[i]) {
          // street arm
          addStreet(cx + dx * 1.6, cz + dz * 1.6, horiz ? 0.8 : HALF * 2, horiz ? HALF * 2 : 0.8);
          // Junction arms get crossings from RoadControls (below); other arms get a lane dash.
          if (count < 3) {
            this.put(this.dash, nd++, cx + dx * 1.35, Y.marking, cz + dz * 1.35, horiz ? 0.55 : 0.12, 0.015, horiz ? 0.12 : 0.55);
          }
        } else {
          // closed side: fill only the gap between corners
          const px = cx + dx * (HALF + band / 2);
          const pz = cz + dz * (HALF + band / 2);
          this.put(this.walk, nw++, px, 0, pz, horiz ? band : HALF * 2, WALK_H, horiz ? HALF * 2 : band);
        }
      });
    }
    // Zebra crossings (stripes run along the street, spanning sidewalk to sidewalk).
    for (const mark of controls ? controls.markings() : []) {
      const horiz = mark.axis === 'x';
      for (let k = -1.5; k <= 1.5; k += 1) {
        const off = k * 0.5;
        const sx = horiz ? mark.x : mark.x + off;
        const sz = horiz ? mark.z + off : mark.z;
        this.put(this.stripe, nz++, sx, Y.marking, sz, horiz ? 0.55 : 0.2, 0.015, horiz ? 0.2 : 0.55);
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
