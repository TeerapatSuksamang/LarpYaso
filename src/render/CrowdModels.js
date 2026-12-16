import * as THREE from 'three';

// Shared geometries and materials for pooled citizens and vehicles. Everything here is created once and
// reused by every pooled instance, so spawning costs no new GPU resources. Pooled actors never cast real
// shadows: a flat disc under each one stands in (cheaper on phones, and no shadow-map acne on thin meshes).

let SHADOW_GEO = null;
let SHADOW_MAT = null;
export function makeShadowDisc(radiusX, radiusZ) {
  SHADOW_GEO ??= new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
  SHADOW_MAT ??= new THREE.MeshBasicMaterial({
    color: 0x2a2a1a, transparent: true, opacity: 0.24, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const m = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT);
  m.scale.set(radiusX, 1, radiusZ);
  m.renderOrder = 2;
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}

const soft = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.02 });

// ---------- citizens: cozy chibi toys ----------
export const OUTFITS = [0xf49ac1, 0x8fd3f4, 0xffd166, 0xa8e6a1]; // pastel pink, sky, butter, mint
const HAIR = [0x6b4a3a, 0x2f2a2a, 0xc98a4b, 0x8a5a44];
const SKIN = [0xffd9b8, 0xf2c19b, 0xe0a87c, 0xffe3cc];
let CITIZEN_GEO = null;
let CITIZEN_MATS = null;

export function buildCitizenProcedural(variant) {
  CITIZEN_GEO ??= {
    body: new THREE.CapsuleGeometry(0.17, 0.26, 3, 8).translate(0, 0.38, 0),
    head: new THREE.SphereGeometry(0.2, 12, 10).translate(0, 0.86, 0),
    hair: new THREE.SphereGeometry(0.215, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52).translate(0, 0.88, -0.01),
    foot: new THREE.SphereGeometry(0.08, 8, 6).scale(1, 0.6, 1.4),
  };
  CITIZEN_MATS ??= {
    outfit: OUTFITS.map(soft), hair: HAIR.map(soft), skin: SKIN.map(soft), shoe: soft(0x6a4d3a),
  };
  const i = variant % 4;
  const g = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  add(CITIZEN_GEO.body, CITIZEN_MATS.outfit[i]);
  add(CITIZEN_GEO.head, CITIZEN_MATS.skin[i]);
  add(CITIZEN_GEO.hair, CITIZEN_MATS.hair[i]);
  add(CITIZEN_GEO.foot, CITIZEN_MATS.shoe, -0.09, 0.06, 0.03);
  add(CITIZEN_GEO.foot, CITIZEN_MATS.shoe, 0.09, 0.06, 0.03);
  return g;
}

// ---------- vehicles: toy cars ----------
export const CAR_COLORS = [0xf08a7a, 0x7ec8e3, 0xffd166, 0xa8d8a0, 0xc7a6e8, 0xf5f0e1];
// kind -> body length/width/height, cabin size, wheel radius
const SPECS = {
  scooter: { l: 0.95, w: 0.34, h: 0.34, cl: 0.3, ch: 0.3, wr: 0.14 },
  compact: { l: 1.35, w: 0.72, h: 0.34, cl: 0.7, ch: 0.3, wr: 0.15 },
  sedan: { l: 1.6, w: 0.76, h: 0.34, cl: 0.85, ch: 0.3, wr: 0.15 },
  pickup: { l: 1.75, w: 0.8, h: 0.4, cl: 0.55, ch: 0.32, wr: 0.17 },
  van: { l: 1.75, w: 0.82, h: 0.5, cl: 1.2, ch: 0.38, wr: 0.17 },
};
export const VEHICLE_SPECS = SPECS;
const vGeo = {};
let CAR_MATS = null;

export function buildVehicleProcedural(kind, colorIdx) {
  const s = SPECS[kind] ?? SPECS.compact;
  CAR_MATS ??= { body: CAR_COLORS.map(soft), glass: soft(0xcfeaf5), tyre: soft(0x3d3a37) };
  vGeo.wheel ??= new THREE.CylinderGeometry(1, 1, 0.14, 10).rotateZ(Math.PI / 2);
  const key = (n) => `${kind}:${n}`;
  vGeo[key('body')] ??= new THREE.BoxGeometry(s.w, s.h, s.l).translate(0, s.wr + s.h / 2, 0);
  vGeo[key('cabin')] ??= new THREE.BoxGeometry(s.w * 0.86, s.ch, s.cl).translate(0, s.wr + s.h + s.ch / 2, kind === 'pickup' ? -s.l * 0.14 : -s.l * 0.04);
  const g = new THREE.Group();
  const body = new THREE.Mesh(vGeo[key('body')], CAR_MATS.body[colorIdx % CAR_MATS.body.length]);
  const cabin = new THREE.Mesh(vGeo[key('cabin')], kind === 'van' ? CAR_MATS.body[colorIdx % CAR_MATS.body.length] : CAR_MATS.glass);
  g.add(body, cabin);
  const wheels = kind === 'scooter' ? [[0, 1], [0, -1]] : [[-1, 1], [1, 1], [-1, -1], [1, -1]];
  for (const [sx, sz] of wheels) {
    const w = new THREE.Mesh(vGeo.wheel, CAR_MATS.tyre);
    w.scale.set(s.wr, s.wr, s.wr);
    w.position.set(sx * (s.w / 2), s.wr, sz * (s.l * 0.33));
    g.add(w);
  }
  return g;
}

// ---------- optional .glb art ----------
// Pooled actors never cast shadows (the disc does that), and keep frustum culling on.
export function quiet(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = false;
    o.receiveShadow = false;
    o.frustumCulled = true;
  });
  return root;
}

// Wrap a loaded prototype so it stands on y=0, is centred, and has the requested height (or length for
// vehicles, laid along +Z). yaw rotates the art when a file faces another way.
export function fitActor(proto, { height = 0, length = 0, yaw = 0 }) {
  const inner = proto.clone(true);
  const wrap = new THREE.Group();
  wrap.add(inner);
  inner.rotation.y = yaw;
  let box = new THREE.Box3().setFromObject(wrap);
  const size = box.getSize(new THREE.Vector3());
  const s = height ? height / (size.y || 1) : length / (Math.max(size.x, size.z) || 1);
  inner.scale.multiplyScalar(s);
  box = new THREE.Box3().setFromObject(wrap);
  const c = box.getCenter(new THREE.Vector3());
  inner.position.set(inner.position.x - c.x, inner.position.y - box.min.y, inner.position.z - c.z);
  return quiet(wrap);
}
