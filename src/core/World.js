import { REFUND_RATE, ROAD_SIZE, plantLabel } from '../config/constants.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { addCash } from './Accounts.js';
import { GridManager } from './GridManager.js';
import { PlantManager } from './PlantManager.js';
import { RoadControls } from './RoadControls.js';
import { RoadNetwork } from './RoadNetwork.js';
import { TreeManager } from './TreeManager.js';

const nudges = [];
for (let x = -2; x <= 2; x++) {
  for (let z = -2; z <= 2; z++) nudges.push({ x, z, distance: Math.abs(x) + Math.abs(z) });
}
nudges.sort((a, b) => a.distance - b.distance);

const fail = (reason) => ({ ok: false, reason });

// Both odd orientations use the same offset from the unrotated anchor.
// Invert this offset when placing or moving an already-rotated preview.
function rotationOffset(def, rot) {
  if (rot % 2 === 0) return { dx: 0, dz: 0 };
  return { dx: Math.floor((def.w - def.d) / 2), dz: Math.floor((def.d - def.w) / 2) };
}

function baseAnchor(def, x0, z0, rot) {
  const { dx, dz } = rotationOffset(def, rot);
  return { baseAx: x0 - dx, baseAz: z0 - dz };
}

// Authoritative city layout: grid + plants + roads + buildings. No rendering, no DOM.
export class World {
  constructor(state, bus) {
    this.state = state;
    this.bus = bus;
    this.grid = new GridManager();
    this.plants = new PlantManager(state);
    this.roads = new RoadNetwork(this.grid, this.plants);
    this.roadControls = new RoadControls(this.roads); // crosswalks and traffic lights
    this.buildings = new Map(); // shared building and tree IDs match positive grid occupancy
    this.trees = new TreeManager(this);
    this.movingId = null;
    this.nextId = 1;
    this.version = 0;
    this.refreshStatus();
  }

  reset(noTrees) {
    this.buildings.clear();
    this.movingId = null;
    this.nextId = 1;
    this.grid.clearOccupancy();
    this.plants.reset();
    this.roads.reset();
    this.roadControls.reset();
    if (!noTrees) this.trees.scatter();
    this.afterChange();
  }

  footprint(def, rot) {
    const odd = rot % 2 === 1;
    return { fw: odd ? def.d : def.w, fd: odd ? def.w : def.d };
  }

  // The building's front (model +Z) must share at least one edge cell with a road.
  frontOnRoad(x0, z0, fw, fd, rot) {
    const g = this.grid;
    return g.touchesFront(x0, z0, fw, fd, rot, (x, z) => g.occ[g.idx(x, z)] === -1);
  }

  // Parks have no fixed entrance. Pick a stable road edge for visitors even after rotation.
  accessSide(b) {
    if (BUILDING_BY_ID[b.defId]?.anyRoadSide) {
      for (let side = 0; side < 4; side++) {
        if (this.frontOnRoad(b.x0, b.z0, b.fw, b.fd, side)) return side;
      }
      return null;
    }
    return this.frontOnRoad(b.x0, b.z0, b.fw, b.fd, b.rot) ? b.rot : null;
  }

  // Placement preview: keep the player's rotation when it faces a road, otherwise turn
  // to the next orientation (clockwise) that does. The footprint stays centred on (cx, cz).
  facingPlacement(def, cx, cz, preferredRot, ignoreId = 0) {
    let first;
    for (let i = 0; i < 4; i++) {
      const rot = (preferredRot + i) % 4;
      const { fw, fd } = this.footprint(def, rot);
      const x0 = Math.round(cx - fw / 2);
      const z0 = Math.round(cz - fd / 2);
      const p = { x0, z0, fw, fd, rot, v: this.validate(def, x0, z0, rot, ignoreId) };
      if (p.v.ok) return p;
      first ??= p;
      if (def.requiresRoad === false || def.anyRoadSide) break;
    }
    return first;
  }

  list() {
    return [...this.buildings.values()].filter((b) => !b.wild);
  }

  afterChange() {
    this.roads.recomputeMouths();
    this.roadControls.sync(); // only acts when a road edit succeeded
    this.refreshStatus();
    this.version++;
    this.bus.emit('world:changed');
  }

  // connected = entrance touches a road; active = connected (+ river for the dam)
  refreshStatus() {
    const g = this.grid;
    for (const b of this.buildings.values()) {
      const def = BUILDING_BY_ID[b.defId];
      b.connected = def.requiresRoad !== false && this.accessSide(b) !== null;
      const riverOk = def.needsRiver ? g.touches(b.x0, b.z0, b.fw, b.fd, (x, z) => g.river[g.idx(x, z)] === 1) : true;
      b.riverOk = riverOk;
      b.active = !b.wild && (def.requiresRoad === false || b.connected) && riverOk;
    }
  }

  // Entrance: the middle edge cell that touches a road. x/z is the point on the
  // building edge (the sidewalk), bx/bz the road block in front of it. Null without a road.
  doorOf(b) {
    const g = this.grid;
    const side = this.accessSide(b);
    if (side === null) return null;
    const cells = [];
    g.touchesFront(b.x0, b.z0, b.fw, b.fd, side, (x, z) => {
      if (g.occ[g.idx(x, z)] === -1) cells.push([x, z]);
      return false;
    });
    if (!cells.length) return null;
    const [cx, cz] = cells[Math.floor(cells.length / 2)];
    const edge = [[0.5, 0], [0, 0.5], [0.5, 1], [1, 0.5]][side];
    return { x: cx + edge[0], z: cz + edge[1], ...this.roadBlockAt(cx, cz) };
  }

  // ---------- roads ----------
  roadBlockAt(x, z) {
    const bx = Math.floor(x / ROAD_SIZE);
    const bz = Math.floor(z / ROAD_SIZE);
    return { bx, bz };
  }

  validateRoad(bx, bz) {
    if (this.movingId != null) return fail('กรุณาย้ายอาคารให้เสร็จก่อน');
    const def = BUILDING_BY_ID.road;
    const v = this.roads.canPlace(bx, bz);
    if (!v.ok) return v;
    if (this.state.money < def.cost) return fail(`เงินไม่พอ (ต้องใช้ $${def.cost})`);
    return v;
  }

  placeRoad(bx, bz) {
    const v = this.validateRoad(bx, bz);
    if (!v.ok) return v;
    addCash(this.state, 'construction', -BUILDING_BY_ID.road.cost);
    this.roads.place(bx, bz);
    this.bus.emit('world:placed', BUILDING_BY_ID.road);
    this.afterChange();
    return { ok: true };
  }

  canDemolishRoad(bx, bz) {
    const block = this.roads.get(bx, bz);
    if (!block) return fail('ไม่มีถนนตรงนี้');
    if (block.arch) return fail('รื้อถนนทางเข้าออกเมืองไม่ได้');
    const wasConnected = this.list().filter((b) => b.connected);
    this.roads.detach(bx, bz);
    let result = { ok: true };
    if (!this.roads.isConnected()) {
      result = fail('รื้อไม่ได้: จะทำให้เครือข่ายถนนขาดจากกัน');
    } else {
      for (const b of wasConnected) {
        if (this.accessSide(b) === null) {
          const def = BUILDING_BY_ID[b.defId];
          result = fail(def.anyRoadSide ? `รื้อไม่ได้: ${def.th}จะไม่ติดถนน` : `รื้อไม่ได้: ด้านหน้า${def.th}จะไม่ติดถนน`);
          break;
        }
      }
    }
    this.roads.attach(bx, bz, block.arch);
    return result;
  }

  // ---------- buildings ----------
  // options.anyFacing: accept any road-side contact (only for loading saves made before the facing rule).
  validate(def, x0, z0, rot = 0, ignoreId = 0, options = {}) {
    const g = this.grid;
    if (!ignoreId && this.state.peakPopulation < def.unlockPopulation) return fail(`ปลดล็อกที่ ${def.unlockPopulation} คน`);
    const { fw, fd } = this.footprint(def, rot);
    if (this.movingId != null && ignoreId !== this.movingId) return fail('กรุณาย้ายอาคารให้เสร็จก่อน');
    if (!Number.isInteger(rot) || rot < 0 || rot > 3) return fail('มุมหมุนไม่ถูกต้อง');
    if (!Number.isInteger(x0) || !Number.isInteger(z0)) return fail('ตำแหน่งไม่ตรงช่องที่ดิน');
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
          else if (BUILDING_BY_ID[this.buildings.get(v)?.defId]?.isTree) return fail('ต้องตัดหรือย้ายต้นไม้ก่อน');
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
    }
    if (def.requiresRoad !== false && !roadTouch) return fail(def.needsRiver ? 'เขื่อนต้องติดถนนด้วย' : 'อาคารต้องมีด้านที่ติดถนนอย่างน้อย 1 ช่อง');
    if (def.requiresRoad !== false && !def.anyRoadSide && !options.anyFacing && !this.frontOnRoad(x0, z0, fw, fd, rot)) {
      return fail('ด้านหน้าอาคารต้องหันเข้าถนน');
    }
    return { ok: true, fw, fd };
  }

  place(def, x0, z0, rot = 0) {
    const v = this.validate(def, x0, z0, rot);
    if (!v.ok) return v;
    addCash(this.state, 'construction', -def.cost);
    const building = this.insert(def, x0, z0, rot);
    this.bus.emit('world:placed', def);
    this.afterChange();
    return { ok: true, building };
  }

  // Shared by placement, forest generation and validated save restoration.
  insert(def, x0, z0, rot, options = {}) {
    const id = options.id ?? this.nextId;
    this.nextId = Math.max(this.nextId, id + 1);
    const b = {
      id, defId: def.id, x0, z0, rot, wild: !!options.wild,
      ...this.footprint(def, rot), ...baseAnchor(def, x0, z0, rot),
    };
    this.buildings.set(id, b);
    this.grid.fillRect(x0, z0, b.fw, b.fd, id);
    return b;
  }

  // Keep the committed building intact for simulation and cancellation. Only
  // its grid occupancy and rendered instance are suspended during the preview.
  beginMove(id) {
    const b = this.buildings.get(id);
    if (!b || b.wild || this.movingId != null) return fail('ย้ายอาคารนี้ไม่ได้');
    this.movingId = id;
    this.grid.fillRect(b.x0, b.z0, b.fw, b.fd, 0);
    this.afterChange();
    return { ok: true, building: b };
  }

  cancelMove() {
    const b = this.buildings.get(this.movingId);
    if (!b) return;
    this.movingId = null;
    this.grid.fillRect(b.x0, b.z0, b.fw, b.fd, b.id);
    this.afterChange();
  }

  finishMove(x0, z0, rot) {
    const b = this.buildings.get(this.movingId);
    if (!b) return fail('ไม่ได้เลือกอาคารที่จะย้าย');
    const def = BUILDING_BY_ID[b.defId];
    const v = this.validate(def, x0, z0, rot, b.id);
    if (!v.ok) return v;
    this.movingId = null;
    Object.assign(b, baseAnchor(def, x0, z0, rot), { x0, z0, rot, fw: v.fw, fd: v.fd });
    this.grid.fillRect(x0, z0, b.fw, b.fd, b.id);
    this.afterChange();
    return { ok: true, building: b };
  }

  rotate(id) {
    const b = this.buildings.get(id);
    if (!b || b.wild || this.movingId != null) return fail('หมุนอาคารนี้ไม่ได้');
    const def = BUILDING_BY_ID[b.defId];
    // Turn clockwise to the next orientation whose front faces a road, skipping the others.
    let target;
    for (let step = 1; step <= 3 && !target; step++) {
      const rot = (b.rot + step) % 4;
      const { dx, dz } = rotationOffset(def, rot);
      // Always try the canonical position first, independent of previous nudges.
      for (const offset of nudges) {
        const x0 = b.baseAx + dx + offset.x;
        const z0 = b.baseAz + dz + offset.z;
        const v = this.validate(def, x0, z0, rot, id);
        if (v.ok) {
          target = { x0, z0, rot, v };
          break;
        }
        if (def.w === def.d) break;
      }
    }
    // With the facing rule the usual blocker is "no other side faces a road"; say that plainly.
    if (!target) return fail('หมุนไม่ได้ — ด้านอื่นไม่มีถนนให้หันหน้าเข้า หรือมีของขวางอยู่');
    const { x0, z0, rot, v } = target;

    this.grid.fillRect(b.x0, b.z0, b.fw, b.fd, 0);
    Object.assign(b, { x0, z0, rot, fw: v.fw, fd: v.fd });
    this.grid.fillRect(x0, z0, b.fw, b.fd, id);
    this.afterChange();
    return { ok: true, building: b };
  }

  canDemolish(entity) {
    if (this.movingId != null) return fail('กรุณาย้ายอาคารให้เสร็จก่อน');
    if (!entity) return fail('ไม่ได้เลือกอะไร');
    if (entity.kind === 'road') return this.canDemolishRoad(entity.bx, entity.bz);
    const b = this.buildings.get(entity.id);
    if (b?.wild) return this.trees.canChop(b);
    return b ? { ok: true } : fail('ไม่พบอาคาร');
  }

  refundOf(entity) {
    if (entity.kind === 'road') return BUILDING_BY_ID.road.cost * REFUND_RATE;
    const b = this.buildings.get(entity.id);
    return b && !b.wild ? BUILDING_BY_ID[b.defId].cost * REFUND_RATE : 0;
  }

  demolish(entity) {
    const check = this.canDemolish(entity);
    if (!check.ok) return check;
    const refund = this.refundOf(entity);
    let chopCost = 0;
    if (entity.kind === 'road') {
      this.roads.detach(entity.bx, entity.bz);
      this.roads.version++;
    } else {
      const b = this.buildings.get(entity.id);
      this.grid.fillRect(b.x0, b.z0, b.fw, b.fd, 0);
      if (b.wild) chopCost = this.trees.chop(b);
      this.buildings.delete(entity.id);
    }
    addCash(this.state, 'refunds', refund);
    this.afterChange();
    return { ok: true, refund, chopCost };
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
    if (entity.kind === 'road') return this.roads.has(entity.bx, entity.bz);
    return entity.kind === 'building' && this.buildings.has(entity.id);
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
        th: arch === 'entrance' ? 'ทางเข้าเมือง' : arch === 'exit' ? 'ทางออกเมือง' : block.bridge ? 'สะพานข้ามแม่น้ำ' : def.th,
        en: arch === 'entrance' ? 'City Entrance' : arch === 'exit' ? 'City Exit' : block.bridge ? 'River Bridge' : def.en,
        icon: def.icon,
        plant: plantLabel(this.plants.plantOfCell(x0, z0)),
        size: '4×4',
        connected: true,
        statusText: arch ? 'ถาวร — รื้อไม่ได้' : 'เชื่อมต่อเครือข่ายถนน',
        junction: this.roadControls.junctionAt(entity.bx, entity.bz),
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
    if (def.isTree) {
      statusText = b.wild ? `ต้นไม้ป่า · ตัดแล้วมลพิษ +${def.chopPollution}%` : `ลดมลพิษ ${-def.stats.pollution}% · ความสุข +${def.stats.happiness}`;
    } else if (!b.connected) {
      status = 'bad';
      const g = this.grid;
      const sideRoad = g.touches(b.x0, b.z0, b.fw, b.fd, (x, z) => g.occ[g.idx(x, z)] === -1);
      statusText = sideRoad ? 'ด้านหน้าไม่หันเข้าถนน — กด R เพื่อหมุน' : 'ไม่ติดถนน — ไม่ทำงาน';
    } else if (!b.riverOk) {
      status = 'bad';
      statusText = 'ไม่ติดแม่น้ำ — ไม่ทำงาน';
    } else if (this.state.metrics.powerRatio < 1 && (def.stats.income || def.stats.recycleCap)) {
      status = 'warn';
      statusText = def.stats.recycleCap ? 'ไฟไม่พอ — รีไซเคิลได้น้อยลง' : 'ไฟไม่พอ — รายได้ลดลง';
    } else if (def.stats.burnCap && this.state.metrics.waste.burned === 0) {
      status = 'warn';
      statusText = 'ไม่มีขยะให้เผา — ไม่ได้ไฟฟ้า แต่ยังเสียค่าบำรุง';
    }
    return {
      kind: 'building',
      id: b.id,
      th: def.th,
      en: def.en,
      icon: def.icon,
      plant: plantLabel(this.plants.plantOfCell(b.x0, b.z0)),
      size: `${b.fw}×${b.fd}`,
      rotation: b.wild ? null : b.rot * 90,
      residents: def.category === 'residential'
        ? { occupied: this.state.metrics.growth?.occupancy?.[b.id] ?? 0, capacity: def.stats.pop }
        : null,
      chopCost: b.wild ? def.chopCost : 0,
      connected: b.connected,
      status,
      statusText,
      canRotate: !b.wild,
      canDemolish: this.canDemolish(entity),
      refund: this.refundOf(entity),
      anchor: { x: b.x0 + b.fw / 2, z: b.z0 + b.fd / 2, h: 4 },
    };
  }
}
