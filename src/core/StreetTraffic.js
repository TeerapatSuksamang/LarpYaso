import { ROAD_SIZE } from '../config/constants.js';

const GAP = 1.55;
const STOP = 0.95;
const centre = b => b * ROAD_SIZE + ROAD_SIZE / 2;

// Limit each movement along the current lane, without advancing a second clock.
export class StreetTraffic {
  constructor(world, agents) {
    this.world = world;
    this.agents = agents;
    const controls = world.roadControls;
    controls.vehicleAt = id => {
      const mark = controls.crossingGeom(id);
      return agents().some(a => a.riding && Math.abs(a.pos[mark.axis] - mark[mark.axis]) < STOP - 1e-5
        && Math.hypot(a.pos.x - mark.x, a.pos.z - mark.z) < 1.95);
    };
    controls.vehicleQueued = id => agents().some(a => a.riding && a.waitingAt === id);
    controls.junctionBusy = key => {
      const b = world.roads.blocks.get(key);
      return b && agents().some(a => a.riding &&
        Math.max(Math.abs(a.pos.x - centre(b.bx)), Math.abs(a.pos.z - centre(b.bz))) < 2.5 - 1e-5);
    };
  }

  canBoard(a, point) {
    const c = this.world.roadControls;
    const { bx, bz } = this.world.roadBlockAt(point.x, point.z);
    const id = 'm:' + this.world.roads.key(bx, bz);
    if (c.vehicleHold(id)) return false;
    return !this.agents().some(other => other !== a && other.riding &&
      Math.hypot(point.x - other.pos.x, point.z - other.pos.z) < GAP);
  }

  allowed(a, p, q, t, step) {
    const c = this.world.roadControls;
    const axis = Math.abs(q.x - p.x) > Math.abs(q.z - p.z) ? 'x' : 'z';
    const side = axis === 'x' ? 'z' : 'x';
    const sign = Math.sign(q[axis] - p[axis]);
    // Project diagonal curb merges and turn arcs onto their dominant axis.
    const projection = Math.abs(q[axis] - p[axis]) / Math.hypot(q.x - p.x, q.z - p.z);
    const here = p[axis] + sign * t * projection;
    const ahead = v => (v - here) * sign;
    let limit = Math.min(step * projection, Math.abs(q[axis] - here));
    a.waitingAt = null;
    for (const other of this.agents()) {
      if (other === a || !other.riding || Math.abs(other.pos[side] - p[side]) > 0.55) continue;
      const d = ahead(other.pos[axis]);
      if (d > 0 || (d === 0 && other.id < a.id)) limit = Math.min(limit, Math.max(0, d - GAP));
    }
    const b = this.world.roadBlockAt(q.x, q.z);
    const j = c.junctionAt(b.bx, b.bz);
    if (j) {
      const line = ahead(centre(axis === 'x' ? b.bx : b.bz)) - 2.5;
      if (line >= -1e-6 && line <= limit) {
        const light = c.signalAt(j.key);
        if ((light && light[axis === 'x' ? 'ew' : 'ns'] !== 'green') || c.junctionBusy(j.key)) {
          limit = Math.max(0, line);
        }
      }
    }
    // Only active requests can stop traffic. Keep a removed crossing protected until clear.
    for (const [id, ped] of c.ped) {
      if (ped.state === 'idle') continue;
      if (!c.crossingExists(id) && !ped.crossers.size) continue;
      const mark = ped.mark ?? c.crossingGeom(id);
      if (mark.axis !== axis || Math.abs(mark[side] - p[side]) > 1) continue;
      const line = ahead(mark[axis]) - STOP;
      if (line < -1e-6 || line > limit + 1e-6) continue;
      if (c.vehicleHold(id) || (ped.state === 'car' && ped.passed)) {
        limit = Math.max(0, line);
        a.waitingAt = id;
      } else if (limit > line) c.notePass(id);
    }
    return limit / projection;
  }
}
