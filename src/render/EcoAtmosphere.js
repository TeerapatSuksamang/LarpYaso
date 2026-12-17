import * as THREE from 'three';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { ecoProfile, spriteBudget, stepProfile, SMOG_POOL } from './ecoProfile.js';

const CLOUD_Y = 15;
const WISP_RISE = 7;
const SMOG_TINT = 0xd9d3a8;
const WISP_TINT = 0xb9b6a4;
// Optional art: set VITE_SMOG_PUFF=1 and drop public/assets/textures/smog_puff.png. Off by default so a
// missing file never causes a 404 in the console.
const PUFF_URL = `${import.meta.env?.BASE_URL ?? './'}assets/textures/smog_puff.png`;
const USE_PUFF_FILE = import.meta.env?.VITE_SMOG_PUFF === '1';

// Soft multi-puff radial texture, drawn once (OffscreenCanvas keeps DOM out of render code).
function puffTexture() {
  const size = 256;
  const canvas = new OffscreenCanvas(size, size);
  const g = canvas.getContext('2d');
  const puffs = [[0.5, 0.52, 0.3], [0.32, 0.58, 0.2], [0.68, 0.58, 0.21], [0.42, 0.38, 0.18], [0.6, 0.4, 0.17], [0.5, 0.66, 0.16]];
  for (const [x, y, r] of puffs) {
    const grad = g.createRadialGradient(x * size, y * size, 0, x * size, y * size, r * size);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.4)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Eco-driven look: lights, sky, fog, river tint, drifting smog clouds and smoke wisps above polluters.
// Reads the world and metrics only. It never changes game state.
export class EcoAtmosphere {
  constructor({ bus, sceneMgr, terrain, world, initialEco = 100 }) {
    this.sceneMgr = sceneMgr;
    this.scene = sceneMgr.scene;
    this.terrain = terrain;
    this.world = world;
    this.cam = sceneMgr.cameraCtl;
    this.target = ecoProfile(initialEco);
    this.cur = ecoProfile(initialEco);
    this.polluters = [];
    this.scene.fog = new THREE.FogExp2(this.cur.bg, this.cur.fog);

    this.texture = puffTexture();
    this.group = new THREE.Group();
    this.group.name = 'eco-atmosphere';
    this.sprites = [];
    for (let i = 0; i < SMOG_POOL; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.texture, transparent: true, opacity: 0, depthWrite: false, fog: false, color: SMOG_TINT,
      });
      const s = new THREE.Sprite(mat);
      s.visible = false;
      s.renderOrder = 20;
      s.userData = { seed: (i * 0.6180339) % 1, seed2: (i * 0.3247) % 1 };
      this.group.add(s);
      this.sprites.push(s);
    }
    this.scene.add(this.group);
    if (USE_PUFF_FILE) this.loadPuffFile();

    bus.on('metrics:changed', (m) => this.setEco(m.environment));
    bus.on('world:changed', () => this.scanPolluters());
    bus.on('reset', () => this.scanPolluters());
    this.scanPolluters();
    this.apply(this.cur);
  }

  loadPuffFile() {
    new THREE.TextureLoader().load(PUFF_URL, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      for (const s of this.sprites) s.material.map = tex;
      this.texture = tex;
    });
  }

  setEco(eco) {
    this.target = ecoProfile(eco);
  }

  scanPolluters() {
    this.polluters = this.world.list().filter((b) => {
      const st = BUILDING_BY_ID[b.defId]?.stats ?? {};
      return b.active && ((st.pollution ?? 0) > 0 || (st.burnCap ?? 0) > 0);
    }).sort((a, b) => (BUILDING_BY_ID[b.defId].stats.pollution ?? 0) - (BUILDING_BY_ID[a.defId].stats.pollution ?? 0));
  }

  apply(p) {
    const { sun, hemi } = this.sceneMgr;
    sun.color.setHex(p.sun);
    sun.intensity = p.sunI;
    hemi.color.setHex(p.sky);
    hemi.groundColor.setHex(p.ground);
    hemi.intensity = p.hemiI;
    this.scene.background.setHex(p.bg);
    this.scene.fog.color.setHex(p.bg);
    this.scene.fog.density = p.fog;
    this.terrain.waterMat.color.setHex(p.water);
  }

  update(t, dt) {
    this.cur = stepProfile(this.cur, this.target, dt);
    this.apply(this.cur);

    const budget = spriteBudget(this.cur, this.polluters.length);
    const cam = this.cam.target;
    const span = Math.max(this.cam.viewHeight * this.cam.aspect, this.cam.viewHeight) * 0.95 + 20;
    const wrap = (v) => ((((v + span) % (2 * span)) + 2 * span) % (2 * span)) - span;

    this.sprites.forEach((s, i) => {
      const u = s.userData;
      if (i < budget.wisps) {
        // smoke wisp: rises from the roof of a polluter and fades
        const b = this.polluters[i];
        const phase = (t * 0.22 + u.seed) % 1;
        const size = 3 + phase * 5;
        s.visible = true;
        s.material.color.setHex(WISP_TINT);
        s.position.set(b.x0 + b.fw / 2 + Math.sin(t * 0.7 + u.seed * 9) * 0.8, 4.5 + phase * WISP_RISE, b.z0 + b.fd / 2);
        s.scale.set(size, size, 1);
        s.material.opacity = (1 - phase) * Math.min(1, phase * 5) * 0.55 * this.cur.wisp;
      } else if (i < budget.wisps + budget.clouds) {
        // smog cloud: world-anchored lattice that drifts, wrapped around the view so it is always populated
        const size = 26 + u.seed * 22;
        const wx = u.seed * 240 * 3.1 + t * (1.2 + u.seed2) ;
        const wz = u.seed2 * 240 * 2.7 + Math.sin(t * 0.05 + u.seed * 6) * 6;
        s.visible = true;
        s.material.color.setHex(SMOG_TINT);
        s.position.set(cam.x + wrap(wx - cam.x), CLOUD_Y + u.seed * 5, cam.z + wrap(wz - cam.z));
        s.scale.set(size, size * 0.62, 1);
        s.material.opacity = (0.22 + 0.2 * u.seed2) * Math.min(1, this.cur.smog * 1.4);
      } else {
        s.visible = false;
      }
    });
  }
}
