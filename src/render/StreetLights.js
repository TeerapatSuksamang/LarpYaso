import * as THREE from 'three';
import { ROAD_BLOCKS_X, ROAD_BLOCKS_Z, ROAD_SIZE } from '../config/constants.js';
import { Y, overlayMaterial } from './Surfaces.js';

const CAP = Math.ceil((ROAD_BLOCKS_X * ROAD_BLOCKS_Z) / 2);
const POLE_H = 1.5;
const CORNER = 1.6; // sidewalk corner offset from the block centre (matches RoadRenderer)
const GLOW_R = 2.4;
const WARM = new THREE.Color(0xffc46b);

// Streetlights on every other road block: a slim pole, a bulb that brightens at dusk and a soft
// additive pool of light on the street that keeps roads and sidewalks readable at night.
export class StreetLights {
  constructor(scene, world) {
    this.world = world;
    this.seenVersion = -1;
    this.group = new THREE.Group();
    scene.add(this.group);

    const mk = (geo, mat) => {
      const m = new THREE.InstancedMesh(geo, mat, CAP);
      m.count = 0;
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    };
    const pole = new THREE.CylinderGeometry(0.05, 0.07, POLE_H, 6);
    pole.translate(0, POLE_H / 2, 0);
    this.poles = mk(pole, new THREE.MeshStandardMaterial({ color: 0x6f7690, roughness: 0.7 }));
    this.bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: WARM, emissiveIntensity: 0, roughness: 0.4 });
    this.bulbs = mk(new THREE.SphereGeometry(0.17, 10, 8), this.bulbMat);
    const disc = new THREE.CircleGeometry(GLOW_R, 28);
    disc.rotateX(-Math.PI / 2);
    this.glowMat = new THREE.MeshBasicMaterial({
      map: glowTexture(), color: WARM, ...overlayMaterial, opacity: 0,
      blending: THREE.AdditiveBlending, toneMapped: false,
    });
    this.glows = mk(disc, this.glowMat);
    this.glows.renderOrder = 5; // under ghosts, frames and badges
    this.dummy = new THREE.Object3D();
    this.level = -1;
  }

  sync() {
    const roads = this.world.roads;
    if (roads.version === this.seenVersion) return;
    this.seenVersion = roads.version;
    let n = 0;
    const d = this.dummy;
    for (const b of roads.blocks.values()) {
      // Junction corners hold traffic-light poles (TrafficLights.js), so lamps skip junction blocks.
      if ((b.bx + b.bz) & 1 || n >= CAP || roads.neighborCount(b.bx, b.bz) >= 3) continue;
      const x = b.bx * ROAD_SIZE + ROAD_SIZE / 2 + CORNER;
      const z = b.bz * ROAD_SIZE + ROAD_SIZE / 2 + CORNER;
      d.position.set(x, Y.walk, z);
      d.updateMatrix();
      this.poles.setMatrixAt(n, d.matrix);
      d.position.set(x, Y.walk + POLE_H + 0.08, z);
      d.updateMatrix();
      this.bulbs.setMatrixAt(n, d.matrix);
      d.position.set(x - CORNER / 2, Y.marking + 0.005, z - CORNER / 2);
      d.updateMatrix();
      this.glows.setMatrixAt(n, d.matrix);
      n++;
    }
    for (const m of [this.poles, this.bulbs, this.glows]) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }
  }

  // level 0..1 from lighting.js
  setLevel(level) {
    if (Math.abs(level - this.level) < 1e-4) return;
    this.level = level;
    this.bulbMat.emissiveIntensity = 2.2 * level;
    this.glowMat.opacity = 0.55 * level;
    this.glows.visible = level > 0.002;
  }
}

function glowTexture() {
  const S = 128;
  const c = new OffscreenCanvas(S, S);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
