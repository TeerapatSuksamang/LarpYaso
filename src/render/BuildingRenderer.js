import * as THREE from 'three';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { WorldFX } from './WorldFX.js';

// One ground-level model and FX badge per building.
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
      item.root.visible = b.id !== this.world.movingId;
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
