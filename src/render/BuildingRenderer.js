import * as THREE from 'three';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { WorldFX } from './WorldFX.js';
import { smokePlume } from './ProceduralModels.js';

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
    if (item.plume) item.root.remove(item.plume);
    item.plume = null;
    // A .glb brings no puffs, so polluting sources get a stack plume that follows the haze levels.
    if (item.glb && ((def.stats.pollution ?? 0) > 0 || def.stats.burnCap)) {
      item.plume = new THREE.Group();
      const box = new THREE.Box3().setFromObject(item.model);
      const y = Number.isFinite(box.max.y) ? box.max.y : 3;
      smokePlume(item.plume, def.w * 0.28, y, -def.d * 0.28, def.stats.burnCap ? 'burnSmoke' : 'smoke');
      item.root.add(item.plume);
    }
    item.anim = [];
    item.root.traverse((o) => {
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
    if (!def.isTree) this.fx.attach(item);
    this.group.add(root);
    return item;
  }

  sync() {
    const live = new Set();
    for (const b of this.world.buildings.values()) {
      live.add(b.id);
      let item = this.items.get(b.id);
      if (item && item.defId !== b.defId) {
        this.group.remove(item.root);
        item = null;
      }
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

  // A canopy projects beyond its occupied grass cells. Hit the nearest model
  // first, excluding sprites and the hidden source of a move.
  pick(ray) {
    let distance = Infinity;
    let entity = null;
    for (const [id, item] of this.items) {
      if (!item.root.visible) continue;
      const hit = ray.intersectObject(item.model, true)[0];
      if (hit && hit.distance < distance) {
        distance = hit.distance;
        entity = { kind: 'building', id };
      }
    }
    return entity;
  }

  update(t, dt = 0.016) {
    for (const [id, item] of this.items) {
      if (BUILDING_BY_ID[item.defId].isTree) {
        item.model.rotation.z = 0.027 * Math.sin(1.55 * t + id * 2.4);
      }
      for (const fn of item.anim) fn(t);
    }
    this.fx.update(t, dt, this.items);
  }
}
