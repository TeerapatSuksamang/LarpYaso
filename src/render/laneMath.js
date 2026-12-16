// Pure lane and curve math for traffic and sidewalk walkers (no Three.js, no DOM).
// World is x east, z south. Road blocks are 4x4 cells and all travel is block to block.
// Traffic keeps to the right-hand side of its heading, so opposing cars never share a lane.

export const BLOCK = 4;
export const LANE_OFFSET = 0.6; // car lane centre, from the street centre line (street half width is 1.2)
export const WALK_OFFSET = 1.6; // pedestrian line, centre of the 0.8 wide cream sidewalk
export const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Lateral vector for a heading, on its right-hand side.
export const latX = (dx, dz, offset) => -dz * offset;
export const latZ = (dx, dz, offset) => dx * offset;

// Dead end: only one connected neighbour, and it is the tile the car came from.
export const isDeadEnd = (neighborCount) => neighborCount === 1;

export const TURN = { STRAIGHT: 'straight', U: 'u', TURN: 'turn' };
export function turnKind(dinx, dinz, doutx, doutz) {
  if (dinx === doutx && dinz === doutz) return TURN.STRAIGHT;
  if (dinx === -doutx && dinz === -doutz) return TURN.U;
  return TURN.TURN;
}

// Fill `c` (8 numbers: cubic bezier x0,z0,x1,z1,x2,z2,x3,z3) with the path through the block centred at
// (cx,cz), entering heading din and leaving heading dout, travelling on the lane `offset` to the right.
//  - straight: along the lane
//  - turn: the quadratic corner (lane lines intersect at centre + latIn + latOut), raised to a cubic
//  - U-turn: out of the incoming lane, around the end of the road and back along the opposite lane
export function traversal(c, cx, cz, dinx, dinz, doutx, doutz, offset) {
  const inX = cx - dinx * (BLOCK / 2) + latX(dinx, dinz, offset);
  const inZ = cz - dinz * (BLOCK / 2) + latZ(dinx, dinz, offset);
  const outX = cx + doutx * (BLOCK / 2) + latX(doutx, doutz, offset);
  const outZ = cz + doutz * (BLOCK / 2) + latZ(doutx, doutz, offset);
  c[0] = inX; c[1] = inZ; c[6] = outX; c[7] = outZ;
  const kind = turnKind(dinx, dinz, doutx, doutz);
  if (kind === TURN.U) {
    const reach = BLOCK * 0.75; // how far the loop pushes into the block
    c[2] = inX + dinx * reach; c[3] = inZ + dinz * reach;
    c[4] = outX + dinx * reach; c[5] = outZ + dinz * reach;
  } else if (kind === TURN.TURN) {
    const qx = cx + latX(dinx, dinz, offset) + latX(doutx, doutz, offset);
    const qz = cz + latZ(dinx, dinz, offset) + latZ(doutx, doutz, offset);
    c[2] = inX + (2 / 3) * (qx - inX); c[3] = inZ + (2 / 3) * (qz - inZ);
    c[4] = outX + (2 / 3) * (qx - outX); c[5] = outZ + (2 / 3) * (qz - outZ);
  } else {
    c[2] = inX + (outX - inX) / 3; c[3] = inZ + (outZ - inZ) / 3;
    c[4] = inX + (2 * (outX - inX)) / 3; c[5] = inZ + (2 * (outZ - inZ)) / 3;
  }
  return kind;
}

// Position and unit tangent on a cubic at t. Writes into `out` (no allocation).
export function bezier(c, t, out) {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const d = 3 * u * t * t;
  const e = t * t * t;
  out.x = a * c[0] + b * c[2] + d * c[4] + e * c[6];
  out.z = a * c[1] + b * c[3] + d * c[5] + e * c[7];
  const ta = 3 * u * u;
  const tb = 6 * u * t;
  const tc = 3 * t * t;
  let tx = ta * (c[2] - c[0]) + tb * (c[4] - c[2]) + tc * (c[6] - c[4]);
  let tz = ta * (c[3] - c[1]) + tb * (c[5] - c[3]) + tc * (c[7] - c[5]);
  const len = Math.hypot(tx, tz);
  if (len < 1e-6) { tx = c[6] - c[0]; tz = c[7] - c[1]; }
  const n = Math.hypot(tx, tz) || 1;
  out.tx = tx / n;
  out.tz = tz / n;
  return out;
}

// Arc length by 10-step polyline, enough to keep speed steady along curves.
const P = { x: 0, z: 0, tx: 0, tz: 0 };
export function curveLength(c) {
  let len = 0;
  let px = c[0];
  let pz = c[1];
  for (let i = 1; i <= 10; i++) {
    bezier(c, i / 10, P);
    len += Math.hypot(P.x - px, P.z - pz);
    px = P.x;
    pz = P.z;
  }
  return len;
}

// Target speed behind a leader: stop inside stopGap, free-flow beyond slowGap, linear between.
export function followSpeed(gap, desired, stopGap, slowGap) {
  if (gap <= stopGap) return 0;
  if (gap >= slowGap) return desired;
  return desired * ((gap - stopGap) / (slowGap - stopGap));
}

// Is (px,pz) in front of a car at (x,z) heading (hx,hz) within the same lane? Returns the gap or Infinity.
export function leadGap(x, z, hx, hz, px, pz, phx, phz, reach = 3.2, lane = 0.45) {
  if (hx * phx + hz * phz < 0.3) return Infinity; // opposing or crossing traffic is another lane
  const rx = px - x;
  const rz = pz - z;
  const ahead = rx * hx + rz * hz;
  if (ahead <= 0 || ahead > reach) return Infinity;
  const side = Math.abs(rx * -hz + rz * hx);
  return side <= lane ? ahead : Infinity;
}

export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const lerpAngle = (a, b, t) => a + wrapAngle(b - a) * t;
export const headingYaw = (tx, tz) => Math.atan2(tx, tz); // model faces +Z
