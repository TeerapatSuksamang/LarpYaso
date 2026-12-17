import * as THREE from 'three';
import { VEHICLES } from '../config/constants.js';
import { HUMAN_MODELS } from '../data/modelManifest.js';
import { FleetRenderer } from './FleetRenderer.js';
import { Y } from './Surfaces.js';

// Draws the representative residents from NpcSystem: a person while walking, a vehicle while
// riding (never both). Optional GLBs: humans/<look>.glb and the VEHICLES model paths.
// Models face +Z; they are scaled by height (people) or length (vehicles).
const LOOKS = HUMAN_MODELS.map((h) => h.id);
const HEIGHT = { man: 0.78, woman: 0.74, boy: 0.56, girl: 0.54 };
const LENGTH = { car: 1.55, moto: 0.95 };
const SHIRTS = [0xff8a80, 0x82b1ff, 0xffd180, 0xa5d6a7, 0xce93d8, 0x80deea];
const BODY = [0xef6c5a, 0x5b8def, 0xf4b942, 0x6cc47a, 0xa974d6, 0x4fc3d0, 0xf28fb5];

function shadowed(obj) {
  obj.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return obj;
}

// Toy-like fallback person: body capsule + head.
function proceduralPerson(look, id) {
  const g = new THREE.Group();
  const h = HEIGHT[look];
  const shirt = new THREE.MeshStandardMaterial({ color: SHIRTS[id % SHIRTS.length], roughness: 0.8 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xf2c9a0, roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(h * 0.16, h * 0.42, 4, 8), shirt);
  body.position.y = h * 0.37;
  const head = new THREE.Mesh(new THREE.SphereGeometry(h * 0.15, 12, 10), skin);
  head.position.y = h * 0.82;
  g.add(body, head);
  return shadowed(g);
}

function proceduralVehicle(kind, id) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: BODY[id % BODY.length], roughness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfefff, roughness: 0.3 });
  const tyre = new THREE.MeshStandardMaterial({ color: 0x3a3a44, roughness: 0.9 });
  if (kind === 'moto') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.8), paint);
    frame.position.y = 0.3;
    const rider = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.25, 4, 8), glass);
    rider.position.set(0, 0.62, -0.05);
    g.add(frame, rider);
    for (const z of [-0.3, 0.3]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 12), tyre);
      w.rotation.z = Math.PI / 2;
      w.position.set(0, 0.15, z);
      g.add(w);
    }
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.32, 1.5), paint);
    body.position.y = 0.3;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.26, 0.8), glass);
    cab.position.set(0, 0.58, -0.08);
    g.add(body, cab);
    for (const x of [-0.36, 0.36]) for (const z of [-0.48, 0.48]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 12), tyre);
      w.rotation.z = Math.PI / 2;
      w.position.set(x, 0.15, z);
      g.add(w);
    }
  }
  return shadowed(g);
}

// Centre on X/Z, ground at y=0 and scale so the height (or length) matches.
function fit(proto, size, byLength) {
  const obj = proto.clone(true);
  const wrap = new THREE.Group();
  wrap.add(obj);
  let box = new THREE.Box3().setFromObject(obj);
  const s = box.getSize(new THREE.Vector3());
  const k = size / ((byLength ? Math.max(s.x, s.z) : s.y) || 1);
  obj.scale.multiplyScalar(k);
  box = new THREE.Box3().setFromObject(obj);
  const c = box.getCenter(new THREE.Vector3());
  obj.position.x -= c.x;
  obj.position.z -= c.z;
  obj.position.y -= box.min.y;
  return wrap;
}

export class NpcRenderer {
  constructor(scene, npcs, assets) {
    this.npcs = npcs;
    this.assets = assets;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.fleet = new FleetRenderer(this.group, path => {
      const proto = this.protos.get(path);
      return proto ? fit(proto, LENGTH.car, true) : null;
    });
    this.items = new Map(); // agent id -> {person, vehicle, vehicleKey}
    this.protos = new Map(); // look or modelPath -> Object3D
    for (const look of LOOKS) this.load(look, `humans/${look}.glb`);
    for (const v of VEHICLES) this.load(v.modelPath, v.modelPath);
  }

  load(key, modelPath) {
    this.assets.ensure({ id: `npc:${key}`, modelPath }).then((proto) => {
      if (!proto) return;
      this.protos.set(key, proto);
      // swap fallbacks that are already on screen
      for (const item of this.items.values()) {
        if (item.look === key) this.setPerson(item);
        if (item.vehicleKey === key) item.vehicleKey = null;
      }
    });
  }

  setPerson(item) {
    if (item.person) item.root.remove(item.person);
    const proto = this.protos.get(item.look);
    item.person = proto ? fit(proto, HEIGHT[item.look], false) : proceduralPerson(item.look, item.id);
    item.root.add(item.person);
  }

  setVehicle(item, a) {
    if (item.vehicle) item.root.remove(item.vehicle);
    const proto = this.protos.get(a.vehicle);
    item.vehicle = proto ? fit(proto, LENGTH[a.mode], true) : proceduralVehicle(a.mode, a.id);
    item.vehicleKey = a.vehicle;
    item.root.add(item.vehicle);
  }

  update() {
    this.fleet.update(this.npcs.fleet.active);
    const live = new Set();
    for (const a of this.npcs.agents) {
      live.add(a.id);
      let item = this.items.get(a.id);
      if (!item) {
        item = { id: a.id, look: a.look, root: new THREE.Group(), person: null, vehicle: null, vehicleKey: null };
        item.root.userData.npcId = a.id;
        this.setPerson(item);
        this.group.add(item.root);
        this.items.set(a.id, item);
      }
      const shown = a.state === 'travel' || (a.state === 'wait' && a.onStreet);
      item.root.visible = shown;
      if (!shown) continue;
      const ride = a.riding && a.vehicle;
      if (ride && item.vehicleKey !== a.vehicle) this.setVehicle(item, a);
      item.person.visible = !ride;
      if (item.vehicle) item.vehicle.visible = !!ride;
      const bob = ride || a.state !== 'travel' ? 0 : Math.abs(Math.sin(a.walked * 7)) * 0.05;
      item.root.position.set(a.pos.x, (ride ? Y.street : Y.walk) + bob, a.pos.z);
      item.root.rotation.y = a.heading;
    }
    for (const [id, item] of this.items) {
      if (!live.has(id)) {
        this.group.remove(item.root);
        this.items.delete(id);
      }
    }
  }

  // Nearest visible resident under the pointer. A generous sphere keeps small people tappable.
  pick(ray) {
    let best = null;
    let distance = Infinity;
    const p = new THREE.Vector3();
    for (const [id, item] of this.items) {
      if (!item.root.visible) continue;
      const ride = item.vehicle?.visible;
      p.copy(item.root.position).y += ride ? 0.4 : 0.45;
      if (ray.ray.distanceToPoint(p) > (ride ? 0.9 : 0.6)) continue;
      const d = ray.ray.origin.distanceTo(p);
      if (d < distance) {
        distance = d;
        best = { kind: 'npc', id };
      }
    }
    return this.fleet.pick(ray, distance) ?? best;
  }
}
