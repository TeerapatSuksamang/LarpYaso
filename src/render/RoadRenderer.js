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
const BRIDGE = new THREE.Color(0xb77d5d);
const PARTS_PER_SIDE = 11; // four pier sections, skirt, four balusters and two rails
const STONE = new THREE.Color(0x65788b);
const TRIM = new THREE.Color(0xffe4ad);
const RAIL = new THREE.Color(0x287985);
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
    // Reserve only as many spans as can intersect the static river mask.
    let spans = 0;
    if (world.roads.spansWater) {
      for (let z = 0; z < ROAD_BLOCKS_Z; z++) for (let x = 0; x < ROAD_BLOCKS_X; x++) {
        if (world.roads.spansWater(x, z)) spans++;
      }
    }
    this.bridge = mk(0xffffff, Math.max(1, spans * 4 * PARTS_PER_SIDE), true);
    this.bridge.count = 0;
    this.dummy = new THREE.Object3D();
  }

  put(mesh, i, x, y, z, sx, sy, sz) {
    const d = this.dummy;
    d.position.set(x, y + sy / 2, z);
    d.scale.set(sx, sy, sz);
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
  }

  // Keep the driving and walking surfaces continuous. Only exposed sides get
  // pilings and rails, so extending a span or joining a bend opens the way.
  bridgeSide(cx, cz, dx, dz) {
    const part = (color, along, out, bottom, length, width, height) => {
      const i = this.bridge.count++;
      this.put(this.bridge, i, cx + dx * out + dz * along, bottom, cz + dz * out + dx * along,
        dx ? width : length, height, dx ? length : width);
      this.bridge.setColorAt(i, color);
    };
    // Stone pier and projecting footing, capped in sandstone.
    part(STONE, 0, 2, 0, 0.76, 0.56, 0.29);
    part(TRIM, 0, 2, 0.29, 0.62, 0.46, 0.1);
    part(STONE, 0, 2, 0.39, 0.38, 0.36, 0.81);
    part(TRIM, 0, 2, 1.2, 0.5, 0.47, 0.14);
    part(STONE, 0, 2, 0.01, ROAD_SIZE, 0.13, WALK_H - 0.02);
    for (const offset of [-1.5, -0.75, 0.75, 1.5]) {
      part(RAIL, offset, 1.96, WALK_H, 0.1, 0.1, 0.63);
    }
    part(RAIL, 0, 1.96, WALK_H + 0.22, ROAD_SIZE, 0.09, 0.08);
    part(TRIM, 0, 1.96, WALK_H + 0.63, ROAD_SIZE, 0.15, 0.12);
  }

  sync() {
    const roads = this.world.roads;
    const controls = this.world.roadControls;
    const version = `${roads.version}|${controls?.version}`;
    if (version === this.seenVersion) return;
    this.seenVersion = version;
    this.bridge.count = 0;
    let ns = 0;
    let nw = 0;
    let nz = 0;
    let nd = 0;
    for (const b of roads.blocks.values()) {
      const cx = b.bx * ROAD_SIZE + ROAD_SIZE / 2;
      const cz = b.bz * ROAD_SIZE + ROAD_SIZE / 2;
      const color = b.bridge ? BRIDGE : STREET[(b.bx + b.bz) & 1];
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
          if (b.bridge) this.bridgeSide(cx, cz, dx, dz);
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
      [this.bridge, this.bridge.count],
      [this.street, ns],
      [this.walk, nw],
      [this.stripe, nz],
      [this.dash, nd],
    ]) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }
    if (this.bridge.instanceColor) this.bridge.instanceColor.needsUpdate = true;
    if (this.street.instanceColor) this.street.instanceColor.needsUpdate = true;
  }
}
