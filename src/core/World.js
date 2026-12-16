import { REFUND_RATE, ROAD_SIZE, plantLabel } from '../config/constants.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { GridManager } from './GridManager.js';
import { PlantManager } from './PlantManager.js';
import { RoadNetwork } from './RoadNetwork.js';

const fail = (reason) => ({ ok: false, reason });

// Authoritative city layout: grid + plants + roads + buildings. No rendering, no DOM.
export class World {
  constructor(state, bus) {
    this.state = state;
    this.bus = bus;
    this.grid = new GridManager();
    this.plants = new PlantManager(state);
    this.roads = new RoadNetwork(this.grid, this.plants);
    this.buildings = new Map(); // id -> {id, defId, x0, z0, rot, fw, fd, connected, active}
    this.nextId = 1;
    this.version = 0;
    this.refreshStatus();
  }

  reset() {
    this.buildings.clear();
    this.nextId = 1;
    this.grid.clearOccupancy();
    this.plants.reset();
    this.roads.reset();
    this.afterChange();
  }

  footprint(def, rot) {
    const odd = rot % 2 === 1;
    return { fw: odd ? def.d : def.w, fd: odd ? def.w : def.d };
  }

  list() {
    return [...this.buildings.values()];
  }

  afterChange() {
    this.roads.recomputeMouths();
    this.refreshStatus();
    this.version++;
    this.bus.emit('world:changed');
  }

  // connected = touches a road; active = connected (+ river for the dam)
  refreshStatus() {
    const g = this.grid;
    for (const b of this.buildings.values()) {
      const def = BUILDING_BY_ID[b.defId];
      b.connected = g.touches(b.x0, b.z0, b.fw, b.fd, (x, z) => g.occ[g.idx(x, z)] === -1);
      const riverOk = def.needsRiver ? g.touches(b.x0, b.z0, b.fw, b.fd, (x, z) => g.river[g.idx(x, z)] === 1) : true;
      b.riverOk = riverOk;
      b.active = b.connected && riverOk;
    }
  }

  // ---------- roads ----------
  roadBlockAt(x, z) {
    const bx = Math.floor(x / ROAD_SIZE);
    const bz = Math.floor(z / ROAD_SIZE);
    return { bx, bz };
  }

  validateRoad(bx, bz) {
    const def = BUILDING_BY_ID.road;
    const v = this.roads.canPlace(bx, bz);
    if (!v.ok) return v;
    if (this.state.money < def.cost) return fail(`เงินไม่พอ (ต้องใช้ $${def.cost})`);
    return { ok: true };
  }

  placeRoad(bx, bz) {
    const v = this.validateRoad(bx, bz);
    if (!v.ok) return v;
    this.state.money -= BUILDING_BY_ID.road.cost;
    this.roads.place(bx, bz);
    this.afterChange();
    return { ok: true };
  }

  canDemolishRoad(bx, bz) {
    const block = this.roads.get(bx, bz);
    if (!block) return fail('ไม่มีถนนตรงนี้');
    if (block.arch) return fail('ซุ้มประตูเมืองรื้อถอนไม่ได้');
    const wasConnected = this.list().filter((b) => b.connected);
    this.roads.detach(bx, bz);
    let result = { ok: true };
    if (!this.roads.isConnected()) {
      result = fail('รื้อไม่ได้: จะทำให้เครือข่ายถนนขาดจากกัน');
    } else {
      const g = this.grid;
      for (const b of wasConnected) {
        const still = g.touches(b.x0, b.z0, b.fw, b.fd, (x, z) => g.occ[g.idx(x, z)] === -1);
        if (!still) {
          const def = BUILDING_BY_ID[b.defId];
          result = fail(`รื้อไม่ได้: ${def.th} จะไม่มีถนนเชื่อม`);
          break;
        }
      }
    }
    this.roads.attach(bx, bz, block.arch);
    return result;
  }

  // ---------- buildings ----------
  validate(def, x0, z0, rot, ignoreId = 0) {
    const g = this.grid;
    const { fw, fd } = this.footprint(def, rot);
    if (x0 < 0 || z0 < 0 || x0 + fw > g.w || z0 + fd > g.h) return fail('อยู่นอกแผนที่');
    const corners = [
      [x0, z0],
      [x0 + fw - 1, z0],
      [x0, z0 + fd - 1],
      [x0 + fw - 1, z0 + fd - 1],
    ];
    if (corners.some(([x, z]) => !this.plants.isCellUnlocked(x, z))) return fail('Plant นี้ยังล็อกอยู่ — ซื้อปลดล็อกก่อน');
    let overlapRoad = false;
    let overlapBuilding = false;
    let onRiver = false;
    let onMouth = false;
    for (let z = z0; z < z0 + fd; z++) {
      for (let x = x0; x < x0 + fw; x++) {
        const i = g.idx(x, z);
        const v = g.occ[i];
        if (v !== 0 && v !== ignoreId) {
          if (v === -1) overlapRoad = true;
          else overlapBuilding = true;
        }
        if (g.river[i]) onRiver = true;
        if (g.mouth[i]) onMouth = true;
      }
    }
    if (overlapBuilding) return fail('ทับอาคารอื่น');
    if (overlapRoad) return fail('ทับถนน');
    if (onRiver) return fail('สร้างบนแม่น้ำไม่ได้');
    if (onMouth) return fail('ห้ามปิดปลายถนน — ต้องเว้นทางเข้า-ออกไว้ (ช่องสีเหลือง)');
    if (!ignoreId && this.state.money < def.cost) return fail(`เงินไม่พอ (ต้องใช้ $${def.cost})`);

    const roadTouch = g.touches(x0, z0, fw, fd, (x, z) => g.occ[g.idx(x, z)] === -1);
    if (def.needsRiver) {
      const riverTouch = g.touches(x0, z0, fw, fd, (x, z) => g.river[g.idx(x, z)] === 1);
      if (!riverTouch) return fail('เขื่อนต้องติดริมแม่น้ำ');
      if (!roadTouch) return fail('เขื่อนต้องติดถนนด้วย');
    }
    return {
      ok: true,
      fw,
      fd,
      roadTouch,
      warn: roadTouch ? null : 'ยังไม่ติดถนน — อาคารจะไม่ทำงานจนกว่าจะเชื่อมถนน',
    };
  }

  place(def, x0, z0, rot) {
    const v = this.validate(def, x0, z0, rot);
    if (!v.ok) return v;
    this.state.money -= def.cost;
    const id = this.nextId++;
    const b = { id, defId: def.id, x0, z0, rot, fw: v.fw, fd: v.fd, connected: false, active: false, riverOk: true };
    this.buildings.set(id, b);
    this.grid.fillRect(x0, z0, v.fw, v.fd, id);
    this.afterChange();
    return { ok: true, building: b, warn: v.warn };
  }

  rotate(id) {
    const b = this.buildings.get(id);
    if (!b) return fail('ไม่พบอาคาร');
    const def = BUILDING_BY_ID[b.defId];
    const rot = (b.rot + 1) % 4;
    const { fw, fd } = this.footprint(def, rot);
    const nx = b.x0 + b.fw / 2 - fw / 2;
    const nz = b.z0 + b.fd / 2 - fd / 2;
    const xs = [...new Set([Math.floor(nx), Math.ceil(nx)])];
    const zs = [...new Set([Math.floor(nz), Math.ceil(nz)])];
    let firstFail = null;
    for (const x of xs) {
      for (const z of zs) {
        const v = this.validate(def, x, z, rot, id);
        if (v.ok) {
          this.grid.fillRect(b.x0, b.z0, b.fw, b.fd, 0);
          b.x0 = x;
          b.z0 = z;
          b.rot = rot;
          b.fw = fw;
          b.fd = fd;
          this.grid.fillRect(x, z, fw, fd, id);
          this.afterChange();
          return { ok: true, building: b };
        }
        firstFail = firstFail || v;
      }
    }
    return fail(`หมุนไม่ได้: ${firstFail.reason}`);
  }

  canDemolish(entity) {
    if (!entity) return fail('ไม่ได้เลือกอะไร');
    if (entity.kind === 'road') return this.canDemolishRoad(entity.bx, entity.bz);
    return this.buildings.has(entity.id) ? { ok: true } : fail('ไม่พบอาคาร');
  }

  refundOf(entity) {
    if (entity.kind === 'road') return Math.floor(BUILDING_BY_ID.road.cost * REFUND_RATE);
    const b = this.buildings.get(entity.id);
    return b ? Math.floor(BUILDING_BY_ID[b.defId].cost * REFUND_RATE) : 0;
  }

  demolish(entity) {
    const check = this.canDemolish(entity);
    if (!check.ok) return check;
    const refund = this.refundOf(entity);
    if (entity.kind === 'road') {
      this.roads.detach(entity.bx, entity.bz);
      this.roads.version++;
    } else {
      const b = this.buildings.get(entity.id);
      this.grid.fillRect(b.x0, b.z0, b.fw, b.fd, 0);
      this.buildings.delete(entity.id);
    }
    this.state.money += refund;
    this.afterChange();
    return { ok: true, refund };
  }

  // ---------- queries ----------
  entityAt(x, z) {
    const g = this.grid;
    if (!g.inBounds(x, z)) return null;
    const v = g.occ[g.idx(x, z)];
    if (v > 0) return { kind: 'building', id: v };
    if (v === -1) {
      const { bx, bz } = this.roadBlockAt(x, z);
      return { kind: 'road', bx, bz };
    }
    return null;
  }

  entityExists(entity) {
    if (!entity) return false;
    return entity.kind === 'road' ? this.roads.has(entity.bx, entity.bz) : this.buildings.has(entity.id);
  }

  // Plain-data description for the UI inspector (no Three.js objects)
  describe(entity) {
    if (!this.entityExists(entity)) return null;
    if (entity.kind === 'road') {
      const def = BUILDING_BY_ID.road;
      const block = this.roads.get(entity.bx, entity.bz);
      const x0 = entity.bx * ROAD_SIZE;
      const z0 = entity.bz * ROAD_SIZE;
      const arch = block.arch;
      return {
        kind: 'road',
        th: arch === 'entrance' ? 'ซุ้มทางเข้าเมือง' : arch === 'exit' ? 'ซุ้มทางออกเมือง' : def.th,
        en: arch === 'entrance' ? 'City Entrance Arch' : arch === 'exit' ? 'City Exit Arch' : def.en,
        icon: def.icon,
        plant: plantLabel(this.plants.plantOfCell(x0, z0)),
        size: '4×4',
        connected: true,
        statusText: arch ? 'ถาวร — รื้อไม่ได้' : 'เชื่อมต่อเครือข่ายถนน',
        status: 'ok',
        canRotate: false,
        canDemolish: this.canDemolishRoad(entity.bx, entity.bz),
        refund: this.refundOf(entity),
        anchor: { x: x0 + 2, z: z0 + 2, h: 1 },
      };
    }
    const b = this.buildings.get(entity.id);
    const def = BUILDING_BY_ID[b.defId];
    let status = 'ok';
    let statusText = 'เชื่อมต่อถนนแล้ว — ทำงานปกติ';
    if (!b.connected) {
      status = 'bad';
      statusText = 'ไม่ติดถนน — ไม่ทำงาน';
    } else if (!b.riverOk) {
      status = 'bad';
      statusText = 'ไม่ติดแม่น้ำ — ไม่ทำงาน';
    } else if (this.state.metrics.powerRatio < 1 && def.stats.demand) {
      status = 'warn';
      statusText = 'ไฟไม่พอ — ทำงานไม่เต็มที่';
    }
    return {
      kind: 'building',
      id: b.id,
      th: def.th,
      en: def.en,
      icon: def.icon,
      plant: plantLabel(this.plants.plantOfCell(b.x0, b.z0)),
      size: `${b.fw}×${b.fd}`,
      rotation: b.rot * 90,
      connected: b.connected,
      status,
      statusText,
      canRotate: true,
      canDemolish: { ok: true },
      refund: this.refundOf(entity),
      anchor: { x: b.x0 + b.fw / 2, z: b.z0 + b.fd / 2, h: 4 },
    };
  }
}
