import { GRANT_AMOUNT, GRANT_COOLDOWN_TICKS, needsGrant, SANDBOX_MONEY, SANDBOX_POWER, TICK_MS, plantLabel } from '../config/constants.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { addCash } from './Accounts.js';
import { advanceClock, cityHours } from './CityClock.js';
import { createState, resetState } from './GameState.js';
import { evaluateMilestones } from './MilestoneSystem.js';
import { NpcSystem } from './NpcSystem.js';
import { Simulation } from './Simulation.js';
import { World } from './World.js';

// Recycling centers are running, the plants alone cannot cover demand and incinerator power
// closes the gap (GDD p.07): scarce waste would then cause a power shortage (T1-27).
export function isBurnOnlyPower(m) {
  return (m.waste?.recycleCap ?? 0) > 0 && m.burnPower > 0 && m.plantSupply < m.demand;
}

// Orchestrates state + world + simulation. Handles UI commands arriving over the bus.
export class Game {
  constructor(bus, { noTrees = false, world, growth } = {}) {
    this.bus = bus;
    this.state = world?.state ?? createState();
    if (growth !== undefined) this.state.growth = growth;
    this.world = world ?? new World(this.state, bus);
    if (!world && !noTrees) this.world.trees.scatter();
    this.noTrees = noTrees;
    this.sim = new Simulation(this.state, this.world, bus);
    // NPC time runs on the one city clock (game seconds since Day 1 00:00).
    this.npcs = new NpcSystem(this.state, this.world, bus, { clock: () => (cityHours(this.state) * TICK_MS) / 1000 });

    bus.on('world:changed', () => {
      this.sim.recalc();
      this.refreshSelection();
    });

    bus.on('state:changed', () => {
      if (this.world.buildings.get(this.state.selected?.id)?.wild) this.refreshSelection();
    });
    bus.on('npc:changed', ({ id }) => {
      if (this.state.selected?.kind === 'npc' && this.state.selected.id === id) this.refreshSelection();
    });
    // occupancy changes at settlement, so refresh an open building card
    bus.on('economy:tick', () => {
      if (this.state.selected?.kind === 'building') this.refreshSelection();
    });
    bus.on('growth:milestone', ({ key, xp }) => {
      const text = { firstHome: 'ผู้อยู่อาศัยคนแรกย้ายเข้าบ้านแล้ว!', firstSales: 'ร้านหรือโรงงานแห่งแรกเริ่มขายได้แล้ว!' }[key];
      this.toast(`🎉 ${text} +${xp} XP`, 'ok');
    });
    bus.on('cmd:selectTool', (t) => this.setTool(t.type, t.buildingId ?? null));
    bus.on('cmd:move', () => this.moveSelected());
    bus.on('cmd:grant', () => this.claimGrant());
    bus.on('cmd:rotate', () => this.rotateAction());
    bus.on('cmd:demolishSelected', () => this.demolishSelected());
    bus.on('cmd:unlockPlant', ({ idx }) => this.unlockPlant(idx));
    bus.on('cmd:speed', ({ speed }) => this.setSpeed(speed));
    bus.on('cmd:sandbox', () => this.sandbox());
    bus.on('cmd:reset', () => this.reset());
    bus.on('cmd:clearSelection', () => this.select(null));
    // Milestones read the completed tick's metrics (GDD p.06 step 5). Loading never ticks, so never celebrates.
    bus.on('economy:tick', () => {
      for (const id of evaluateMilestones(this.state)) bus.emit('milestone:reached', { id, tick: this.state.tick });
    });
    bus.on('cmd:toggleCrossing', ({ x, z }) => this.toggleCrossing(x, z));
    bus.on('cmd:setLights', ({ bx, bz, on }) => this.setLights(bx, bz, on));
  }

  start() {
    this.world.afterChange();
    this.bus.emit('tool:changed', { tool: this.state.tool });
    this.bus.emit('plants:changed');
    this.toast('ยินดีต้อนรับสู่เมืองของคุณ! เลือกอาคารจากแถบด้านล่างเพื่อเริ่มสร้าง', 'info');
  }

  // The city clock's accumulator is the economy's: one settlement per city hour, in order.
  // Signals and residents run on the same game time (dt × speed), so pause freezes them all.
  update(dtMs) {
    const gameMs = this.state.speed > 0 ? dtMs * this.state.speed : 0;
    if (gameMs > 0) this.world.roadControls.advance(gameMs / 1000);
    advanceClock(this.state, dtMs, () => {
      this.sim.tick();
      this.alerts();
    });
    if (gameMs > 0) this.npcs.update(gameMs);
  }

  // Resident comments (GDD p.12). Each fires once when its condition starts, not every tick.
  alerts() {
    const m = this.state.metrics;
    const seen = (this.alertState ??= {});
    const flag = (key, on, text) => {
      if (on && !seen[key]) this.toast(text, 'warn');
      seen[key] = on;
    };
    flag('power', m.demand > 0 && m.powerRatio < 1,
      `⚡ “ร้านเราต้องการไฟเพิ่ม!” ใช้ไฟ ${Math.round(m.demand)} แต่ผลิตได้ ${Math.round(m.supply)}`);
    flag('waste', m.waste.level >= 2, '🗑️ “ขยะกองเต็มเมืองแล้ว!” สร้างเตาเผาขยะหรือศูนย์รีไซเคิล');
    flag('pollution', Math.round(m.pollution) >= 51, '☁️ “วันนี้อากาศแย่จัง” มลพิษสูง ลองตรวจโรงงานและโรงไฟฟ้า');
    // GDD p.08 76–100: prompt to inspect the sources (they also get a ☁ badge in the world).
    flag('pollutionSevere', Math.round(m.pollution) >= 76, '🏭 มลพิษสูงมาก! ดูอาคารที่มีป้าย ☁ แล้วลองย้ายหรือรื้อแหล่งมลพิษ');
    // T1-27: recycling runs only because the incinerator makes power. Little waste means little power.
    flag('burnOnly', isBurnOnlyPower(m),
      '🔥 ศูนย์รีไซเคิลใช้ไฟจากเตาเผาขยะอยู่ ถ้าขยะน้อยลง ไฟอาจไม่พอ ลองสร้างโรงไฟฟ้าเพิ่ม');
  }

  toast(text, kind = 'info') {
    this.bus.emit('toast', { text, kind });
  }

  // ---------- tools ----------
  setTool(type, buildingId = null) {
    const st = this.state;
    if (type === 'build' && st.level < BUILDING_BY_ID[buildingId]?.unlockLevel) return;
    if (type !== 'move') this.world.cancelMove();
    st.tool = { type, buildingId };
    if (type === 'build') st.rotation = 0;
    if (type !== 'select') this.select(null);
    this.bus.emit('tool:changed', { tool: st.tool });
    this.bus.emit('rotation:changed', { rotation: st.rotation });
  }

  setSpeed(speed) {
    this.state.speed = speed;
    this.bus.emit('state:changed');
  }

  rotateAction() {
    const st = this.state;
    if (st.tool.type === 'build' || st.tool.type === 'move') {
      st.rotation = (st.rotation + 1) % 4;
      this.bus.emit('rotation:changed', { rotation: st.rotation });
      return;
    }
    if (st.selected?.kind === 'building') {
      const r = this.world.rotate(st.selected.id);
      if (!r.ok) this.toast(r.reason, 'err');
      else this.toast('หมุนอาคารแล้ว', 'ok');
    }
  }

  // ---------- selection ----------
  select(entity) {
    this.state.selected = entity;
    this.refreshSelection();
  }

  refreshSelection() {
    const sel = this.state.selected;
    const npc = sel?.kind === 'npc';
    if (sel && !(npc ? this.npcs.has(sel.id) : this.world.entityExists(sel))) this.state.selected = null;
    const cur = this.state.selected;
    const info = !cur ? null : npc ? this.npcs.describe(cur.id) : this.world.describe(cur);
    this.bus.emit('selection:changed', { info, entity: this.state.selected });
  }

  // ---------- actions ----------
  moveSelected() {
    const sel = this.state.selected;
    if (sel?.kind !== 'building') return;
    const r = this.world.beginMove(sel.id);
    if (!r.ok) return this.toast(r.reason, 'err');
    this.state.rotation = r.building.rot;
    this.setTool('move', r.building.defId);
  }

  finishMove(x0, z0) {
    const r = this.world.finishMove(x0, z0, this.state.rotation);
    if (!r.ok) this.toast(r.reason, 'err');
    else {
      this.setTool('select');
      this.select({ kind: 'building', id: r.building.id });
      this.toast('ย้ายอาคารแล้ว ฟรี $0', 'ok');
    }
    return r;
  }

  placeBuilding(def, x0, z0) {
    const r = this.world.place(def, x0, z0, this.state.rotation);
    if (!r.ok) this.toast(r.reason, 'err');
    else this.toast(`วาง ${def.th} แล้ว`, 'ok');
    return r;
  }

  placeRoad(bx, bz) {
    const r = this.world.placeRoad(bx, bz);
    if (!r.ok && !r.silent) this.toast(r.reason, 'err');
    return r;
  }

  demolishEntity(entity) {
    const r = this.world.demolish(entity);
    if (!r.ok) this.toast(r.reason, 'err');
    else if (r.chopCost) this.toast(`ตัดต้นไม้แล้ว · จ่าย $${r.chopCost}`, 'ok');
    else this.toast(`รื้อถอนแล้ว · คืนเงิน $${r.refund}`, 'ok');
    if (r.ok) this.bus.emit('world:demolished', { chop: !!r.chopCost });
    return r;
  }

  demolishSelected() {
    const sel = this.state.selected;
    if (sel && sel.kind !== 'npc') this.demolishEntity(sel);
  }

  unlockPlant(idx) {
    const r = this.world.plants.unlock(idx);
    if (!r.ok) {
      this.toast(r.reason, 'err');
      return r;
    }
    // Test-price land expansion has no XP reward.
    this.toast(`ปลดล็อก Plant ${plantLabel(idx)} แล้ว!`, 'ok');
    this.bus.emit('plants:changed');
    this.world.afterChange();
    return r;
  }

  // Crosswalks and traffic lights: free, no XP, no refund (GDD).
  toggleCrossing(x, z) {
    const r = this.world.roadControls.toggle(x, z);
    if (!r.ok) this.toast(r.reason, 'err');
    else {
      this.toast(r.added ? 'วางทางม้าลายแล้ว' : 'ลบทางม้าลายแล้ว', 'ok');
      this.world.afterChange();
    }
    return r;
  }

  setLights(bx, bz, on) {
    const r = this.world.roadControls.setLights(bx, bz, on);
    if (!r.ok) this.toast(r.reason, 'err');
    else {
      this.toast(on ? '🚦 เปิดไฟจราจรแล้ว' : 'ปิดไฟจราจรแล้ว', 'ok');
      this.world.afterChange();
    }
    return r;
  }

  claimGrant() {
    const s = this.state;
    if (!needsGrant(s) || s.tick < s.grantReadyTick) return;
    addCash(s, 'grants', GRANT_AMOUNT);
    s.grantReadyTick = s.tick + GRANT_COOLDOWN_TICKS;
    this.bus.emit('state:changed');
    this.toast(`ได้รับเงินช่วยเหลือฉุกเฉิน +$${GRANT_AMOUNT}`, 'ok');
  }

  sandbox() {
    addCash(this.state, 'sandbox', SANDBOX_MONEY);
    this.state.bonusPowerSupply += SANDBOX_POWER;
    this.sim.recalc();
    this.toast(`Sandbox: +$${SANDBOX_MONEY.toLocaleString()} และ +${SANDBOX_POWER.toLocaleString()} ไฟฟ้า`, 'ok');
  }

  reset() {
    resetState(this.state);
    this.alertState = {};
    this.world.reset(this.noTrees);
    this.bus.emit('reset');
    this.bus.emit('plants:changed');
    this.bus.emit('tool:changed', { tool: this.state.tool });
    this.bus.emit('rotation:changed', { rotation: 0 });
    this.refreshSelection();
    this.toast('เริ่มเมืองใหม่แล้ว', 'info');
  }

  currentBuildDef() {
    const t = this.state.tool;
    return t.type === 'build' || t.type === 'move' ? BUILDING_BY_ID[t.buildingId] : null;
  }
}
