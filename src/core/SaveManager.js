import { POPULATION_CAP } from '../config/constants.js';
import {
  MAIN_ROAD_BX_START, MAIN_ROAD_BX_END, MAIN_ROAD_BZ, PLANT_COUNT,
  ROAD_SIZE, SANDBOX_MONEY, SANDBOX_POWER, SMALL_ITEM_XP_CAP, TICK_MS, XP_SCALE, nextLevelXp,
} from '../config/constants.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { addCash, createAccounts, loadAccounts, saveAccounts } from './Accounts.js';
import { cityTime } from './CityClock.js';
import { createState } from './GameState.js';
import { isMilestoneId } from './MilestoneSystem.js';
import { World } from './World.js';

export const SAVE_KEY = 'little_big_earth_save_v2';

export function parseGrant(raw) {
  const value = raw?.trim();
  if (value === 'sandbox') return { money: SANDBOX_MONEY, power: SANDBOX_POWER };
  if (!/^\d+(?:\.\d+)?$/.test(value)) return null;
  const money = Number(value);
  return money > 0 && Number.isFinite(money) ? { money, power: 0 } : null;
}

function check(condition) {
  if (!condition) throw new Error('Invalid city snapshot');
}

function snapshot({ state: s, world }) {
  const buildings = [];
  const trees = [];
  for (const b of world.buildings.values()) {
    // The record stays at its committed anchor while the move ghost is active.
    const record = {
      id: b.id, type: b.defId, ax: b.x0, az: b.z0,
      baseAx: b.baseAx, baseAz: b.baseAz, rotIndex: b.rot,
    };
    if (BUILDING_BY_ID[b.defId].isTree) trees.push({ ...record, wild: b.wild });
    else buildings.push(record);
  }
  return {
    schemaVersion: 2, xpScale: XP_SCALE, money: s.money, level: s.level, xp: s.xp,
    tick: s.tick, grantReadyTick: s.grantReadyTick, smallItemXp: s.smallItemXp,
    health: s.metrics.health, happiness: s.metrics.happiness,
    deforestationPollution: s.deforestationPollution, bonusPowerSupply: s.bonusPowerSupply, wasteBacklog: s.wasteBacklog,
    peakPopulation: s.peakPopulation, completed: s.completed,
    growth: s.growth, residents: s.residents, arrivalProgress: s.arrivalProgress, xpMilestones: { ...s.xpMilestones },
    // City clock: completed ticks (above), time inside the current tick and the Day 1 origin.
    clock: { day: cityTime(s).day, tickMs: s.tickMs, originTick: s.clockOriginTick },
    speed: s.speed, // 0 pause, 1x or 2x (T3-2)
    // Open accounts, previous report and lifetime totals, saved with the clock (GDD p.06).
    accounts: saveAccounts(s.accounts),
    milestones: { ...s.milestones }, // GDD p.03 sandbox milestones: id -> tick
    roadControls: world.roadControls.toJSON(),
    unlockedPlants: s.plants, roads: [...world.roads.blocks.values()].map(({ bx, bz }) => ({ bx, bz })),
    buildings, trees,
  };
}

// Construct a detached world. Never emit gameplay events or partially apply a bad save.
function restore(data, bus) {
  check(data.schemaVersion === 2);
  const state = createState();
  const world = new World(state, bus);
  const { grid, roads, plants } = world;
  for (const key of ['money', 'deforestationPollution', 'bonusPowerSupply', 'health', 'happiness']) {
    check(Number.isFinite(data[key]) && data[key] >= 0);
    if (key === 'health' || key === 'happiness') {
      check(data[key] <= 100);
      state.metrics[key] = data[key];
    } else state[key] = data[key];
  }
  // Saves made before the waste system have no backlog; start them clean.
  if (data.wasteBacklog !== undefined) {
    check(Number.isFinite(data.wasteBacklog) && data.wasteBacklog >= 0);
    state.wasteBacklog = data.wasteBacklog;
  }
  for (const key of ['level', 'xp', 'tick', 'grantReadyTick', 'smallItemXp']) {
    check(Number.isSafeInteger(data[key]) && data[key] >= 0);
    state[key] = data[key];
  }
  // Saves made before the city clock restart it at Day 1 00:00 from their tick. No offline earnings.
  state.clockOriginTick = state.tick;
  if (data.clock !== undefined) {
    const { tickMs, originTick } = data.clock ?? {};
    check(Number.isFinite(tickMs) && tickMs >= 0 && tickMs < TICK_MS);
    check(Number.isSafeInteger(originTick) && originTick >= 0 && originTick <= state.tick);
    state.tickMs = tickMs;
    state.clockOriginTick = originTick;
  }
  // Pause and speed are kept (T3-2). Older saves resume at 1x.
  if (data.speed !== undefined) {
    check([0, 1, 2].includes(data.speed));
    state.speed = data.speed;
  }
  // Saves without (valid) accounts start reporting on Day 1 at 00:00 with the restored cash.
  state.accounts = loadAccounts(data.accounts, cityTime(state));
  if (!state.accounts) {
    state.clockOriginTick = state.tick;
    state.tickMs = 0;
    state.accounts = createAccounts(state.money, state.wasteBacklog);
  }
  // Saves made before milestones have none reached. Unknown ids are dropped; loading never celebrates.
  if (data.milestones !== undefined) {
    check(data.milestones !== null && typeof data.milestones === 'object' && !Array.isArray(data.milestones));
    for (const [id, tick] of Object.entries(data.milestones)) {
      // Gus-Update saves stored the growth XP flags here as booleans: they move to xpMilestones
      // (restoreGrowth). A legacy first home counts as reached quietly, without a celebration.
      if (typeof tick === 'boolean') {
        if (id === 'firstHome' && tick) state.milestones.firstHome = state.tick;
        continue;
      }
      check(Number.isSafeInteger(tick) && tick >= 0 && tick <= state.tick);
      if (isMilestoneId(id)) state.milestones[id] = tick;
    }
  }
  // Keep the same fraction of the current level without replaying level rewards.
  check(data.xpScale === undefined || data.xpScale === XP_SCALE);
  if (data.xpScale === undefined) state.xp *= XP_SCALE;
  state.nextLevelXp = nextLevelXp(state.level);
  check(state.level >= 1 && state.xp < state.nextLevelXp && state.smallItemXp <= SMALL_ITEM_XP_CAP);
  const flags = data.unlockedPlants;
  check(Array.isArray(flags) && flags.length === PLANT_COUNT && flags.every((v) => typeof v === 'boolean'));
  for (let i = 0; i < PLANT_COUNT; i++) {
    for (const idx of plants.purchasable()) if (flags[idx]) state.plants[idx] = true;
  }
  check(state.plants.every((open, idx) => open === flags[idx]));

  check(Array.isArray(data.roads) && Array.isArray(data.buildings) && Array.isArray(data.trees));
  grid.clearOccupancy();
  roads.blocks.clear();
  for (const { bx, bz } of data.roads) {
    check(Number.isInteger(bx) && Number.isInteger(bz) && roads.inLattice(bx, bz));
    check(plants.isCellUnlocked(bx * ROAD_SIZE, bz * ROAD_SIZE) && !roads.has(bx, bz));
    const at = (x) => bz === MAIN_ROAD_BZ && bx === x;
    roads.attach(bx, bz, at(MAIN_ROAD_BX_START) ? 'entrance' : at(MAIN_ROAD_BX_END) ? 'exit' : null);
  }
  check(roads.has(MAIN_ROAD_BX_END, MAIN_ROAD_BZ) && roads.isConnected());

  for (const group of [data.buildings, data.trees]) {
    for (const record of group) {
      const { type, id, ax, az, baseAx, baseAz, rotIndex, wild = false } = record;
      const def = BUILDING_BY_ID[type];
      check(def?.id === type && !def.isRoad && !!def.isTree === (group === data.trees));
      check(typeof wild === 'boolean' && (!wild || def.isTree));
      check([id, ax, az, baseAx, baseAz, rotIndex].every(Number.isSafeInteger));
      check(id > 0 && id < 2147483647 && !world.buildings.has(id) && rotIndex >= 0 && rotIndex <= 3);
      const { fw, fd } = world.footprint(def, rotIndex);
      check(grid.inBounds(ax, az) && grid.inBounds(ax + fw - 1, az + fd - 1));
      check(grid.rectEvery(ax, az, fw, fd, (i) => !grid.occ[i] && !grid.river[i]));
      // Older saves may hold buildings that face away from the road. Load them; they show as
      // inactive with a "press R" hint until the player turns them toward a road.
      if (!wild) check(world.validate(def, ax, az, rotIndex, id, { anyFacing: true }).ok);
      const b = world.insert(def, ax, az, rotIndex, { id, wild });
      const limit = def.w === def.d ? 0 : 2;
      check(Math.abs(b.baseAx - baseAx) <= limit && Math.abs(b.baseAz - baseAz) <= limit);
      Object.assign(b, { baseAx, baseAz });
    }
  }
  // Crossing and signal choices are additive: older saves get the defaults once at start.
  if (data.roadControls !== undefined) world.roadControls.load(data.roadControls);
  restoreGrowth(data, world);
  const peak = data.peakPopulation ?? 0;
  check(Number.isSafeInteger(peak) && peak >= 0);
  state.peakPopulation = Math.max(state.residents, Math.min(peak, POPULATION_CAP));
  state.completed = data.completed === true && state.peakPopulation === POPULATION_CAP;
  return world;
}

// Occupants and fractional progress (GDD p.06). A save from before the trial counted every
// active bed as occupied: keep those homes full and mark the XP milestones reached, so no XP is retroactive.
function restoreGrowth(data, world) {
  const { state } = world;
  world.refreshStatus();
  const homes = world.list().filter((b) => b.active && BUILDING_BY_ID[b.defId].category === 'residential');
  const capacity = Math.min(POPULATION_CAP, homes.reduce((t, b) => t + BUILDING_BY_ID[b.defId].stats.pop, 0));
  if (data.residents === undefined) {
    state.growth = true;
    state.residents = capacity;
    state.xpMilestones = {
      firstHome: capacity > 0,
      firstSales: world.list().some((b) => b.active && ['commercial', 'industrial'].includes(BUILDING_BY_ID[b.defId].category)),
    };
    return;
  }
  check(typeof data.growth === 'boolean');
  check(Number.isSafeInteger(data.residents) && data.residents >= 0);
  check(Number.isFinite(data.arrivalProgress) && data.arrivalProgress >= 0 && data.arrivalProgress < 1);
  // Integrated saves use xpMilestones; Gus-Update saves kept the same flags under `milestones`.
  const m = data.xpMilestones ?? data.milestones;
  check(m && typeof m.firstHome === 'boolean' && typeof m.firstSales === 'boolean');
  state.growth = data.growth;
  state.residents = Math.min(data.residents, capacity);
  state.arrivalProgress = data.arrivalProgress;
  state.xpMilestones = { firstHome: m.firstHome, firstSales: m.firstSales };
}

export class SaveManager {
  constructor(storage) {
    this.storage = storage;
    this.timer = null;
  }

  clear() {
    clearTimeout(this.timer);
    this.timer = null;
    try { this.storage?.removeItem(SAVE_KEY); } catch { /* storage disabled */ }
  }

  boot(bus, url, replaceUrl) {
    const params = url.searchParams;
    let world;
    if (params.get('cmd') === 'clear') {
      this.clear();
      params.delete('cmd');
      replaceUrl?.(url.href);
    } else {
      try {
        const raw = this.storage?.getItem(SAVE_KEY);
        if (raw) world = restore(JSON.parse(raw), bus);
      } catch { /* invalid or inaccessible storage starts a fresh city */ }
    }

    const noTrees = params.get('notrees') === '1';
    const fresh = !world;
    if (fresh) {
      world = new World(createState({ growth: true }), bus);
      if (!noTrees) world.trees.scatter();
    }
    const { state, plants } = world;
    const override = (key, apply) => {
      const value = params.get(key)?.trim();
      if (value && Number.isFinite(Number(value))) apply(Number(value));
    };
    // URL overrides apply once, then leave the URL like cmd=clear, so a reload never re-applies them (T2-5).
    const OVERRIDES = ['money', 'energy', 'level', 'growth', 'unlock', 'get'];
    const used = OVERRIDES.filter((key) => params.has(key));
    // A fresh city opens its accounts with the overridden cash; a saved one records the change.
    override('money', (n) => {
      if (fresh) state.money = Math.max(0, n);
      else addCash(state, 'adjustments', Math.max(0, n) - state.money);
    });
    override('energy', (n) => { state.bonusPowerSupply = Math.max(0, n); });
    override('level', (n) => {
      state.level = Math.max(1, Math.floor(n));
      state.nextLevelXp = nextLevelXp(state.level);
      state.xp = Math.min(state.xp, state.nextLevelXp - 1);
    });
    // growth=0 compares against the baseline that fills homes at once; growth=1 turns the trial on
    override('growth', (n) => { state.growth = n !== 0; });
    override('unlock', (n) => {
      if (!Number.isInteger(n) || n < 1 || n > PLANT_COUNT) return;
      while (plants.unlockedCount() < n) state.plants[plants.purchasable()[0]] = true;
    });
    if (fresh) state.accounts = createAccounts(state.money, state.wasteBacklog);
    const grant = parseGrant(params.get('get'));
    this.granted = grant && Number.isFinite(state.money + grant.money);
    if (this.granted) {
      addCash(state, 'sandbox', grant.money);
      state.bonusPowerSupply += grant.power;
    }
    if (used.length) {
      for (const key of used) params.delete(key);
      replaceUrl?.(url.href);
    }
    return { world, noTrees, fresh };
  }

  watch(game) {
    this.game = game;
    if (this.granted) this.flush(true);
    game.bus.on('state:changed', () => {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.flush(), 300);
    });
    game.bus.on('reset', () => this.clear());
  }

  // force: also save when nothing is pending, so hiding the page keeps the time inside the tick.
  flush(force = false) {
    if (this.timer === null && !(force && this.game)) return;
    clearTimeout(this.timer);
    this.timer = null;
    try {
      this.storage?.setItem(SAVE_KEY, JSON.stringify(snapshot(this.game)));
    } catch {
      if (!this.warned) this.game.toast('บันทึกไม่ได้ กรุณาตรวจสอบพื้นที่จัดเก็บของเบราว์เซอร์', 'warn');
      this.warned = true;
    }
  }
}
