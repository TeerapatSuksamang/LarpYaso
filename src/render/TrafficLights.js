import * as THREE from 'three';
import { ROAD_SIZE } from '../config/constants.js';
import { DIRS } from '../core/RoadControls.js';
import { Y, overlayMaterial } from './Surfaces.js';

const CAP_HEADS = 1600; // signal heads (one per approach)
const POLE_H = 1.9;
const CORNER = 1.6;
const ON = { red: new THREE.Color(0xff4a3d), amber: new THREE.Color(0xffb02e), green: new THREE.Color(0x3ddc6b) };
const OFF = new THREE.Color(0x3b4052);
const LAMPS = ['red', 'amber', 'green']; // top to bottom

// Camera-facing curb signs share one material per distinct display.
function pedestrianMaterial(figure, countdown) {
  const canvas = new OffscreenCanvas(96, 112);
  const ctx = canvas.getContext('2d');
  const walk = figure === 'walk';
  ctx.fillStyle = '#202d40';
  ctx.beginPath();
  ctx.roundRect(3, 3, 90, 106, 15);
  ctx.fill();
  ctx.fillStyle = ctx.strokeStyle = walk ? '#56ff97' : '#ff625a';
  const x = countdown == null ? 48 : 29;
  ctx.beginPath();
  ctx.arc(x, 23, 11, 0, 2 * Math.PI);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, 42);
  ctx.lineTo(x, 65);
  for (const side of [-1, 1]) {
    ctx.moveTo(x, 44);
    ctx.lineTo(x + side * (walk ? 23 : 15), walk ? 47 - side * 9 : 62);
    ctx.moveTo(x, 65);
    ctx.lineTo(x + side * (walk ? 21 : 7), 91);
  }
  ctx.stroke();
  if (countdown != null) {
    ctx.font = 'bold 48px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(String(countdown), 53, 73, 38);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map, toneMapped: false, fog: false });
}

// Traffic-light heads on every approach of a lit junction, the crosswalk hover preview and the
// approach highlight of a selected junction. Reads RoadControls; never edits it.
export class TrafficLights {
  constructor(scene, world) {
    this.world = world;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.curbSigns = new Map();
    this.signMaterials = new Map();
    this.seen = '';
    this.heads = []; // [{key, axis}] per instance

    const mk = (geo, mat, cap) => {
      const m = new THREE.InstancedMesh(geo, mat, cap);
      m.count = 0;
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    };
    const pole = new THREE.CylinderGeometry(0.06, 0.08, POLE_H, 6);
    pole.translate(0, POLE_H / 2, 0);
    this.poles = mk(pole, new THREE.MeshStandardMaterial({ color: 0x5d6478, roughness: 0.6 }), CAP_HEADS);
    this.poles.castShadow = true;
    this.boxes = mk(new THREE.BoxGeometry(0.3, 0.78, 0.3), new THREE.MeshStandardMaterial({ color: 0x40465a, roughness: 0.5 }), CAP_HEADS);
    // Lamps are unlit so they read clearly by day and night.
    this.lamps = mk(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), CAP_HEADS * 3);
    this.lamps.setColorAt(0, OFF);
    this.dummy = new THREE.Object3D();

    // crosswalk preview: four stripes
    this.previewMat = new THREE.MeshBasicMaterial({ color: 0xffffff, ...overlayMaterial, opacity: 0.85, depthTest: false, toneMapped: false, fog: false });
    this.preview = new THREE.Group();
    const stripe = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.previewStripes = [0, 1, 2, 3].map(() => {
      const s = new THREE.Mesh(stripe, this.previewMat);
      s.renderOrder = 860;
      this.preview.add(s);
      return s;
    });
    this.preview.visible = false;
    this.group.add(this.preview);

    // approach highlight for a selected junction
    this.armMat = new THREE.MeshBasicMaterial({ color: 0xffc53d, ...overlayMaterial, opacity: 0.45, depthTest: false, toneMapped: false, fog: false });
    this.armQuads = [0, 1, 2, 3].map(() => {
      const q = new THREE.Mesh(stripe, this.armMat);
      q.renderOrder = 820;
      q.visible = false;
      this.group.add(q);
      return q;
    });
  }

  sync() {
    const c = this.world.roadControls;
    const key = `${this.world.roads.version}|${c.version}`;
    if (key === this.seen) return;
    this.seen = key;
    const keep = new Set(c.crossingIds());
    for (const [id, signs] of this.curbSigns) {
      if (keep.has(id) || c.ped.get(id)?.crossers.size) continue;
      this.group.remove(...signs);
      this.curbSigns.delete(id);
    }
    for (const id of keep) {
      const mark = c.crossingGeom(id);
      let signs = this.curbSigns.get(id);
      if (!signs) {
        signs = [new THREE.Sprite(this.signMaterial(c.pedSignal(id))), new THREE.Sprite(this.signMaterial(c.pedSignal(id)))];
        this.group.add(...signs);
        this.curbSigns.set(id, signs);
      }
      signs.forEach((sprite, i) => {
        const { x, z } = mark.ends[i];
        sprite.position.set(x, Y.walk + 1.15, z);
        sprite.scale.set(0.67, 0.78, 1);
      });
    }
    this.heads = [];
    const d = this.dummy;
    let n = 0;
    for (const jKey of c.litJunctions()) {
      const b = this.world.roads.blocks.get(jKey);
      const m = c.arms.get(jKey);
      const cx = b.bx * ROAD_SIZE + ROAD_SIZE / 2;
      const cz = b.bz * ROAD_SIZE + ROAD_SIZE / 2;
      for (let dir = 0; dir < 4 && n < CAP_HEADS; dir++) {
        if (!(m & (1 << dir))) continue; // a missing arm stays inactive
        const [dx, dz] = DIRS[dir];
        const x = cx + dx * CORNER - dz * CORNER;
        const z = cz + dz * CORNER + dx * CORNER;
        d.rotation.set(0, Math.atan2(dx, dz), 0); // lamps face traffic arriving along this arm
        d.position.set(x, Y.walk, z);
        d.scale.set(1, 1, 1);
        d.updateMatrix();
        this.poles.setMatrixAt(n, d.matrix);
        d.position.set(x, Y.walk + POLE_H + 0.2, z);
        d.updateMatrix();
        this.boxes.setMatrixAt(n, d.matrix);
        LAMPS.forEach((_, i) => {
          d.position.set(x + dx * 0.16, Y.walk + POLE_H + 0.42 - i * 0.24, z + dz * 0.16);
          d.updateMatrix();
          this.lamps.setMatrixAt(n * 3 + i, d.matrix);
        });
        this.heads.push({ key: jKey, axis: dx ? 'ew' : 'ns' });
        n++;
      }
    }
    this.poles.count = n;
    this.boxes.count = n;
    this.lamps.count = n * 3;
    for (const mesh of [this.poles, this.boxes, this.lamps]) mesh.instanceMatrix.needsUpdate = true;
    this.lampKey = '';
  }

  signMaterial({ figure, countdown }) {
    const key = figure + (countdown ?? '');
    if (!this.signMaterials.has(key)) this.signMaterials.set(key, pedestrianMaterial(figure, countdown));
    return this.signMaterials.get(key);
  }

  // Per frame: colour each head from its junction's current phase.
  update() {
    const c = this.world.roadControls;
    for (const [id, signs] of this.curbSigns) {
      if (!c.crossingExists(id) && !c.ped.get(id)?.crossers.size) {
        this.group.remove(...signs);
        this.curbSigns.delete(id);
        continue;
      }
      const mat = this.signMaterial(c.pedSignal(id));
      for (const sign of signs) sign.material = mat;
    }
    let key = '';
    for (const h of this.heads) key += `${c.signalAt(h.key)?.[h.axis]}|`;
    if (key === this.lampKey) return;
    this.lampKey = key;
    this.heads.forEach((h, n) => {
      const state = c.signalAt(h.key)?.[h.axis];
      LAMPS.forEach((lamp, i) => this.lamps.setColorAt(n * 3 + i, state === lamp ? ON[lamp] : OFF));
    });
    if (this.lamps.instanceColor) this.lamps.instanceColor.needsUpdate = true;
  }

  // t: RoadControls.target() result or null. White stripes add a crossing, red ones remove it.
  setPreview(t) {
    if (!t?.ok) {
      this.preview.visible = false;
      return;
    }
    const { x, z, axis } = t.mark;
    const horiz = axis === 'x';
    this.previewStripes.forEach((s, i) => {
      const off = (i - 1.5) * 0.5;
      s.position.set(horiz ? x : x + off, Y.ghost, horiz ? z + off : z);
      s.scale.set(horiz ? 0.55 : 0.2, 1, horiz ? 0.2 : 0.55);
    });
    this.previewMat.color.setHex(t.has ? 0xff6b5e : 0xffffff);
    this.preview.visible = true;
  }

  // Highlight every approach of a selected junction (road entity), or clear with null.
  setSelection(entity) {
    const j = entity?.kind === 'road' ? this.world.roadControls.junctionAt(entity.bx, entity.bz) : null;
    this.armQuads.forEach((q, dir) => {
      q.visible = !!j && !!(j.mask & (1 << dir));
      if (!q.visible) return;
      const [dx, dz] = DIRS[dir];
      q.position.set(entity.bx * ROAD_SIZE + 2 + dx * 1.6, Y.frame - 0.01, entity.bz * ROAD_SIZE + 2 + dz * 1.6);
      q.scale.set(dx ? 0.8 : 2.4, 1, dx ? 2.4 : 0.8);
    });
  }
}
