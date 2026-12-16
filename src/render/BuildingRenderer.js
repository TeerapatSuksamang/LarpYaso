import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PAD_HEIGHT } from '../config/constants.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { WorldFX } from './WorldFX.js';

const CURB_COLOR = 0xf7efe1; // cream outer curb
const LAWN_COLOR = 0x8ce043; // lime inner lawn
const CURB_MAT = new THREE.MeshStandardMaterial({ color: CURB_COLOR, roughness: 0.9 });
const LAWN_MAT = new THREE.MeshStandardMaterial({ color: LAWN_COLOR, roughness: 1 });
const padGeos = new Map();
const geo = (key, make) => {
  if (!padGeos.has(key)) padGeos.set(key, make());
  return padGeos.get(key);
};

// Raised rounded lot pad: cream curb framing a lime lawn. Lawn top == PAD_HEIGHT (models sit on it).
function makePad(def) {
  const g = new THREE.Group();
  const curb = new THREE.Mesh(geo(`c${def.w}x${def.d}`, () => new RoundedBoxGeometry(def.w - 0.2, 0.34, def.d - 0.2, 3, 0.14)), CURB_MAT);
  curb.position.y = PAD_HEIGHT + 0.06 - 0.17;
  const lawn = new THREE.Mesh(geo(`l${def.w}x${def.d}`, () => new RoundedBoxGeometry(def.w - 0.9, 0.14, def.d - 0.9, 3, 0.07)), LAWN_MAT);
  lawn.position.y = PAD_HEIGHT - 0.07;
  for (const m of [curb, lawn]) {
    m.receiveShadow = true;
    m.castShadow = false;
    g.add(m);
  }
  return g;
}

// Keeps one 3D object per placed building: lot pad + model (procedural or .glb) + FX badge.
export class BuildingRenderer {
  constructor(scene, world, assets) {
    this.world = world;
    this.assets = assets;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.items = new Map(); // id -> {root, model, key, defId, glb, anim[], top, fx}
    this.fx = new WorldFX(world);
    this.firstSync = true;
  }

  // Start loading optional .glb files; swap models in when (and if) they arrive.
  preload(defs) {
    for (const def of defs) {
      if (def.isRoad) continue;
      this.assets.ensure(def).then((proto) => {
        if (proto) this.swapModels(def.id);
      });
    }
  }

  swapModels(defId) {
    for (const item of this.items.values()) {
      if (item.defId === defId && !item.glb) {
        this.setModel(item, BUILDING_BY_ID[defId]);
        this.fx.bounce(item);
      }
    }
  }

  setModel(item, def) {
    if (item.model) item.root.remove(item.model);
    item.model = this.assets.createModel(def);
    item.glb = this.assets.hasGlb(def);
    item.root.add(item.model);
    item.anim = [];
    item.model.traverse((o) => {
      if (o.userData?.update) item.anim.push(o.userData.update);
    });
    const box = new THREE.Box3().setFromObject(item.model);
    item.top = Number.isFinite(box.max.y) ? box.max.y / (item.root.scale.y || 1) : 3;
  }

  create(b) {
    const def = BUILDING_BY_ID[b.defId];
    const root = new THREE.Group();
    root.add(makePad(def));
    const item = { root, model: null, key: '', defId: def.id, glb: false, anim: [], top: 3, fx: null };
    this.setModel(item, def);
    this.fx.attach(item);
    this.group.add(root);
    return item;
  }

  sync() {
    const live = new Set();
    for (const b of this.world.buildings.values()) {
      live.add(b.id);
      let item = this.items.get(b.id);
      const isNew = !item;
      if (isNew) {
        item = this.create(b);
        this.items.set(b.id, item);
      }
      const key = `${b.x0},${b.z0},${b.rot}`;
      if (item.key !== key) {
        const changed = item.key !== '';
        item.key = key;
        item.root.position.set(b.x0 + b.fw / 2, 0, b.z0 + b.fd / 2);
        item.root.rotation.y = (b.rot * Math.PI) / 2;
        if (changed || !this.firstSync) this.fx.bounce(item); // placed or rotated
      }
    }
    for (const [id, item] of this.items) {
      if (!live.has(id)) {
        this.group.remove(item.root);
        this.items.delete(id);
      }
    }
    this.firstSync = false;
  }

  update(t, dt = 0.016) {
    for (const item of this.items.values()) for (const fn of item.anim) fn(t);
    this.fx.update(t, dt, this.items);
  }
}
