import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CELL_UNIT, MODEL_FIT, MODEL_URL } from '../config/constants.js';
import { createProcedural } from './ProceduralModels.js';

const builtModels = typeof __BUILT_MODELS__ !== 'undefined' && __BUILT_MODELS__
  ? new Set(__BUILT_MODELS__.map(MODEL_URL))
  : null;

// Drop-in .glb pipeline:
//   public/assets/models/<category>/<building.id>.glb  ->  used automatically (front faces +Z).
//   Missing file  ->  silently falls back to the procedural model.
// Every loaded model is auto-normalised (see fitToLot) and its materials softened so it blends
// with the cozy toy-town lighting.
const ROTOR_NAME = /blade|rotor|propeller|propellor|fan|vane|turbine_head|พัด/i;

// Wind turbine .glb: spin the rotor. Nodes named like blade/rotor/propeller are grouped under one pivot
// placed at their bounding-box centre, and the pivot turns about the thinnest box axis (the disc normal).
// Returns false (model stays static) when no node matches, so any wind.glb still loads.
export function spinRotor(root, speed = 1.4) {
  root.updateMatrixWorld(true);
  const parts = [];
  root.traverse((o) => {
    if (o === root || !ROTOR_NAME.test(o.name ?? '')) return;
    for (let p = o.parent; p && p !== root; p = p.parent) if (parts.includes(p)) return;
    parts.push(o);
  });
  if (!parts.length) return false;
  const box = new THREE.Box3();
  for (const p of parts) box.expandByObject(p);
  if (box.isEmpty()) return false;
  const size = box.getSize(new THREE.Vector3());
  const axis = size.x <= size.y && size.x <= size.z ? 'x' : size.y <= size.z ? 'y' : 'z';
  const pivot = new THREE.Group();
  pivot.name = 'rotor_pivot';
  pivot.position.copy(box.getCenter(new THREE.Vector3()));
  root.add(pivot);
  pivot.updateMatrixWorld(true);
  for (const p of parts) pivot.attach(p);
  pivot.userData.update = (t) => { pivot.rotation[axis] = t * speed; };
  return true;
}

export class AssetManager {
  constructor() {
    this.loader = new GLTFLoader();
    this.pending = new Map(); // id -> Promise<Object3D|null>
    this.byUrl = new Map(); // url -> Promise<Object3D|null> (one fetch per file, shared by every id)
    this.protos = new Map(); // id -> Object3D (only when a real .glb was loaded)
    this.windowMats = new Set(); // GLB materials named glass/window, lit at night
    this.windowGlow = 0;
  }

  setWindowGlow(level) {
    if (Math.abs(level - this.windowGlow) < 1e-4) return;
    this.windowGlow = level;
    for (const m of this.windowMats) {
      m.emissive.setHex(0xffc46b);
      m.emissiveIntensity = 0.85 * level;
    }
  }

  // Resolves with the loaded prototype, or null when no .glb exists. Never rejects.
  ensure(def) {
    if (this.pending.has(def.id)) return this.pending.get(def.id);
    const p = this.tryLoad(def).catch(() => null);
    this.pending.set(def.id, p);
    return p;
  }

  // Optional drop-in art outside the building catalogue (cars/, humans/). Resolves with the prototype
  // or null when the file is absent. Same missing-file rules as buildings, so no console 404 spam.
  ensureByPath(modelPath) {
    return this.ensure({ id: `extra:${modelPath}`, modelPath });
  }

  async tryLoad(def) {
    if (!def.modelPath) return null;
    const url = MODEL_URL(def.modelPath);
    if (builtModels && !builtModels.has(url)) return null;
    if (!this.byUrl.has(url)) this.byUrl.set(url, this.fetchModel(url).catch(() => null));
    const proto = await this.byUrl.get(url);
    if (proto) this.protos.set(def.id, proto);
    return proto;
  }

  async fetchModel(url) {
    // A dev/static server may answer 200 + index.html for unknown paths, so check the content type.
    const head = await fetch(url, { method: 'HEAD' });
    if (!head.ok) return null;
    const type = head.headers.get('content-type') || '';
    if (type.includes('text/html')) return null;
    const gltf = await this.loader.loadAsync(url);
    const proto = gltf.scene;
    this.prepare(proto);
    return proto;
  }

  // Shadows + colour space + toy-town material tuning (once per loaded file).
  prepare(root) {
    const seen = new Set();
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m || seen.has(m)) continue;
        seen.add(m);
        if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
        if (m.emissiveMap) m.emissiveMap.colorSpace = THREE.SRGBColorSpace;
        // matte, never shiny/plastic: drop the baked metal/rough maps and pin soft values
        m.metalnessMap = null;
        m.roughnessMap = null;
        m.metalness = 0.03;
        m.roughness = 0.78;
        if (m.normalScale) m.normalScale.set(0.6, 0.6);
        m.envMapIntensity = 0.35;
        if (/glass|window/i.test(m.name ?? '') && m.emissive) this.windowMats.add(m);
        m.needsUpdate = true;
      }
    });
  }

  hasGlb(def) {
    return this.protos.has(def.id);
  }

  // Synchronous: cached .glb clone if available, otherwise the procedural model.
  createModel(def) {
    const proto = this.protos.get(def.id);
    if (!proto) return createProcedural(def);
    const clone = proto.clone(true);
    if (def.id === 'wind') spinRotor(clone);
    return this.fitToLot(clone, def);
  }

  // Centre X/Z, put the bottom exactly at grass level, and scale uniformly so the model
  // fits (w*CELL*MODEL_FIT) x (d*CELL*MODEL_FIT).
  fitToLot(obj, def) {
    const wrap = new THREE.Group();
    wrap.name = `glb_${def.id}`;
    wrap.add(obj);
    let box = new THREE.Box3().setFromObject(obj);
    if (box.isEmpty()) return wrap; // empty scene: nothing to fit, avoid NaN/Infinity transforms
    const size = box.getSize(new THREE.Vector3());
    const s = Math.min((def.w * CELL_UNIT * MODEL_FIT) / (size.x || 1), (def.d * CELL_UNIT * MODEL_FIT) / (size.z || 1));
    obj.scale.multiplyScalar(s);
    box = new THREE.Box3().setFromObject(obj);
    const c = box.getCenter(new THREE.Vector3());
    obj.position.x -= c.x;
    obj.position.z -= c.z;
    obj.position.y -= box.min.y;
    return wrap;
  }
}
