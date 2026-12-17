import { Y, overlayMaterial } from './Surfaces.js';
import * as THREE from 'three';
import { PLANT_COUNT, ROAD_SIZE, plantLabel } from '../config/constants.js';

const OK = 0x4fc07a;
const BAD = 0xe5645a;
const AMBER = 0xffb53a;
const GOLD = 0xffd76a;

function arrowGeometry() {
  // drawn in shape space; after rotateX(-90deg) the tip points toward world +Z (building front)
  const s = new THREE.Shape();
  const pts = [
    [-0.18, 0.6],
    [0.18, 0.6],
    [0.18, -0.2],
    [0.48, -0.2],
    [0, -0.95],
    [-0.48, -0.2],
    [-0.18, -0.2],
  ];
  s.moveTo(...pts[0]);
  for (const p of pts.slice(1)) s.lineTo(...p);
  s.closePath();
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2);
  return g;
}

function frameMesh(w, d, color, thick = 0.28) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, ...overlayMaterial, opacity: 0.95, depthTest: false, toneMapped: false, fog: false });
  const parts = [
    [w + thick, thick, 0, -d / 2],
    [w + thick, thick, 0, d / 2],
    [thick, d - thick, -w / 2, 0],
    [thick, d - thick, w / 2, 0],
  ];
  for (const [pw, pd, x, z] of parts) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd).rotateX(-Math.PI / 2), mat);
    m.position.set(x, Y.frame, z);
    m.renderOrder = 900;
    g.add(m);
  }
  g.userData.mat = mat;
  return g;
}

function disposeFrame(frame) {
  for (const edge of frame.children) edge.geometry.dispose();
  frame.userData.mat.dispose();
}

function unlockTexture(label, cost) {
  const c = new OffscreenCanvas(560, 112);
  const x = c.getContext('2d');
  const fill = x.createLinearGradient(0, 6, 0, 98);
  fill.addColorStop(0, '#fffef1');
  fill.addColorStop(1, cost ? '#ffdd8b' : '#a4ef89');
  x.fillStyle = fill;
  x.strokeStyle = '#975637';
  x.lineWidth = 7;
  x.shadowColor = '#56392380';
  x.shadowOffsetY = 7;
  x.beginPath();
  x.roundRect(6, 5, 548, 94, 47);
  x.fill();
  x.shadowOffsetY = 0;
  x.stroke();
  x.fillStyle = '#533324';
  x.font = '600 35px "Kanit", Tahoma, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const text = cost ? `🔒 ปลดล็อกโซน ${label} · $${cost.toLocaleString('en-US')}` : `✨ เปิดโซน ${label} แล้ว!`;
  x.fillText(text, 280, 54, 510);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Everything transient that floats over the world: placement ghost, selection frame,
// bulldoze highlight, amber road-mouth zones, and the in-world "unlock Plant" buttons.
export class OverlayRenderer {
  constructor(scene, world, assets) {
    this.scene = scene;
    this.world = world;
    this.assets = assets;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.arrowGeo = arrowGeometry();

    // ghost
    this.ghost = new THREE.Group();
    this.ghost.visible = false;
    this.group.add(this.ghost);
    this.ghostKey = '';
    this.ghostModel = null;
    this.ghostPad = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: OK, ...overlayMaterial, opacity: 0.4, toneMapped: false, fog: false }),
    );
    this.ghostPad.position.y = Y.ghost;
    this.ghostPad.renderOrder = 800;
    this.group.add(this.ghostPad);
    this.ghostPad.visible = false;
    this.ghostArrow = new THREE.Mesh(this.arrowGeo, new THREE.MeshBasicMaterial({ color: 0xfff6d6, ...overlayMaterial, opacity: 0.95, depthTest: false, toneMapped: false, fog: false }));
    this.ghostArrow.renderOrder = 950;
    this.ghostArrow.position.y = Y.arrow;
    this.ghost.add(this.ghostArrow);

    // hover / bulldoze highlight
    this.hover = frameMesh(1, 1, BAD);
    this.hover.visible = false;
    this.group.add(this.hover);

    // selection
    this.selection = new THREE.Group();
    this.selection.visible = false;
    this.group.add(this.selection);
    this.selFrame = null;
    this.selArrow = new THREE.Mesh(this.arrowGeo, new THREE.MeshBasicMaterial({ color: GOLD, ...overlayMaterial, opacity: 0.95, depthTest: false, toneMapped: false, fog: false }));
    this.selArrow.renderOrder = 950;
    this.selArrow.position.y = Y.arrow;
    this.selection.add(this.selArrow);

    // road mouths
    this.mouthVisible = false;
    this.mouthMesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(ROAD_SIZE - 0.3, ROAD_SIZE - 0.3).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: AMBER, ...overlayMaterial, opacity: 0.38, toneMapped: false, fog: false }),
      3600,
    );
    this.mouthMesh.count = 0;
    this.mouthMesh.frustumCulled = false;
    this.mouthMesh.renderOrder = 700;
    this.mouthMesh.visible = false;
    this.group.add(this.mouthMesh);

    // unlock buttons (sprites, one per plant)
    this.buttons = [];
    this.hoverButton = -1;
    for (let i = 0; i < PLANT_COUNT; i++) {
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, ...overlayMaterial, toneMapped: false, fog: false }));
      spr.renderOrder = 999;
      spr.visible = false;
      const c = world.plants.centerCell(i);
      spr.position.set(c.x, 7, c.z);
      this.group.add(spr);
      this.buttons.push(spr);
    }
    this.refreshPlants();
    this.refreshMouths();
  }

  setSign(i, cost) {
    const b = this.buttons[i];
    if (b.userData.cost === cost) return;
    b.material.map?.dispose();
    b.material.map = unlockTexture(plantLabel(i), cost);
    b.material.needsUpdate = true;
    b.userData.cost = cost;
  }

  // ---- ghost ----
  clearGhost() {
    this.ghost.visible = false;
    this.ghostPad.visible = false;
  }

  // info: {def, x0, z0, fw, fd, rot, valid}
  setGhost(info) {
    const { def, x0, z0, fw, fd, rot, valid } = info;
    const key = `${def.id}|${this.assets.hasGlb(def)}`;
    if (key !== this.ghostKey) {
      this.ghostKey = key;
      if (this.ghostModel) {
        this.ghost.remove(this.ghostModel);
        this.ghostModel.traverse((o) => {
          if (o.isMesh) for (const mat of [o.material].flat()) mat.dispose();
        });
      }
      this.ghostModel = this.assets.createModel(def);
      this.ghostModel.traverse((o) => {
        if (o.isMesh) {
          const clone = (mat) => Object.assign(mat.clone(), overlayMaterial, { opacity: 0.72 });
          o.material = Array.isArray(o.material) ? o.material.map(clone) : clone(o.material);
          o.renderOrder = 850;
          o.castShadow = false;
          o.userData.update = undefined;
        }
      });
      this.ghost.add(this.ghostModel);
      this.ghostArrow.visible = !def.isRoad;
    }
    const color = valid ? OK : BAD;
    this.ghostModel.traverse((o) => {
      if (o.isMesh) {
        for (const mat of [o.material].flat()) {
          mat.emissive?.setHex(color);
          mat.emissiveIntensity = 0.28;
        }
      }
    });
    this.ghostPad.material.color.setHex(color);
    this.ghostPad.scale.set(fw, 1, fd);
    this.ghostPad.position.set(x0 + fw / 2, Y.ghost, z0 + fd / 2);
    this.ghostPad.visible = true;
    this.ghost.position.set(x0 + fw / 2, 0, z0 + fd / 2);
    this.ghost.rotation.y = (rot * Math.PI) / 2;
    this.ghostArrow.position.set(0, Y.arrow, def.d / 2 + 1.0);
    this.ghost.visible = true;
  }

  // ---- hover (bulldoze) ----
  setHover(rect) {
    const key = rect ? `${rect.x},${rect.z},${rect.w},${rect.d}` : '';
    if (key === this.hoverKey) return;
    this.hoverKey = key;
    if (!rect) {
      this.hover.visible = false;
      return;
    }
    this.group.remove(this.hover);
    disposeFrame(this.hover);
    this.hover = frameMesh(rect.w, rect.d, BAD);
    this.hover.position.set(rect.x + rect.w / 2, 0, rect.z + rect.d / 2);
    this.group.add(this.hover);
  }

  // ---- selection ----
  setSelection(entity) {
    if (this.selFrame) {
      this.selection.remove(this.selFrame);
      disposeFrame(this.selFrame);
      this.selFrame = null;
    }
    if (!entity || !this.world.entityExists(entity)) {
      this.selection.visible = false;
      return;
    }
    let x;
    let z;
    let w;
    let d;
    let rot = 0;
    let arrow = false;
    if (entity.kind === 'road') {
      x = entity.bx * ROAD_SIZE;
      z = entity.bz * ROAD_SIZE;
      w = d = ROAD_SIZE;
    } else {
      const b = this.world.buildings.get(entity.id);
      x = b.x0;
      z = b.z0;
      w = b.fw;
      d = b.fd;
      rot = b.rot;
      arrow = !b.wild;
    }
    this.selFrame = frameMesh(w, d, GOLD, 0.34);
    this.selection.add(this.selFrame);
    this.selection.position.set(x + w / 2, 0, z + d / 2);
    this.selection.rotation.y = 0;
    this.selFrame.visible = true;
    this.selArrow.visible = arrow;
    if (arrow) {
      // arrow lives outside the rotated building: place it at the front edge in world space
      const dir = [
        [0, 1],
        [1, 0],
        [0, -1],
        [-1, 0],
      ][rot];
      const half = (dir[0] !== 0 ? w : d) / 2 + 1.0;
      this.selArrow.position.set(dir[0] * half, Y.arrow, dir[1] * half);
      this.selArrow.rotation.y = (rot * Math.PI) / 2;
    }
    this.selection.visible = true;
  }

  // ---- road mouths ----
  refreshMouths() {
    const list = this.world.roads.mouths;
    const d = new THREE.Object3D();
    list.forEach((m, i) => {
      d.position.set(m.bx * ROAD_SIZE + ROAD_SIZE / 2, Y.mouth, m.bz * ROAD_SIZE + ROAD_SIZE / 2);
      d.updateMatrix();
      this.mouthMesh.setMatrixAt(i, d.matrix);
    });
    this.mouthMesh.count = list.length;
    this.mouthMesh.instanceMatrix.needsUpdate = true;
  }

  setMouthsVisible(v) {
    this.mouthVisible = v;
    this.mouthMesh.visible = v;
  }

  // ---- unlock buttons ----
  refreshPlants() {
    const plants = this.world.plants;
    const cost = plants.unlockCost();
    this.buttons.forEach((b, i) => {
      const available = plants.isPurchasable(i);
      if (available) {
        if (b.userData.pop) b.userData.pop = false;
        this.setSign(i, cost);
      }
      b.visible = available || !!b.userData.pop;
    });
  }

  plantFeedback(idx, ok) {
    const b = this.buttons[idx];
    if (!b?.visible || b.userData.pop) return;
    if (ok) this.setSign(idx, 0);
    b.userData.pop = ok;
    b.userData.start = performance.now() / 1000;
  }

  updateButtons(t, cameraCtl) {
    const upp = cameraCtl.viewHeight / cameraCtl.viewport.h;
    this.buttons.forEach((b, i) => {
      if (!b.visible) return;
      const data = b.userData;
      const age = Math.max(0, t - (data.start ?? -10));
      if (data.pop && age > 0.75) {
        data.pop = b.visible = false;
        return;
      }
      const pop = data.pop ? Math.sin(Math.min(1, age / 0.32) * Math.PI) : 0;
      const shake = !data.pop && age < 0.4 ? Math.sin(age * 63) * (1 - age / 0.4) : 0;
      const k = 1 + pop * 0.2 + (i === this.hoverButton ? 0.06 : 0);
      data.width = Math.min(240, cameraCtl.viewport.w * 0.77, Math.max(156, 104 / upp)) * k;
      data.height = data.width / 5;
      b.scale.set(data.width * upp, data.height * upp, 1);
      b.material.rotation = shake * 0.08;
      b.center.x = 0.5 + shake * 0.05;
      b.material.opacity = data.pop ? Math.min(1, (0.75 - age) * 4) : 1;
      b.position.y = 7 + Math.sin(t * 2.2 + i) * 0.35 + (data.pop ? age * upp * 36 : 0);
    });
  }

  hitButton(clientX, clientY, sceneMgr) {
    for (const [i, b] of this.buttons.entries()) {
      if (!b.visible || b.userData.pop) continue;
      const p = sceneMgr.toScreen(b.position.x, b.position.y, b.position.z);
      if (p.visible && Math.abs(clientX - p.x) <= b.userData.width / 2
        && Math.abs(clientY - p.y) <= Math.max(22, b.userData.height / 2)) return i;
    }
    return -1;
  }

  update(t) {
    if (this.selection.visible && this.selFrame) {
      const k = 0.75 + 0.25 * Math.sin(t * 5);
      this.selFrame.userData.mat.opacity = k;
    }
  }
}
