import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FX, addWilt } from './fxShared.js';

// Cute pastel procedural stand-ins for every building. Each builder draws the model
// centred on the origin, front facing +Z, sized to the building's W x D footprint (1 unit = 1 cell).
// Models may expose per-frame animation by setting `obj.userData.update = (t) => {...}`.

const WHITE = 0xfffaf0;
const WOOD = 0xb98b63;
const GLASS = 0xbfe6f5;
const ROOF_RED = 0xe58b7d;
const ROOF_BLUE = 0x8fb0e0;
const BRICK = 0xc98b79;
const GRAY = 0xc3c6d0;
const DARK = 0x7d8190;
const GREEN = 0x8bcf7a;
const LEAF = 0x6dbf72;
const WATER = 0x7ec8e3;
const YELLOW = 0xffe08a;
const RED = 0xe5645a;

const mats = new Map();
const mat = (color, o = {}) => {
  const key = `${color}|${JSON.stringify(o)}`;
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.02, ...o }));
  return mats.get(key);
};

// Night window glow (day/night cycle): every shared glass material lights up warmly together.
const WINDOW_GLOW = new THREE.Color(0xffc46b);
export function setWindowGlow(level) {
  for (const [key, m] of mats) {
    if (!key.startsWith(`${GLASS}|`)) continue;
    m.emissive.copy(WINDOW_GLOW);
    m.emissiveIntensity = 0.85 * level;
  }
}

const geos = new Map();
const geo = (key, make) => {
  if (!geos.has(key)) geos.set(key, make());
  return geos.get(key);
};

const tint = (c, amt = 0.4) => new THREE.Color(c).lerp(new THREE.Color(0xffffff), amt).getHex();
const shade = (c, amt = 0.25) => new THREE.Color(c).lerp(new THREE.Color(0x303040), amt).getHex();

function put(g, mesh, x, y, z) {
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

// y is the BASE of the shape for box/cyl/cone; the CENTRE for ball.
const box = (g, w, h, d, c, x, y, z, o) =>
  put(g, new THREE.Mesh(geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), mat(c, o)), x, y + h / 2, z);

const cyl = (g, rt, rb, h, c, x, y, z, seg = 20, o) =>
  put(g, new THREE.Mesh(geo(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), mat(c, o)), x, y + h / 2, z);

const ball = (g, r, c, x, y, z, o) =>
  put(g, new THREE.Mesh(geo(`s${r}`, () => new THREE.SphereGeometry(r, 16, 12)), mat(c, o)), x, y, z);

const pyramid = (g, w, h, d, c, x, y, z) => {
  const m = put(
    g,
    new THREE.Mesh(geo('pyr', () => new THREE.ConeGeometry(0.7071, 1, 4).rotateY(Math.PI / 4)), mat(c)),
    x,
    y + h / 2,
    z,
  );
  m.scale.set(w, h, d);
  return m;
};

// gable roof with the ridge along X
const gable = (g, len, across, h, c, x, y, z) =>
  put(
    g,
    new THREE.Mesh(
      geo(`g${len},${across},${h}`, () => {
        const s = new THREE.Shape();
        s.moveTo(-across / 2, 0);
        s.lineTo(across / 2, 0);
        s.lineTo(0, h);
        s.closePath();
        const gg = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
        gg.rotateY(-Math.PI / 2);
        gg.translate(len / 2, 0, 0);
        return gg;
      }),
      mat(c),
    ),
    x,
    y,
    z,
  );

const winZ = (g, x, y, z, w = 0.45, h = 0.5) => box(g, w, h, 0.08, GLASS, x, y, z, { roughness: 0.2 });
const winX = (g, x, y, z, w = 0.45, h = 0.5) => box(g, 0.08, h, w, GLASS, x, y, z, { roughness: 0.2 });
const door = (g, x, z, c = WOOD, w = 0.55, h = 1.0) => box(g, w, h, 0.1, c, x, 0, z);

function tree(g, x, z, s = 1, c = LEAF) {
  cyl(g, 0.09 * s, 0.13 * s, 0.7 * s, 0x9a7355, x, 0, z, 8);
  ball(g, 0.55 * s, c, x, 1.0 * s, z);
  ball(g, 0.38 * s, tint(c, 0.15), x, 1.5 * s, z);
}

// Smoke puff. `channel` picks the live level in FX: 'smoke' for polluting stacks (pollution band),
// 'burnSmoke' for incinerators (waste burned). Reduced motion holds the puff still but keeps it visible.
function puff(g, x, y, z, phase = 0, speed = 0.35, rise = 2.2, channel = 'smoke') {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, depthWrite: false, opacity: 0.7, roughness: 1 }),
  );
  m.position.set(x, y, z);
  m.castShadow = false;
  m.userData.update = (t) => {
    const level = FX[channel];
    m.visible = level > 0.02;
    if (!m.visible) return;
    const f = FX.frozen ? 0.25 + phase * 0.4 : (t * speed + phase) % 1;
    const big = 0.55 + 0.45 * Math.min(level, 1.4);
    m.position.y = y + f * rise * big;
    m.scale.setScalar((0.5 + f * 1.1) * big);
    m.material.opacity = Math.min(0.9, 0.75 * (1 - f) * Math.min(1.2, level));
    m.material.color.setScalar(1 - 0.28 * Math.max(0, Math.min(1, level - 0.6))); // heavier smoke is greyer
  };
  g.add(m);
}

// Stack smoke for .glb models that bring no puffs of their own (BuildingRenderer).
export function smokePlume(g, x, y, z, channel = 'smoke') {
  puff(g, x, y, z, 0, 0.32, 2.0, channel);
  puff(g, x, y, z, 0.5, 0.32, 2.0, channel);
}

function spin(g, obj, axis, speed) {
  obj.userData.update = (t) => {
    obj.rotation[axis] = t * speed;
  };
  g.add(obj);
}

const B = {};
// One forest material: trees fade towards olive with pollution (GDD p.08 "vibrant trees").
const FOREST_MAT = addWilt(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.82, metalness: 0.02 }), FX.foliageWilt);

// A straight 4×4 slice of the terracotta road, with raised curbs and lane dashes.
B.road = (g) => {
  box(g, 4, 0.18, 2.4, 0xe8a87c, 0, 0, 0);
  for (const z of [-1.6, 1.6]) box(g, 4, 0.28, 0.8, 0xfbf3e4, 0, 0, z);
  for (const x of [-1.4, 0, 1.4]) box(g, 0.8, 0.02, 0.12, 0xfff1cf, x, 0.18, 0);
};

// Bake the trunk and rounded tiers into one cached, vertex-colored mesh per
// tree type. One draw per cluster keeps the forest light at city-wide zoom.
function forest(g, key, trees) {
  const geometry = geo(key, () => {
    const parts = [];
    function layer(shape, x, y, z, color) {
      shape.translate(x, y, z);
      const rgb = new THREE.Color(color);
      const colors = new Float32Array(shape.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
      shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      parts.push(shape);
    }
    for (const [x, z, size, color] of trees) {
      layer(new THREE.CylinderGeometry(0.11 * size, 0.16 * size, size, 8),
        x, size / 2, z, 0xb17a52);
      for (let i = 0; i < 3; i++) {
        const radius = (0.78 - i * 0.13) * size;
        const crown = new THREE.SphereGeometry(1, 10, 7).scale(radius, size * 0.63, radius);
        layer(crown, x + 0.045 * i, (1.07 + i * 0.49) * size, z, new THREE.Color(color).lerp(new THREE.Color(0xc2ec73), i * 0.21).getHex());
      }
    }
    return mergeGeometries(parts);
  });
  put(g, new THREE.Mesh(geometry, FOREST_MAT), 0, 0, 0);
}

B.single_tree = (g) => forest(g, 'single_tree', [[0, 0, 1.1, 0x48ad72]]);
B.tree_grove = (g) => forest(g, 'tree_grove', [
  [-0.83, -0.66, 1.16, 0x3b9968], [0.76, -0.8, 0.9, 0x8ac959],
  [-0.68, 0.85, 0.77, 0x95be48], [0.85, 0.72, 1.03, 0x45b483],
]);

// ---------- Residential ----------
B.house_small = (g, W, D, c) => {
  box(g, 2.6, 1.7, 2.4, tint(c, 0.45), 0, 0, 0);
  gable(g, 3.1, 2.9, 1.3, ROOF_RED, 0, 1.7, 0);
  box(g, 0.35, 0.9, 0.35, BRICK, -0.8, 2.0, -0.4);
  door(g, 0.55, 1.24);
  winZ(g, -0.6, 0.8, 1.24);
  winX(g, 1.3, 0.8, 0, 0.5);
  winX(g, -1.3, 0.8, 0, 0.5);
  tree(g, -1.5, 1.4, 0.55);
};

B.house_medium = (g, W, D, c) => {
  box(g, 3.8, 1.7, 2.6, tint(c, 0.45), 0, 0, 0);
  gable(g, 4.3, 3.1, 1.4, ROOF_BLUE, 0, 1.7, 0);
  box(g, 0.4, 1.0, 0.4, BRICK, 1.2, 2.0, -0.5);
  door(g, 0, 1.34);
  box(g, 1.1, 0.12, 0.7, WHITE, 0, 1.1, 1.62);
  winZ(g, -1.2, 0.8, 1.34);
  winZ(g, 1.2, 0.8, 1.34);
  winX(g, 1.9, 0.8, 0, 0.6);
  winX(g, -1.9, 0.8, 0, 0.6);
  tree(g, -2.05, 1.5, 0.6);
  tree(g, 2.05, 1.5, 0.5);
};

B.house_large = (g, W, D, c) => {
  box(g, 4.6, 1.4, 3.4, tint(c, 0.4), 0, 0, 0);
  box(g, 3.6, 1.3, 2.8, tint(c, 0.55), 0, 1.4, -0.2);
  gable(g, 4.1, 3.3, 1.4, 0x9a86c9, 0, 2.7, -0.2);
  box(g, 0.4, 1.1, 0.4, BRICK, -1.3, 3.0, -0.6);
  door(g, 0, 1.74, WOOD, 0.7, 1.05);
  for (const x of [-1.6, -0.8, 0.8, 1.6]) winZ(g, x, 0.7, 1.74);
  for (const x of [-1.0, 0, 1.0]) winZ(g, x, 1.9, 1.24);
  box(g, 2.2, 0.1, 0.7, WHITE, 0, 1.4, 1.75);
  winX(g, 2.3, 0.7, 0, 0.7);
  winX(g, -2.3, 0.7, 0, 0.7);
  tree(g, -2.55, 2.0, 0.7);
  tree(g, 2.55, 2.0, 0.6);
};

// ---------- Commercial ----------
B.grocery = (g, W, D, c) => {
  box(g, 3.8, 1.7, 2.6, tint(c, 0.4), 0, 0, -0.1);
  box(g, 4.0, 0.2, 2.8, WHITE, 0, 1.7, -0.1);
  for (let i = 0; i < 8; i++) {
    const awn = box(g, 0.5, 0.1, 1.0, i % 2 ? WHITE : RED, -1.75 + i * 0.5, 1.25, 1.55);
    awn.rotation.x = 0.35;
  }
  box(g, 1.4, 0.45, 0.1, YELLOW, 0, 1.75, 1.25);
  door(g, 0, 1.24, GLASS, 1.0, 1.0);
  winZ(g, -1.3, 0.55, 1.24, 0.8, 0.7);
  winZ(g, 1.3, 0.55, 1.24, 0.8, 0.7);
  box(g, 0.5, 0.35, 0.5, WOOD, -1.5, 0, 2.0);
  ball(g, 0.14, RED, -1.6, 0.45, 2.0);
  ball(g, 0.14, 0xffb347, -1.4, 0.45, 2.05);
  box(g, 0.5, 0.35, 0.5, WOOD, 1.5, 0, 2.0);
  ball(g, 0.14, GREEN, 1.5, 0.45, 2.0);
};

B.mall = (g, W, D, c) => {
  box(g, 6.2, 2.4, 4.2, tint(c, 0.5), 0, 0, -0.3);
  box(g, 6.4, 0.25, 4.4, WHITE, 0, 2.4, -0.3);
  box(g, 2.4, 3.2, 1.4, GLASS, 0, 0, 1.9, { roughness: 0.15 });
  box(g, 2.6, 0.25, 1.6, c, 0, 3.2, 1.9);
  box(g, 2.0, 0.55, 0.12, YELLOW, 0, 3.45, 2.3);
  for (const x of [-2.4, -1.5, 1.5, 2.4]) winZ(g, x, 0.7, 1.84, 0.7, 1.2);
  cyl(g, 0.5, 0.5, 0.3, GLASS, -2.2, 2.65, -0.8, 16);
  cyl(g, 0.5, 0.5, 0.3, GLASS, 2.2, 2.65, -0.8, 16);
  for (let i = 0; i < 4; i++) box(g, 0.7, 0.04, 0.5, i % 2 ? GRAY : WHITE, -2.4 + i * 1.6, 0, 2.55);
  tree(g, -3.3, 2.4, 0.8, 0xf4a6c6);
  tree(g, 3.3, 2.4, 0.8, 0xf4a6c6);
};

// ---------- Industrial ----------
B.factory_mfg = (g, W, D, c) => {
  box(g, 4.4, 1.8, 3.4, tint(c, 0.35), -0.2, 0, 0.2);
  for (let i = 0; i < 3; i++) gable(g, 1.4, 1.4, 0.8, DARK, -1.4 + i * 1.45, 1.8, 0.2).rotation.y = Math.PI / 2;
  cyl(g, 0.3, 0.38, 3.6, BRICK, 1.9, 0, -1.2, 14);
  cyl(g, 0.32, 0.32, 0.25, RED, 1.9, 3.0, -1.2, 14);
  puff(g, 1.9, 3.6, -1.2, 0);
  puff(g, 1.9, 3.6, -1.2, 0.5);
  door(g, 0, 1.94, DARK, 1.3, 1.2);
  winZ(g, -1.6, 0.9, 1.94, 0.7, 0.5);
  winZ(g, 1.4, 0.9, 1.94, 0.7, 0.5);
  box(g, 0.8, 0.5, 0.8, WOOD, 2.2, 0, 1.6);
  box(g, 0.8, 0.5, 0.8, tint(WOOD, 0.2), 2.2, 0.5, 1.6);
};

B.factory_chem = (g, W, D, c) => {
  box(g, 3.0, 1.6, 2.4, tint(c, 0.35), -1.6, 0, 1.0);
  for (let i = 0; i < 3; i++) {
    cyl(g, 0.7, 0.7, 2.0 + i * 0.3, i % 2 ? WHITE : tint(c, 0.6), 0.2 + i * 1.7, 0, -1.4, 20);
    ball(g, 0.7, i % 2 ? WHITE : tint(c, 0.6), 0.2 + i * 1.7, 2.0 + i * 0.3, -1.4);
  }
  const pipe = cyl(g, 0.1, 0.1, 3.6, GRAY, 1.0, 1.2, -0.3, 8);
  pipe.rotation.z = Math.PI / 2;
  cyl(g, 0.25, 0.32, 3.4, DARK, 2.8, 0, 0.8, 14);
  puff(g, 2.8, 3.4, 0.8, 0.1);
  puff(g, 2.8, 3.4, 0.8, 0.6);
  door(g, -1.6, 2.24, DARK, 1.0, 1.0);
  winZ(g, -2.5, 0.9, 2.24, 0.5, 0.4);
  winZ(g, -0.7, 0.9, 2.24, 0.5, 0.4);
  ball(g, 0.18, 0xb7f06a, 1.8, 0.2, 2.2, { emissive: 0x6ac43a, emissiveIntensity: 0.6 });
};

B.factory_green = (g, W, D, c) => {
  box(g, 4.4, 1.8, 3.4, tint(c, 0.35), 0, 0, 0.2);
  box(g, 4.5, 0.2, 3.5, LEAF, 0, 1.8, 0.2);
  for (let i = 0; i < 4; i++) {
    const p = box(g, 0.9, 0.06, 0.8, 0x6b8fd6, -1.5 + i * 1.0, 2.05, 0.0);
    p.rotation.x = -0.4;
  }
  const hub = new THREE.Group();
  hub.position.set(2.3, 4.2, -1.3);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI * 2) / 3;
    box(arm, 0.14, 1.0, 0.04, WHITE, 0, 0.05, 0);
    hub.add(arm);
  }
  cyl(g, 0.07, 0.12, 4.2, WHITE, 2.3, 0, -1.3, 8);
  spin(g, hub, 'z', 1.6);
  door(g, 0, 1.94, GREEN, 1.2, 1.1);
  for (const x of [-1.7, -0.9, 0.9, 1.7]) winZ(g, x, 0.8, 1.94, 0.5, 0.6);
  tree(g, -2.6, 2.3, 0.7);
  tree(g, 2.6, 2.3, 0.7);
};

// ---------- Waste management ----------
B.incinerator = (g, W, D, c) => {
  box(g, 3.6, 1.9, 2.6, tint(c, 0.3), -0.5, 0, 0.1);
  box(g, 3.8, 0.2, 2.8, shade(c, 0.2), -0.5, 1.9, 0.1);
  box(g, 1.2, 0.9, 1.2, BRICK, -1.4, 2.1, 0.1);
  cyl(g, 0.32, 0.4, 3.6, BRICK, 1.9, 0, -0.9, 14);
  box(g, 0.8, 0.12, 0.8, WHITE, 1.9, 3.6, -0.9);
  const glow = box(g, 0.9, 0.5, 0.08, 0xff9a4a, 0.3, 0.4, 1.42, { emissive: 0xff6a1a, emissiveIntensity: 0.7 });
  glow.userData.update = (t) => {
    glow.scale.y = 0.85 + Math.sin(t * 5) * 0.15;
  };
  door(g, -1.4, 1.42, DARK, 0.9, 1.1);
  for (const x of [-1.9, -1.2]) cyl(g, 0.28, 0.26, 0.7, x < -1.5 ? 0x5aa9e6 : 0x57c785, x, 0, 2.0, 12);
  puff(g, 1.9, 4.0, -0.9, 0, 0.3, 2.0, 'burnSmoke');
  puff(g, 1.9, 4.0, -0.9, 0.5, 0.3, 2.0, 'burnSmoke');
};

B.recycling_center = (g, W, D, c) => {
  box(g, 4.2, 1.8, 3.0, tint(c, 0.35), -0.4, 0, -0.2);
  gable(g, 4.3, 3.2, 0.9, GREEN, -0.4, 1.8, -0.2);
  const ring = put(g, new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.2, 10, 24), mat(0x57c785)), 2.4, 1.9, -0.2);
  ring.rotation.y = Math.PI / 2;
  ring.userData.update = (t) => {
    ring.rotation.x = t * 0.8;
  };
  cyl(g, 0.1, 0.1, 1.9, GRAY, 2.4, 0, -0.2, 8);
  door(g, -0.4, 1.34, DARK, 1.3, 1.1);
  for (const [i, col] of [0x5aa9e6, 0xf2c14e, 0x57c785].entries()) {
    cyl(g, 0.3, 0.26, 0.8, col, -1.8 + i * 0.8, 0, 2.2, 12);
  }
  box(g, 2.0, 0.12, 0.5, DARK, -0.4, 0.3, 1.8);
  puff(g, 1.2, 1.8, -1.2, 0.2, 0.25, 1.4);
};

// ---------- Energy ----------
B.wind = (g) => {
  cyl(g, 0.12, 0.22, 4.6, WHITE, 0, 0, 0, 12);
  box(g, 0.3, 0.3, 0.7, WHITE, 0, 4.45, 0.1);
  const hub = new THREE.Group();
  hub.position.set(0, 4.6, 0.5);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI * 2) / 3;
    box(arm, 0.18, 1.8, 0.05, WHITE, 0, 0.1, 0);
    hub.add(arm);
  }
  ball(hub, 0.16, RED, 0, 0, 0.05);
  spin(g, hub, 'z', 1.4);
  tree(g, 1.3, 1.2, 0.5);
};

B.solar = (g) => {
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 3; i++) {
      const x = -1.8 + i * 1.8;
      const z = -0.9 + r * 1.8;
      const p = box(g, 1.5, 0.08, 1.0, 0x4d78c9, x, 0.75, z, { roughness: 0.25, metalness: 0.3 });
      p.rotation.x = -0.5;
      box(g, 1.55, 0.05, 0.05, WHITE, x, 0.95, z - 0.45).rotation.x = -0.5;
      cyl(g, 0.05, 0.05, 0.75, GRAY, x, 0, z, 6);
    }
  }
  box(g, 0.7, 0.8, 0.6, WHITE, 2.4, 0, 1.6);
  box(g, 0.75, 0.1, 0.65, ROOF_RED, 2.4, 0.8, 1.6);
};

B.oil = (g, W, D, c) => {
  for (let i = 0; i < 2; i++) {
    cyl(g, 0.9, 0.9, 1.8, i ? 0xf3ede2 : tint(c, 0.4), -1.6 + i * 2.0, 0, -1.2, 22);
    cyl(g, 0.92, 0.92, 0.2, RED, -1.6 + i * 2.0, 0.8, -1.2, 22);
  }
  box(g, 3.0, 1.6, 2.2, tint(c, 0.3), -0.6, 0, 1.2);
  cyl(g, 0.28, 0.34, 3.8, BRICK, 2.1, 0, -0.8, 14);
  const flame = ball(g, 0.22, 0xff9d3a, 2.1, 4.0, -0.8, { emissive: 0xff6a1a, emissiveIntensity: 1.0 });
  flame.userData.update = (t) => flame.scale.setScalar(1 + Math.sin(t * 8) * 0.2);
  puff(g, 2.1, 4.3, -0.8, 0.3);
  const pipe = cyl(g, 0.09, 0.09, 3.2, GRAY, 0.3, 0.7, -1.2, 8);
  pipe.rotation.z = Math.PI / 2;
  door(g, -0.6, 2.34, DARK, 1.0, 0.9);
  winZ(g, -1.6, 0.9, 2.34, 0.5, 0.4);
  winZ(g, 0.4, 0.9, 2.34, 0.5, 0.4);
};

B.coal = (g, W, D, c) => {
  box(g, 4.2, 2.2, 2.6, tint(c, 0.3), -0.6, 0, 1.8);
  for (let i = 0; i < 2; i++) {
    cyl(g, 0.85, 1.3, 3.6, tint(c, 0.6), -1.6 + i * 2.6, 0, -1.6, 24);
    puff(g, -1.6 + i * 2.6, 3.7, -1.6, i * 0.5, 0.25, 2.0);
  }
  for (let i = 0; i < 4; i++) cyl(g, 0.34, 0.34, 0.55, i % 2 ? WHITE : RED, 2.6, 4.4 + i * 0.0, 1.0, 14).position.y = 0.3 + i * 0.7;
  puff(g, 2.6, 3.4, 1.0, 0.4, 0.3, 2.0);
  for (const [x, z] of [[-2.9, 2.4], [2.6, 2.6], [2.9, -2.2]]) {
    const pile = put(g, new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.8, 7), mat(0x4a4a58)), x, 0.4, z);
    pile.scale.set(1, 1, 0.9);
  }
  door(g, -0.6, 3.14, DARK, 1.4, 1.2);
  for (const x of [-2.1, -1.2, 0.0, 0.9]) winZ(g, x, 1.4, 3.14, 0.4, 0.4);
};

B.hydro = (g, W, D, c) => {
  // dam wall (front is the downstream side)
  box(g, 7.2, 2.6, 1.3, tint(c, 0.4), 0, 0, 0.3);
  box(g, 7.4, 0.2, 1.5, GRAY, 0, 2.6, 0.3);
  for (let i = 0; i < 3; i++) box(g, 1.0, 1.7, 0.2, 0x7aa6c9, -2.0 + i * 2.0, 0.2, 1.0);
  box(g, 7.2, 1.9, 2.0, WATER, 0, 0, -1.6, { roughness: 0.2, transparent: true, depthWrite: false, opacity: 0.9 });
  for (let i = 0; i < 3; i++) box(g, 0.8, 0.5, 1.0, WATER, -2.0 + i * 2.0, 0, 1.9, { roughness: 0.2 });
  box(g, 1.5, 1.3, 1.2, WHITE, 2.7, 2.8, 0.3);
  box(g, 1.7, 0.2, 1.4, ROOF_BLUE, 2.7, 4.1, 0.3);
  for (const x of [-3.2, 3.2]) {
    cyl(g, 0.08, 0.1, 2.2, DARK, x, 2.8, -1.0, 6);
  }
};

// ---------- Nature ----------
B.park = (g) => {
  box(g, 4.5, 0.1, 4.5, 0xa5e08f, 0, 0, 0);
  const pond = cyl(g, 1.0, 1.0, 0.12, WATER, -0.5, 0.05, 0.5, 24, { roughness: 0.2 });
  pond.scale.set(1, 1, 0.7);
  box(g, 0.5, 1.0, 5.0, 0xe9dfc6, 1.6, 0, 0).scale.set(0.8, 0.1, 1);
  tree(g, -1.6, -1.5, 1.1);
  tree(g, 1.4, -1.6, 0.9, 0x86d27a);
  tree(g, -1.9, 0.9, 0.8, 0xf4a6c6);
  tree(g, 1.9, 1.5, 1.0);
  tree(g, 0.2, -0.6, 0.7, 0xf6c177);
  box(g, 0.9, 0.12, 0.3, WOOD, 0.8, 0.3, 1.9);
  box(g, 0.9, 0.3, 0.06, WOOD, 0.8, 0.42, 1.75);
  for (const [x, z, col] of [[-1.0, 1.4, 0xff7aa2], [-0.2, 1.6, YELLOW], [0.5, 1.2, 0xc9a6ff], [-1.4, 0.0, 0xff7aa2]]) ball(g, 0.1, col, x, 0.18, z);
};

// ---------- Public services ----------
B.police = (g, W, D, c) => {
  box(g, 3.6, 1.7, 2.4, tint(c, 0.4), 0, 0, 0.1);
  box(g, 3.8, 0.2, 2.6, WHITE, 0, 1.7, 0.1);
  box(g, 0.5, 0.35, 0.5, GRAY, 0, 1.9, 0.1);
  const siren = ball(g, 0.2, RED, 0, 2.4, 0.1, { emissive: 0xff2a2a, emissiveIntensity: 0.8 });
  siren.userData.update = (t) => {
    siren.material = Math.sin(t * 6) > 0 ? mat(RED, { emissive: 0xff2a2a, emissiveIntensity: 0.9 }) : mat(0x4a7bd8, { emissive: 0x2a5fe0, emissiveIntensity: 0.9 });
  };
  door(g, 0, 1.34, 0x4a67a8, 0.8, 1.0);
  box(g, 0.7, 0.7, 0.06, YELLOW, -1.1, 0.8, 1.34);
  winZ(g, 1.2, 0.8, 1.34, 0.6, 0.55);
  box(g, 1.1, 0.3, 0.6, WHITE, 1.1, 0.25, 2.0);
  box(g, 0.7, 0.28, 0.58, 0x4a7bd8, 1.1, 0.5, 2.0);
  for (const dx of [-0.4, 0.4]) for (const dz of [-0.25, 0.25]) cyl(g, 0.12, 0.12, 0.1, DARK, 1.1 + dx, 0, 2.0 + dz, 8);
};

B.fire = (g, W, D, c) => {
  box(g, 3.6, 1.8, 2.4, tint(c, 0.35), -0.4, 0, 0.1);
  box(g, 3.8, 0.2, 2.6, WHITE, -0.4, 1.8, 0.1);
  for (const x of [-1.2, 0.4]) {
    box(g, 1.1, 1.3, 0.1, WHITE, x, 0, 1.34);
    for (let i = 0; i < 4; i++) box(g, 1.0, 0.04, 0.04, GRAY, x, 0.3 + i * 0.3, 1.4);
  }
  box(g, 0.9, 3.4, 0.9, tint(c, 0.5), 1.7, 0, -0.6);
  box(g, 1.1, 0.2, 1.1, WHITE, 1.7, 3.4, -0.6);
  ball(g, 0.18, 0xffb347, 1.7, 3.8, -0.6, { emissive: 0xff8a1a, emissiveIntensity: 0.7 });
  winZ(g, 1.7, 2.4, -0.1, 0.4, 0.45);
  box(g, 1.2, 0.35, 0.6, RED, -1.4, 0.2, 2.1);
  box(g, 0.5, 0.45, 0.58, WHITE, -1.0, 0.45, 2.1);
};

B.hospital = (g, W, D, c) => {
  box(g, 4.4, 2.0, 2.8, WHITE, 0, 0, 0.1);
  box(g, 1.6, 2.8, 2.0, tint(c, 0.2), -1.9, 0, -0.9);
  box(g, 4.6, 0.2, 3.0, GRAY, 0, 2.0, 0.1);
  box(g, 1.2, 0.35, 0.12, RED, 0, 2.5, 1.5);
  box(g, 0.35, 1.2, 0.12, RED, 0, 2.08, 1.5);
  cyl(g, 0.8, 0.8, 0.08, 0x9aa3b8, 1.4, 2.2, -0.3, 20);
  box(g, 0.1, 0.02, 0.6, WHITE, 1.4, 2.3, -0.3).rotation.y = 0;
  door(g, 0, 1.54, GLASS, 1.2, 1.0);
  for (const x of [-1.8, -1.0, 1.0, 1.8]) winZ(g, x, 0.8, 1.54, 0.5, 0.6);
  for (const x of [-1.8, -1.0, 1.0, 1.8]) winZ(g, x, 1.4, 1.54, 0.5, 0.4);
  box(g, 1.1, 0.4, 0.6, WHITE, 2.2, 0.2, 2.5);
  box(g, 0.5, 0.15, 0.4, RED, 2.2, 0.62, 2.5);
};

// ---------- Public entry ----------
const FALLBACK = (g, W, D, c) => box(g, W - 1.2, 1.6, D - 1.2, c, 0, 0, 0);

export function createProcedural(def) {
  const root = new THREE.Group();
  root.name = `proc_${def.id}`;
  (B[def.id] || FALLBACK)(root, def.w, def.d, def.color);
  return root;
}
