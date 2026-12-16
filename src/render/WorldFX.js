import * as THREE from 'three';
import { BUILDING_BY_ID } from '../data/buildings.js';

// Juicy world details: bobbing glossy bubble badges above buildings and
// snappy squash-and-stretch bounces when a building is placed or rotated.

function bubbleTexture(kind) {
  const S = 160;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S + 24;
  const x = c.getContext('2d');
  const cx = S / 2;
  const cy = S / 2 - 4;
  const R = 62;
  // soft drop shadow
  x.fillStyle = 'rgba(40,70,90,0.22)';
  x.beginPath();
  x.ellipse(cx, cy + R + 14, 26, 7, 0, 0, Math.PI * 2);
  x.fill();
  // pin tail
  x.fillStyle = '#ffffff';
  x.beginPath();
  x.moveTo(cx - 16, cy + R - 10);
  x.lineTo(cx + 16, cy + R - 10);
  x.lineTo(cx, cy + R + 16);
  x.closePath();
  x.fill();
  // glossy white disc
  const g = x.createRadialGradient(cx - 18, cy - 22, 6, cx, cy, R);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.75, '#fdfdfb');
  g.addColorStop(1, '#d9ecf4');
  x.fillStyle = g;
  x.beginPath();
  x.arc(cx, cy, R, 0, Math.PI * 2);
  x.fill();
  x.lineWidth = 5;
  x.strokeStyle = 'rgba(120,170,190,0.55)';
  x.stroke();
  // icon
  const icon = {
    coin: { fill: ['#ffe27a', '#f5b81c'], text: '$', color: '#a8650a' },
    road: { fill: ['#ff9a8a', '#e5493b'], text: '!', color: '#ffffff' },
    power: { fill: ['#fff0a0', '#f7c62b'], text: '⚡', color: '#b87400' },
  }[kind];
  const ig = x.createLinearGradient(cx, cy - 40, cx, cy + 40);
  ig.addColorStop(0, icon.fill[0]);
  ig.addColorStop(1, icon.fill[1]);
  x.fillStyle = ig;
  x.beginPath();
  x.arc(cx, cy, 40, 0, Math.PI * 2);
  x.fill();
  x.lineWidth = 4;
  x.strokeStyle = 'rgba(160,100,10,0.55)';
  x.stroke();
  x.fillStyle = icon.color;
  x.font = `700 ${kind === 'power' ? 46 : 56}px "Fredoka", sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(icon.text, cx, cy + 3);
  // gloss highlight
  x.fillStyle = 'rgba(255,255,255,0.75)';
  x.beginPath();
  x.ellipse(cx - 24, cy - 40, 20, 9, -0.6, 0, Math.PI * 2);
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class WorldFX {
  constructor(world) {
    this.world = world;
    this.mats = {};
    for (const k of ['coin', 'road', 'power']) {
      this.mats[k] = new THREE.SpriteMaterial({ map: bubbleTexture(k), transparent: true, depthTest: false, toneMapped: false });
    }
    this.accum = 1;
  }

  attach(item) {
    const sprite = new THREE.Sprite(this.mats.coin);
    sprite.scale.set(1.9, 2.1, 1);
    sprite.renderOrder = 998;
    sprite.visible = false;
    sprite.center.set(0.5, 0.12);
    item.root.add(sprite);
    item.fx = { sprite, kind: null, bounceT: -1, phase: Math.random() * 6 };
  }

  bounce(item) {
    item.fx.bounceT = 0;
  }

  badgeFor(b) {
    const def = BUILDING_BY_ID[b.defId];
    if (!b.active) return 'road';
    const m = this.world.state.metrics;
    if (m.powerRatio < 1 && def.stats.income) return 'power';
    if (def.stats.pop || (def.stats.income && m.population > 0)) return 'coin';
    return null;
  }

  update(t, dt, items) {
    this.accum += dt;
    const reeval = this.accum > 0.4;
    if (reeval) this.accum = 0;
    for (const [id, item] of items) {
      const fx = item.fx;
      if (!fx) continue;
      if (reeval) {
        const b = this.world.buildings.get(id);
        const kind = b ? this.badgeFor(b) : null;
        if (kind !== fx.kind) {
          fx.kind = kind;
          fx.sprite.visible = !!kind;
          if (kind) fx.sprite.material = this.mats[kind];
        }
      }
      if (fx.sprite.visible) {
        fx.sprite.position.y = (item.top || 3) + 0.9 + Math.sin(t * 2.4 + fx.phase) * 0.22;
        const s = 1 + Math.sin(t * 2.4 + fx.phase) * 0.03;
        fx.sprite.scale.set(1.9 * s, 2.1 * s, 1);
      }
      // squash-and-stretch: squash first, then overshoot tall, then settle
      if (fx.bounceT >= 0) {
        fx.bounceT += dt;
        const k = fx.bounceT;
        if (k > 0.65) {
          fx.bounceT = -1;
          item.root.scale.set(1, 1, 1);
        } else {
          const a = -0.34 * Math.exp(-6.5 * k) * Math.cos(17 * k);
          item.root.scale.set(1 - a * 0.55, 1 + a, 1 - a * 0.55);
        }
      }
    }
  }
}
