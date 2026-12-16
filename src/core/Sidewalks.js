import { ROAD_SIZE } from '../config/constants.js';
import { DIRS, edgeId } from './RoadControls.js';

// Sidewalk routing for pedestrians (GDD p.11 "Pedestrian crossings and signal timing").
// Plain data, no Three.js. Nodes are the four sidewalk corners of every road block (1.6 from the
// centre) plus the two curbs of a mid-block crossing. Walkers only leave the sidewalk on marked
// stripes, so they never cross mid-block or walk across a side-street mouth without a crossing.

export const WALK_LINE = 1.6; // sidewalk centre from the road centre line
const CROSS_PENALTY = 1.5; // prefer staying on the sidewalk when the distance is similar
const MAX_COST = 600; // give up: the destination is effectively unreachable on foot

const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
const cornerIndex = (qx, qz) => (qz > 0 ? 2 : 0) + (qx > 0 ? 1 : 0);
const centre = (bx, bz) => ({ x: bx * ROAD_SIZE + ROAD_SIZE / 2, z: bz * ROAD_SIZE + ROAD_SIZE / 2 });

export function nodePos(roads, node) {
  const [k, c] = node.split(':');
  const b = roads.blocks.get(Number(k));
  const o = centre(b.bx, b.bz);
  if (c[0] === 'm') {
    const side = Number(c[1]) ? 1 : -1; // m0 on the negative sidewalk, m1 on the positive one
    const alongX = roads.has(b.bx + 1, b.bz) && roads.has(b.bx - 1, b.bz);
    return alongX ? { x: o.x, z: o.z + side * WALK_LINE } : { x: o.x + side * WALK_LINE, z: o.z };
  }
  const [qx, qz] = CORNERS[Number(c)];
  return { x: o.x + qx * WALK_LINE, z: o.z + qz * WALK_LINE };
}

// Neighbours of a node: [{node, cost, cross?}]
function neighbours(roads, controls, node) {
  const [ks, c] = node.split(':');
  const key = Number(ks);
  const b = roads.blocks.get(key);
  if (!b) return [];
  const has = (d) => roads.has(b.bx + DIRS[d][0], b.bz + DIRS[d][1]);
  const out = [];
  const L = 2 * WALK_LINE;
  if (c[0] === 'm') {
    const side = Number(c[1]);
    const alongX = has(0) && has(1);
    const q = side ? 1 : -1;
    // to the two corners on this sidewalk
    for (const s of [-1, 1]) {
      const corner = alongX ? cornerIndex(s, q) : cornerIndex(q, s);
      out.push({ node: `${key}:${corner}`, cost: WALK_LINE });
    }
    if (controls.mid.has(key)) out.push({ node: `${key}:m${1 - side}`, cost: L + CROSS_PENALTY, cross: `m:${key}` });
    return out;
  }
  const ci = Number(c);
  const [qx, qz] = CORNERS[ci];
  const dx = qx > 0 ? 0 : 1; // arm index towards qx
  const dz = qz > 0 ? 2 : 3; // arm index towards qz
  // Within the block: along the side facing qz (to the corner at -qx) and the side facing qx.
  for (const [d, other] of [[dz, cornerIndex(-qx, qz)], [dx, cornerIndex(qx, -qz)]]) {
    if (!has(d)) out.push({ node: `${key}:${other}`, cost: L });
    else {
      const e = edgeId(b.bx, b.bz, d);
      // Only the junction that draws the stripes offers this crossing (shared edges: one marking).
      if (controls.crossings.has(e) && controls.edgeOwner(e).key === key) {
        out.push({ node: `${key}:${other}`, cost: L + CROSS_PENALTY, cross: e });
      }
    }
  }
  // Along an arm to the neighbouring block's corner on the same sidewalk.
  if (has(dx)) out.push({ node: `${roads.key(b.bx + qx, b.bz)}:${cornerIndex(-qx, qz)}`, cost: ROAD_SIZE - L });
  if (has(dz)) out.push({ node: `${roads.key(b.bx, b.bz + qz)}:${cornerIndex(qx, -qz)}`, cost: ROAD_SIZE - L });
  // Mid-block crossing curbs on this block's long sides.
  if (controls.mid.has(key)) {
    const alongX = has(0) && has(1);
    if (alongX) out.push({ node: `${key}:m${qz > 0 ? 1 : 0}`, cost: WALK_LINE });
    else out.push({ node: `${key}:m${qx > 0 ? 1 : 0}`, cost: WALK_LINE });
  }
  return out;
}

// Curb point in front of a door, and the two corners it connects to.
export function doorLinks(roads, door, controls) {
  const o = centre(door.bx, door.bz);
  const rx = door.x - o.x;
  const rz = door.z - o.z;
  const key = roads.key(door.bx, door.bz);
  // A door can reach the middle of its own sidewalk without a detour via a corner.
  const mid = (side, distance) => controls?.mid.has(key)
    ? [{ node: key + ':m' + (side > 0 ? 1 : 0), cost: Math.abs(distance) }] : [];
  const clamp = (v) => Math.max(-WALK_LINE, Math.min(WALK_LINE, v));
  if (Math.abs(rx) > Math.abs(rz)) {
    const qx = Math.sign(rx);
    const curb = { x: o.x + qx * WALK_LINE, z: o.z + clamp(rz) };
    return { curb, links: [...mid(qx, rz), ...[-1, 1].map((qz) => ({ node: `${key}:${cornerIndex(qx, qz)}`, cost: Math.abs(curb.z - (o.z + qz * WALK_LINE)) }))] };
  }
  const qz = Math.sign(rz);
  const curb = { x: o.x + clamp(rx), z: o.z + qz * WALK_LINE };
  return { curb, links: [...mid(qz, rx), ...[-1, 1].map((qx) => ({ node: `${key}:${cornerIndex(qx, qz)}`, cost: Math.abs(curb.x - (o.x + qx * WALK_LINE)) }))] };
}

// Small binary heap on cost.
class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(v) {
    const a = this.a;
    a.push(v);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].cost <= a[i].cost) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l].cost < a[m].cost) m = l;
        if (r < a.length && a[r].cost < a[m].cost) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

// Shortest sidewalk path. start: {pos, links:[{node, cost}], prefix?:[points]}; goal: {links, suffix:[points]}.
// Returns route points [{x, z, ride:false, node?, cross?}] or null when unreachable.
export function sidewalkPath(roads, controls, start, goal, direct = null) {
  const goalCost = new Map(goal.links.map((l) => [l.node, l.cost]));
  const dist = new Map();
  const prev = new Map();
  const heap = new Heap();
  for (const l of start.links) {
    if (!roads.blocks.has(Number(l.node.split(':')[0]))) continue;
    if (!dist.has(l.node) || l.cost < dist.get(l.node)) {
      dist.set(l.node, l.cost);
      prev.set(l.node, null);
      heap.push({ node: l.node, cost: l.cost });
    }
  }
  let best = direct ? { cost: direct, node: null } : null;
  while (heap.size) {
    const { node, cost } = heap.pop();
    if (cost > dist.get(node) || cost > MAX_COST) continue;
    if (best && cost >= best.cost) break;
    if (goalCost.has(node) && (!best || cost + goalCost.get(node) < best.cost)) best = { cost: cost + goalCost.get(node), node };
    for (const n of neighbours(roads, controls, node)) {
      const nc = cost + n.cost;
      if (dist.has(n.node) && dist.get(n.node) <= nc) continue;
      dist.set(n.node, nc);
      prev.set(n.node, { node, cross: n.cross });
      heap.push({ node: n.node, cost: nc });
    }
  }
  if (!best) return null;
  const chain = [];
  for (let n = best.node; n; n = prev.get(n)?.node ?? null) chain.unshift({ node: n, cross: prev.get(n)?.cross });
  const pts = [...(start.prefix ?? [])];
  chain.forEach(({ node, cross }) => {
    const p = { ...nodePos(roads, node), ride: false, node };
    // A crossing edge is tagged on the curb where the walker waits.
    if (cross && pts.length) pts[pts.length - 1].cross = cross;
    pts.push(p);
  });
  pts.push(...goal.suffix);
  return pts;
}
