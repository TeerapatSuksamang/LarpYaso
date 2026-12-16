import { Y } from './Surfaces.js';
import { FX, addWilt } from './fxShared.js';
import * as THREE from 'three';
import { PLANTS_X, PLANT_COUNT, PLANT_SIZE, WORLD_CELLS_X, WORLD_CELLS_Z } from '../config/constants.js';

const hex = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];

// Palette (cozy toy-town)
const MEADOW = [0x8ee04a, 0x7bd138];
const MEADOW_LOCKED = [0xa9c58f, 0x9ebb85];
const WATER = { edge: 0x6fe3ef, mid: 0x4dd4e8, lockedEdge: 0x9fd2d8, lockedMid: 0x8ec7d0 };
const STONE = { top: 0xdce8ec, inner: 0xbfd3da, outer: 0xcddde2, lockedTop: 0xc4cdc9, lockedInner: 0xaab7b5, lockedOuter: 0xb6c1bd };
const BANK_H = Y.bank;
const WATER_H = Y.water;

// 2x2 texture repeated so every texel is exactly one sub-cell (crisp COC-style checkerboard).
function checker(light, dark) {
  const l = hex(light);
  const d = hex(dark);
  const data = new Uint8Array([...l, 255, ...d, 255, ...d, 255, ...l, 255]);
  const tex = new THREE.DataTexture(data, 2, 2, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(PLANT_SIZE / 2, PLANT_SIZE / 2);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// UVs store distance downstream and signed distance across the channel (-1..1).
// Use the same continuous coordinates at shared vertices to keep the surface
// watertight. Standard material retains the terrain lighting and shadows.
function riverMaterial(time) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.riverTime = time;
    const header = 'uniform float riverTime; varying vec2 vFlow;\n';
    shader.vertexShader = header + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vFlow = uv;
      float swell = sin(uv.x * 0.94 - riverTime * 1.25 + uv.y * 3.0);
      float wave = sin(uv.x * 1.75 - riverTime * 2.15 - uv.y * 5.0);
      transformed.y += 0.026 * swell + 0.015 * wave;
    `);
    shader.fragmentShader = header + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float x = vFlow.x;
      float z = vFlow.y;
      float drift = x - riverTime * 0.85;
      float bend = sin(1.45 * drift + 4.0 * z) + 0.5 * sin(2.4 * x - riverTime);
      float surface = z + 0.023 * bend;
      float light = 0.5 + 0.5 * sin(1.25 * drift + 10.0 * surface + sin(2.8 * z - riverTime));
      diffuseColor.rgb *= 0.91 + 0.16 * light;
      diffuseColor.rgb += vec3(0.11, 0.16, 0.16) * pow(light, 4.0);

      // Broken foam ribbons curl along both banks. Fade subpixel lines at distance.
      float edge = abs(abs(surface) - 0.79 - 0.035 * sin(drift * 0.83));
      float aa = max(0.002, fwidth(surface));
      float foam = 1.0 - smoothstep(0.006, 0.019 + aa, edge);
      foam *= smoothstep(-0.55, 0.48, sin(drift * 1.6 + z * 3.0) + 0.3 * bend);

      // Short tapered glints slide faster in the centre of the stream.
      float lane = surface * 3.6 + 0.12 * sin(1.3 * x - riverTime * 1.7);
      float phase = x * 1.12 - riverTime * 1.45 + floor(lane) * 7.9;
      float taper = smoothstep(0.3, 1.0, sin(phase + sin(phase * 0.43)));
      float glint = 1.0 - smoothstep(0.012, 0.048 + aa * 3.6, abs(fract(lane) - 0.5));
      glint *= taper * (1.0 - smoothstep(0.55, 0.8, abs(z)));
      float shine = (0.80 * foam + 0.62 * glint) / (1.0 + 12.0 * aa);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.15, 1.28, 1.32), shine);
    `);
  };
  return mat;
}

// Ground: lime checkerboard Plants (no grid lines), turquoise river with stone canal banks,
// and a floating-island base.
export class TerrainRenderer {
  constructor(scene, world) {
    this.world = world;
    this.group = new THREE.Group();
    scene.add(this.group);

    // Grass yellows with pollution (GDD p.08); Atmosphere.js drives FX.grassWilt.
    this.matUnlocked = addWilt(new THREE.MeshStandardMaterial({ map: checker(...MEADOW), roughness: 1 }), FX.grassWilt);
    this.matLocked = addWilt(new THREE.MeshStandardMaterial({ map: checker(...MEADOW_LOCKED), roughness: 1 }), FX.grassWilt);
    this.borderMat = new THREE.MeshStandardMaterial({ color: 0xffd04a, emissive: 0xe0a21b, emissiveIntensity: 0.6, roughness: 0.5 });
    this.riverTime = { value: 0 };
    this.waterMat = riverMaterial(this.riverTime);

    this.planes = [];
    this.borders = [];
    const planeGeo = new THREE.PlaneGeometry(PLANT_SIZE, PLANT_SIZE);
    for (let i = 0; i < PLANT_COUNT; i++) {
      const px = i % PLANTS_X;
      const pz = Math.floor(i / PLANTS_X);
      const cx = px * PLANT_SIZE + PLANT_SIZE / 2;
      const cz = pz * PLANT_SIZE + PLANT_SIZE / 2;
      const m = new THREE.Mesh(planeGeo, this.matLocked);
      m.rotation.x = -Math.PI / 2;
      m.position.set(cx, Y.grass, cz);
      m.receiveShadow = true;
      this.group.add(m);
      this.planes.push(m);

      const frame = new THREE.Group();
      const t = 1.0;
      const parts = [
        [PLANT_SIZE, t, 0, -(PLANT_SIZE - t) / 2],
        [PLANT_SIZE, t, 0, (PLANT_SIZE - t) / 2],
        [t, PLANT_SIZE - 2 * t, -(PLANT_SIZE - t) / 2, 0],
        [t, PLANT_SIZE - 2 * t, (PLANT_SIZE - t) / 2, 0],
      ];
      for (const [w, d, ox, oz] of parts) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, Y.border, d), this.borderMat);
        b.position.set(ox, Y.border / 2, oz);
        frame.add(b);
      }
      frame.position.set(cx, 0, cz);
      frame.visible = false;
      this.group.add(frame);
      this.borders.push(frame);
    }

    // floating island base
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD_CELLS_X + 1.2, 5, WORLD_CELLS_Z + 1.2),
      new THREE.MeshStandardMaterial({ color: 0xd2a97a, roughness: 1 }),
    );
    base.position.set(WORLD_CELLS_X / 2, -2.55, WORLD_CELLS_Z / 2);
    base.receiveShadow = true;
    this.group.add(base);
    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD_CELLS_X + 1.6, 1.2, WORLD_CELLS_Z + 1.6),
      addWilt(new THREE.MeshStandardMaterial({ color: 0x6fcb3c, roughness: 1 }), FX.grassWilt),
    );
    rim.position.set(WORLD_CELLS_X / 2, -0.61, WORLD_CELLS_Z / 2);
    this.group.add(rim);

    this.water = null;
    this.banks = null;
    this.refresh();
  }

  refresh() {
    const plants = this.world.plants;
    for (let i = 0; i < PLANT_COUNT; i++) {
      this.planes[i].material = plants.isUnlocked(i) ? this.matUnlocked : this.matLocked;
      this.borders[i].visible = plants.isPurchasable(i);
    }
    this.buildRiver();
  }

  buildRiver() {
    const g = this.world.grid;
    const plants = this.world.plants;
    const W = { pos: [], col: [], nor: [], uv: [] };
    const B = { pos: [], col: [], nor: [] };
    const col = (c) => new THREE.Color(c);

    const quad = (acc, pts, normal, color, withUv) => {
      // pts: 4 corner points (counter-clockwise seen from the normal side)
      const order = [0, 1, 2, 0, 2, 3];
      for (const i of order) {
        const p = pts[i];
        acc.pos.push(p[0], p[1], p[2]);
        acc.nor.push(normal[0], normal[1], normal[2]);
        acc.col.push(color.r, color.g, color.b);
        if (withUv) acc.uv.push(p[0], (p[2] - g.riverCenterZ(p[0])) / g.riverHalfWidth(p[0]));
      }
    };

    const kindAt = (x, z) => {
      if (!g.inBounds(x, z)) return 'grass';
      if (g.river[g.idx(x, z)]) return 'river';
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (g.isRiver(x + dx, z + dz)) return 'bank';
      return 'grass';
    };

    for (let z = 0; z < g.h; z++) {
      for (let x = 0; x < g.w; x++) {
        const kind = kindAt(x, z);
        if (kind === 'grass') continue;
        const locked = !plants.isCellUnlocked(x, z);
        const x1 = x + 1;
        const z1 = z + 1;
        if (kind === 'river') {
          const edge = kindAt(x + 1, z) !== 'river' || kindAt(x - 1, z) !== 'river' || kindAt(x, z + 1) !== 'river' || kindAt(x, z - 1) !== 'river';
          const c = col(locked ? (edge ? WATER.lockedEdge : WATER.lockedMid) : edge ? WATER.edge : WATER.mid);
          quad(W, [[x, WATER_H, z], [x, WATER_H, z1], [x1, WATER_H, z1], [x1, WATER_H, z]], [0, 1, 0], c, true);
          continue;
        }
        // stone canal bank: raised top + walls toward lower neighbours
        const top = col(locked ? STONE.lockedTop : STONE.top);
        quad(B, [[x, BANK_H, z], [x, BANK_H, z1], [x1, BANK_H, z1], [x1, BANK_H, z]], [0, 1, 0], top, false);
        const sides = [
          // dx, dz, normal, corner points (bottom edge filled in below)
          [1, 0, [1, 0, 0], [x1, z], [x1, z1]],
          [-1, 0, [-1, 0, 0], [x, z1], [x, z]],
          [0, 1, [0, 0, 1], [x1, z1], [x, z1]],
          [0, -1, [0, 0, -1], [x, z], [x1, z]],
        ];
        for (const [dx, dz, n, a, b] of sides) {
          const nk = kindAt(x + dx, z + dz);
          if (nk === 'bank') continue;
          const low = 0; // extend below the troughs
          const c = col(nk === 'river' ? (locked ? STONE.lockedInner : STONE.inner) : locked ? STONE.lockedOuter : STONE.outer);
          quad(B, [[a[0], BANK_H, a[1]], [a[0], low, a[1]], [b[0], low, b[1]], [b[0], BANK_H, b[1]]], n, c, false);
        }
      }
    }

    const make = (acc, mat) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(acc.nor, 3));
      if (acc.col.length) geo.setAttribute('color', new THREE.Float32BufferAttribute(acc.col, 3));
      if (acc.uv?.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(acc.uv, 2));
      return new THREE.Mesh(geo, mat);
    };

    for (const old of [this.water, this.banks]) {
      if (old) {
        this.group.remove(old);
        old.geometry.dispose();
      }
    }
    this.water = make(W, this.waterMat);
    this.water.receiveShadow = true;
    this.banks = make(B, this.bankMat || (this.bankMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide })));
    this.banks.receiveShadow = true;
    this.banks.castShadow = true;
    this.group.add(this.banks, this.water);
  }

  update(t) {
    this.borderMat.emissiveIntensity = 0.55 + 0.3 * Math.sin(t * 3);
    this.riverTime.value = t;
  }
}
