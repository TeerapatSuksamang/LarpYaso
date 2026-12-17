import { FLEET, FLEET_LIMIT, ROAD_SIZE } from '../config/constants.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { vehicleRoute } from './VehicleRoute.js';

const category = b => BUILDING_BY_ID[b.defId].category;
const shop = b => category(b) === 'commercial';
const labels = {
  police: ['รถตำรวจ', 'ออกลาดตระเวน', 'ตรวจพื้นที่'],
  ambulance: ['รถพยาบาล', 'ไปรับผู้ป่วย', 'รับผู้ป่วย'],
  fire: ['รถดับเพลิง', 'ออกตรวจย่าน', 'ตรวจความพร้อม'],
  recycling: ['รถเก็บขยะรีไซเคิล', 'ไปเก็บวัสดุรีไซเคิล', 'เก็บวัสดุรีไซเคิล'],
  refuse: ['รถเก็บขยะโรงเผา', 'ไปเก็บขยะ', 'เก็บขยะส่งโรงเผา'],
  delivery: ['รถส่งสินค้า', 'ไปส่งสินค้า', 'ขนสินค้าลง'],
  visitor: ['รถผู้มาเยือน', 'เข้าเมือง', 'แวะเที่ยว'],
};
const home = b => category(b) === 'residential';
const rotate = (list, n) => list.length ? list.slice(n % list.length).concat(list.slice(0, n % list.length)) : [];

// Trips are transient. Dispatch reads settled waste amounts and never writes city metrics.
export class ServiceFleet {
  constructor(npcs) {
    this.npcs = npcs;
    this.world = npcs.world;
    this.active = [];
    this.pool = [];
    this.rounds = {};
  }

  reset() {
    this.active.length = 0;
    this.pool.length = 0;
    this.rounds = {};
  }

  door(id) {
    if (typeof id === 'string' && (id === 'entrance' || id === 'exit')) {
      for (const b of this.world.roads.blocks.values()) {
        if (b.arch === id) return { ...b, x: (b.bx + 0.5) * ROAD_SIZE, z: (b.bz + 0.5) * ROAD_SIZE };
      }
      return null;
    }
    const b = this.world.buildings.get(id);
    return b?.active ? this.world.doorOf(b) : null;
  }

  dispatch() {
    const { metrics, tick } = this.npcs.state;
    if (!metrics.population) return;
    const buildings = this.world.list().filter(b => b.active && !BUILDING_BY_ID[b.defId].isTree && this.world.doorOf(b));
    const occupied = b => home(b) && this.npcs.occupants(b) > 0;
    const neighborhood = b => occupied(b) || shop(b);
    const waste = b => BUILDING_BY_ID[b.defId].stats.waste > 0 && (!home(b) || occupied(b));
    const targets = {
      police: neighborhood, fire: neighborhood, recycling: waste, refuse: waste,
      delivery: shop, visitor: b => shop(b) || b.defId === 'park',
    };
    for (const [kind, accepts] of Object.entries(targets)) {
      const spec = FLEET[kind];
      if (tick % spec.ticks || this.busy(kind)) continue;
      if (kind === 'recycling' && !(metrics.waste.recycled > 0)) continue;
      if (kind === 'refuse' && !(metrics.waste.burned > 0)) continue;
      const n = this.rounds[kind] ?? 0;
      const bases = kind === 'visitor' ? ['entrance'] : buildings
        .filter(b => b.defId === spec.base || category(b) === spec.base).map(b => b.id);
      const stops = rotate(buildings.filter(accepts), n + (kind === 'refuse' ? 1 : 0));
      for (const base of rotate(bases, n)) {
        const start = this.door(base);
        if (!start) continue;
        const candidates = stops.filter(b => {
          const d = this.door(b.id);
          return d.bx !== start.bx || d.bz !== start.bz ||
            Math.max(Math.abs(d.x - start.x), Math.abs(d.z - start.z)) >= ROAD_SIZE;
        });
        if (!candidates.length) continue;
        const count = ['police', 'recycling', 'refuse'].includes(kind) ? 2 : 1;
        const ids = candidates.slice(0, count).map(b => b.id);
        if (this.start(kind, base, ids)) break;
      }
    }
  }

  busy(kind) {
    return this.active.length >= FLEET_LIMIT || this.active.some(a => a.kind === kind);
  }

  describe(a) {
    const [th, driving, stopped] = labels[a.kind];
    const name = id => {
      if (id === 'entrance') return 'ทางเข้าเมือง';
      if (id === 'exit') return 'ทางออกเมือง';
      return BUILDING_BY_ID[this.world.buildings.get(id)?.defId]?.th ?? '—';
    };
    const returning = a.index === a.legs.length - 1;
    const back = a.kind === 'visitor' ? 'ออกจากเมือง' : a.patient ? 'นำผู้ป่วยส่งโรงพยาบาล' : 'กลับฐาน';
    return {
      kind: 'npc', id: a.id, service: true, th, en: '', icon: '🚐',
      home: name(a.itinerary[0]), mode: a.riding ? 'กำลังเดินทาง' : 'จอดริมทาง',
      activity: !a.riding ? stopped : returning ? back : driving,
      destination: name(a.itinerary[a.index + Number(a.riding)]),
      anchor: { ...a.pos, h: 1.2 },
    };
  }

  pickup(patient, hospital) {
    if (this.busy('ambulance') || !this.start('ambulance', hospital.id, [patient.homeId], patient)) return false;
    patient.state = 'pickup';
    patient.activity = 'hospital';
    patient.destId = hospital.id;
    this.npcs.changed(patient);
    return true;
  }

  start(kind, base, stops, patient = null) {
    const end = kind === 'visitor' ? 'exit' : base;
    const itinerary = [base, ...stops, end];
    const doors = itinerary.map(id => this.door(id));
    if (doors.some(d => !d)) return false;
    const legs = [];
    for (let i = 1; i < doors.length; i++) {
      const from = doors[i - 1], to = doors[i];
      const leg = vehicleRoute(this.world.roads, from, to);
      if (!leg) return false;
      legs.push(leg);
    }
    const a = this.pool.pop() ?? {};
    Object.assign(a, { id: -1 - Object.keys(FLEET).indexOf(kind), kind, service: true,
      vehicle: kind === 'visitor' ? this.npcs.pickVehicle('car', 'visitor') : null,
      mode: 'car', itinerary, doors, legs, patient, index: 0, dwell: 0, waitingAt: null,
      riding: false, heading: 0, route: null, pos: legs[0].points[0], roadVersion: this.world.roads.version });
    this.active.push(a);
    this.rounds[kind] = (this.rounds[kind] ?? 0) + 1;
    return true;
  }

  valid(a) {
    if (a.patient && (!this.npcs.has(a.patient.id) || a.patient.homeId !== a.itinerary[1])) return false;
    if (!a.itinerary.every((id, i) => {
      const d = this.door(id);
      return d && d.x === a.doors[i].x && d.z === a.doors[i].z;
    })) return false;
    if (a.roadVersion === this.world.roads.version) return true;
    a.roadVersion = this.world.roads.version;
    return a.legs.slice(a.index).every(l => l.blocks.every(b => this.world.roads.has(b.bx, b.bz)));
  }

  finish(a, completed) {
    this.active.splice(this.active.indexOf(a), 1);
    if (a.patient && this.npcs.has(a.patient.id)) {
      const p = a.patient;
      if (completed) {
        p.pos = a.doors.at(-1);
        this.npcs.arrive(p);
      } else {
        p.state = 'home';
        p.at = p.homeId;
        p.destId = null;
        p.activity = 'rest';
        this.npcs.stay(p, 'rest');
        this.npcs.changed(p);
      }
    }
    this.npcs.changed(a);
    a.patient = null;
    this.pool.push(a);
  }

  stop(a) {
    a.route = null;
    a.riding = false;
    a.waitingAt = null;
    a.index++;
    if (a.index === a.legs.length) return this.finish(a, true);
    a.dwell = FLEET[a.kind].dwell;
    this.npcs.changed(a);
  }

  update(dt, dirty) {
    for (const a of [...this.active]) {
      if (!this.npcs.state.metrics.population || ((dirty || a.patient) && !this.valid(a))) {
        this.finish(a, false);
        continue;
      }
      if (a.dwell > 0) {
        a.dwell = Math.max(0, a.dwell - dt);
        continue;
      }
      if (!a.route) {
        const leg = a.legs[a.index];
        if (!this.npcs.traffic.canBoard(a, leg.points[0])) continue;
        a.route = this.npcs.finishRoute(leg.points, leg.blocks.length - 1);
        a.riding = true;
        this.npcs.changed(a);
      }
      this.npcs.move(a, dt);
    }
  }
}
