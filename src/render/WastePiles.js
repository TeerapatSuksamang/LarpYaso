import * as THREE from 'three';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { overlayMaterial } from './Surfaces.js';
import { bubbleTexture } from './WorldFX.js';

// Waste piles at accumulation points (GDD p.08 and p.13), driven by the waste meter alone,
// independent of haze. Bands from pollutionFx.js: 1 = bags with a 🗑 marker at the biggest
// producers, 2 = piles at more of them, 3 = overflow everywhere waste is made.
const SHARE = [0, 0.34, 0.67, 1];
const BAG_COLORS = [0x3f5f4a, 0x2f3b45, 0x56708a, 0x6a5a48];

export class WastePiles {
  constructor(scene, world) {
    this.world = world;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.bagGeo = new THREE.SphereGeometry(0.32, 10, 8);
    this.bagMats = BAG_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 }));
    this.stainMat = new THREE.MeshStandardMaterial({ color: 0x6b5a3e, roughness: 1, transparent: true, opacity: 0.55, depthWrite: false });
    this.stainGeo = new THREE.CircleGeometry(1, 18);
    this.markerMat = new THREE.SpriteMaterial({ map: bubbleTexture('waste'), ...overlayMaterial, depthTest: false, toneMapped: false, fog: false });
    this.key = '';
    this.piles = [];
    this.reducedMotion = false;
  }

  setReducedMotion(on) {
    this.reducedMotion = !!on;
  }

  // Producers are sorted by waste made, biggest first, so the first piles mark the worst spots.
  producers() {
    return this.world.list()
      .filter((b) => b.active && !b.wild && (BUILDING_BY_ID[b.defId].stats.waste ?? 0) > 0)
      .sort((a, b) => (BUILDING_BY_ID[b.defId].stats.waste - BUILDING_BY_ID[a.defId].stats.waste) || a.id - b.id);
  }

  sync(level) {
    const list = level > 0 ? this.producers() : [];
    const count = Math.ceil(list.length * SHARE[level]);
    const chosen = list.slice(0, count);
    const key = `${level}|${chosen.map((b) => `${b.id}:${b.x0},${b.z0},${b.fw},${b.fd}`).join(';')}`;
    if (key === this.key) return;
    this.key = key;
    this.group.clear();
    this.piles = [];
    for (const b of chosen) this.piles.push(this.build(b, level));
  }

  build(b, level) {
    const pile = new THREE.Group();
    // Front-left corner of the lot, just inside the footprint, so it never blocks a road.
    pile.position.set(b.x0 + 0.55, 0, b.z0 + b.fd - 0.55);
    const bags = level === 3 ? 7 : level === 2 ? 4 : 2;
    for (let i = 0; i < bags; i++) {
      const bag = new THREE.Mesh(this.bagGeo, this.bagMats[(b.id + i) % this.bagMats.length]);
      const a = i * 2.4 + b.id;
      const r = i === 0 ? 0 : 0.28 + 0.1 * (i % 3);
      const s = 0.75 + 0.25 * ((i * 7 + b.id) % 3) / 2;
      bag.position.set(Math.cos(a) * r, 0.22 * s + (i > 4 ? 0.3 : 0), Math.sin(a) * r);
      bag.scale.set(s, s * 0.85, s);
      bag.castShadow = true;
      pile.add(bag);
    }
    if (level === 3) {
      const stain = new THREE.Mesh(this.stainGeo, this.stainMat);
      stain.rotation.x = -Math.PI / 2;
      stain.position.y = 0.02;
      stain.scale.setScalar(1.05);
      pile.add(stain);
    }
    const marker = new THREE.Sprite(this.markerMat);
    marker.scale.set(1.3, 1.45, 1);
    marker.center.set(0.5, 0.12);
    marker.position.y = 1.0;
    marker.renderOrder = 997;
    pile.add(marker);
    this.group.add(pile);
    return { pile, marker, phase: b.id * 1.7 };
  }

  update(t) {
    for (const p of this.piles) {
      p.marker.position.y = 1.0 + (this.reducedMotion ? 0 : Math.sin(t * 2.2 + p.phase) * 0.12);
    }
  }
}
