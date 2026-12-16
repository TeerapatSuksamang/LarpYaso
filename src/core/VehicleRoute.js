import { ROAD_SIZE } from '../config/constants.js';
import { DIRS } from './RoadControls.js';
import { doorLinks } from './Sidewalks.js';

const lane = 0.6;
const center = b => ({ x: (b.bx + .5) * ROAD_SIZE, z: (b.bz + .5) * ROAD_SIZE });
const offset = (p, dir, along, left) => {
  const [dx, dz] = DIRS[dir];
  return { x: p.x + dx * along + dz * left, z: p.z + dz * along - dx * left };
};

// A north-side curb serves eastbound traffic in a left-driving city.
function curbDirection(door) {
  const c = center(door);
  const x = door.x - c.x, z = door.z - c.z;
  if (door.arch || (!x && !z)) return null;
  return Math.abs(x) > Math.abs(z) ? (x > 0 ? 2 : 3) : (z < 0 ? 0 : 1);
}

// Each approach to a block is a distinct state. Passing an address on the
// opposite side is not arrival. Turn around only at a dead end or junction.
function lanePath(roads, from, to, allowJunctionTurn = false) {
  const options = b => [0, 1, 2, 3].filter(i =>
    roads.has(b.bx + DIRS[i][0], b.bz + DIRS[i][1]));
  const start = curbDirection(from), end = curbDirection(to);
  const first = options(from), last = options(to);
  const arrival = end !== null && last.includes(end ^ 1) ? end : null;
  const queue = [{ bx: from.bx, bz: from.bz, dir: null, prev: null }];
  const seen = new Set();
  for (let i = 0; i < queue.length; i++) {
    const b = queue[i];
    if (b.prev && b.bx === to.bx && b.bz === to.bz && (arrival === null || b.dir === arrival)) {
      const path = [];
      for (let p = b; p; p = p.prev) path.push({ bx: p.bx, bz: p.bz, dir: p.dir });
      return path.reverse();
    }
    const dirs = b.prev ? options(b) : first.includes(start) ? [start] : first;
    for (const d of dirs) {
      if (b.prev && d === (b.dir ^ 1) && dirs.length !== 1 &&
          !(allowJunctionTurn && dirs.length >= 3)) continue;
      const bx = b.bx + DIRS[d][0], bz = b.bz + DIRS[d][1];
      const key = roads.key(bx, bz) * 4 + d;
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ bx, bz, dir: d, prev: b });
    }
  }
  return null;
}

export function vehicleRoute(roads, from, to) {
  const blocks = lanePath(roads, from, to) ?? lanePath(roads, from, to, true);
  if (!blocks) return null;
  const points = [];
  const add = p => points.push({ ...p, ride: true });
  const first = blocks[1].dir, last = blocks.at(-1).dir;
  const curb = d => doorLinks(roads, d).curb;
  // Merge forward from the exact door and pull in before passing the address.
  function mergePoint(d, dir, sign) {
    const c = center(d);
    if (d.arch) return offset(c, dir, 0, lane);
    const edge = curb(d);
    const [dx, dz] = DIRS[dir];
    const along = (edge.x - c.x) * dx + (edge.z - c.z) * dz;
    const distance = Math.max(-1.95, Math.min(1.95, along + sign * 1.2));
    return offset(c, dir, distance, lane);
  }
  if (!from.arch) add(curb(from));
  add(mergePoint(from, first, 1));
  for (let i = 1; i < blocks.length - 1; i++) {
    const c = center(blocks[i]);
    const incoming = blocks[i].dir, outgoing = blocks[i + 1].dir;
    const p = offset(c, incoming, 0, lane);
    if (incoming === outgoing) add(p);
    else if ((incoming ^ 1) === outgoing) {
      for (let j = 0; j <= 8; j++) {
        const angle = Math.PI * j / 8;
        add(offset(c, incoming, lane * Math.sin(angle), lane * Math.cos(angle)));
      }
    } else {
      add(offset(p, outgoing, 0, lane));
    }
  }
  add(mergePoint(to, last, -1));
  if (!to.arch) add(curb(to));
  return { blocks, points };
}
