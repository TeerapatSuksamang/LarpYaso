import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Y } from './Surfaces.js';

const colors = {
  police: 0x274593, ambulance: 0xfffaf1, fire: 0xe83b29, delivery: 0xffae31,
  recycling: 0x23ab70, refuse: 0xce3935, visitor: 0x9771cd,
};

// One vertex-colored mesh per vehicle, facing +Z. Reuse it for every round.
export function makeFleetBody(kind) {
  const parts = [];
  const paint = colors[kind];
  const white = 0xfffcdf, dark = 0x243347, window = 0x74c7de;
  const compact = kind === 'police' || kind === 'visitor';
  const garbage = kind === 'refuse' || kind === 'recycling';
  function part(g, color, x, y, z) {
    g.translate(x, y, z);
    const rgb = new THREE.Color(color);
    const count = g.attributes.position.count;
    const a = new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3);
    for (let i = 0; i < count; i++) a.setXYZ(i, rgb.r, rgb.g, rgb.b);
    g.setAttribute('color', a);
    parts.push(g);
  }
  const box = (color, x, y, z, w, h, d) => part(new THREE.BoxGeometry(w, h, d), color, x, y, z);
  box(dark, 0, .22, 0, .69, .13, 1.39);
  box(paint, 0, .36, 0, .78, .26, 1.46);
  box(white, 0, .26, .74, .73, .08, .04);
  const z = compact ? -.05 : .43;
  box(window, 0, .59, z, .68, .26, compact ? .84 : .48);
  box(compact ? white : paint, 0, .74, z, .73, .07, compact ? .9 : .54);
  for (const side of [-1, 1]) {
    box(white, side * .26, .4, .74, .17, .1, .035);
    box(0xff6651, side * .25, .37, -.74, .15, .1, .035);
    box(dark, side * .34, .59, z, .025, .26, .055);
    for (const axle of [-.47, .47]) {
      const wheel = (r, width) => new THREE.CylinderGeometry(r, r, width, 12).rotateZ(Math.PI / 2);
      part(wheel(.16, .1), dark, side * .38, .16, axle);
      part(wheel(.078, .012), white, side * .435, .16, axle);
    }
  }
  if (!compact) box(paint, 0, .665, -.29, .78, .51, .86);
  if (garbage) {
    box(dark, 0, .57, -.735, .68, .22, .09);
    box(white, 0, .75, -.735, .74, .06, .08);
    for (const offset of [-.59, -.32, -.05]) box(white, 0, .69, offset, .806, .43, .046);
    box(0xffc640, 0, .83, .43, .18, .11, .12);
  } else if (kind === 'fire') {
    for (const x of [-.16, .16]) box(white, x, .98, -.08, .05, .07, 1.23);
    for (let i = 0; i < 7; i++) box(white, 0, .98, -.6 + .17 * i, .32, .045, .04);
    box(0xb3c0c9, 0, .62, -.29, .8, .36, .66);
  } else if (kind === 'ambulance') {
    box(0xe03836, 0, .69, -.29, .8, .09, .34);
    box(0xe03836, 0, .69, -.29, .8, .34, .09);
    box(0xe03836, 0, .93, -.29, .45, .025, .13);
    box(0xe03836, 0, .93, -.29, .13, .025, .45);
  } else if (kind === 'delivery') {
    box(white, 0, .67, -.29, .81, .12, .86);
    box(0xb46a38, 0, .93, -.29, .12, .02, .86);
  } else if (kind === 'police') box(white, 0, .42, 0, .8, .09, 1.34);
  else {
    box(0x57386c, 0, .8, 0, .56, .07, .66);
    box(0xef995a, 0, .91, 0, .46, .17, .53);
    box(white, 0, .91, 0, .065, .19, .54);
  }
  if (['police', 'ambulance', 'fire'].includes(kind)) {
    box(0x337aff, -.15, .84, z, .28, .11, .13);
    box(0xff483c, .15, .84, z, .28, .11, .13);
  }
  const geometry = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return geometry;
}

export class FleetRenderer {
  constructor(group, makeVisitor = () => null) {
    this.group = group;
    this.makeVisitor = makeVisitor;
    this.bodies = new Map(); // One reusable body per service kind or visitor model.
    this.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 });
    this.items = new Map();
  }

  body(a) {
    if (a.kind === 'visitor' && a.vehicle) {
      if (this.bodies.has(a.vehicle)) return this.bodies.get(a.vehicle);
      const car = this.makeVisitor(a.vehicle);
      if (car) {
        this.bodies.set(a.vehicle, car);
        return car;
      }
    }
    if (this.bodies.has(a.kind)) return this.bodies.get(a.kind);
    const mesh = new THREE.Mesh(makeFleetBody(a.kind), this.material);
    mesh.castShadow = true;
    this.bodies.set(a.kind, mesh);
    return mesh;
  }

  update(active) {
    for (const mesh of this.items.values()) mesh.visible = false;
    for (const a of active) {
      if (!a.riding && !a.index) continue;
      // The visitor keeps one id across trips. Swap the body when a new car
      // arrives or its GLB finishes loading, including during a stop.
      const previous = this.items.get(a.id);
      const mesh = this.body(a);
      if (mesh !== previous) {
        if (previous) this.group.remove(previous);
        this.items.set(a.id, mesh);
        this.group.add(mesh);
      }
      mesh.visible = true;
      mesh.position.set(a.pos.x, a.riding ? Y.street : Y.walk, a.pos.z);
      mesh.rotation.y = a.heading;
    }
  }

  pick(ray, distance) {
    let best = null;
    for (const [id, mesh] of this.items) {
      if (!mesh.visible) continue;
      const center = mesh.position.clone();
      center.y += .45;
      const d = ray.ray.origin.distanceTo(center);
      if (d >= distance || ray.ray.distanceToPoint(center) > .86) continue;
      best = { kind: 'npc', id };
      distance = d;
    }
    return best;
  }
}
