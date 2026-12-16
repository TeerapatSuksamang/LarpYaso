import {
  MAIN_ROAD_BX_START, MAIN_ROAD_BX_END, MAIN_ROAD_BZ, PLANT_COUNT,
  ROAD_SIZE, SANDBOX_MONEY, SANDBOX_POWER, SMALL_ITEM_XP_CAP, nextLevelXp,
} from '../config/constants.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { createState } from './GameState.js';
import { World } from './World.js';

export const SAVE_KEY = 'little_big_earth_save_v2';

// URL grants run after absolute overrides, without simulating construction or XP.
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
    schemaVersion: 2, money: s.money, level: s.level, xp: s.xp,
    tick: s.tick, grantReadyTick: s.grantReadyTick, smallItemXp: s.smallItemXp,
    health: s.metrics.health, happiness: s.metrics.happiness,
    deforestationPollution: s.deforestationPollution, bonusPowerSupply: s.bonusPowerSupply, wasteBacklog: s.wasteBacklog,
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
      if (!wild) check(world.validate(def, ax, az, rotIndex, id).ok);
      const b = world.insert(def, ax, az, rotIndex, { id, wild });
      const limit = def.w === def.d ? 0 : 2;
      check(Math.abs(b.baseAx - baseAx) <= limit && Math.abs(b.baseAz - baseAz) <= limit);
      Object.assign(b, { baseAx, baseAz });
    }
  }
  return world;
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
    this.granted = false;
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
    if (!world) {
      world = new World(createState(), bus);
      if (!noTrees) world.trees.scatter();
    }
    const { state, plants } = world;
    const override = (key, apply) => {
      const value = params.get(key)?.trim();
      if (value && Number.isFinite(Number(value))) apply(Number(value));
    };
    override('money', (n) => { state.money = Math.max(0, n); });
    override('energy', (n) => { state.bonusPowerSupply = Math.max(0, n); });
    override('level', (n) => {
      state.level = Math.max(1, Math.floor(n));
      state.nextLevelXp = nextLevelXp(state.level);
      state.xp = Math.min(state.xp, state.nextLevelXp - 1);
    });
    override('unlock', (n) => {
      if (!Number.isInteger(n) || n < 1 || n > PLANT_COUNT) return;
      while (plants.unlockedCount() < n) state.plants[plants.purchasable()[0]] = true;
    });
    const grant = parseGrant(params.get('get'));
    if (grant && Number.isFinite(state.money + grant.money)) {
      state.money += grant.money;
      state.bonusPowerSupply += grant.power;
      // Consume a valid grant once, even when reloading before the first tick.
      this.granted = true;
      params.delete('get');
      replaceUrl?.(url.href);
    }
    return { world, noTrees };
  }

  watch(game) {
    this.game = game;
    const scheduleSave = () => {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.flush(), 300);
    };
    game.bus.on('state:changed', scheduleSave);
    if (this.granted) scheduleSave();
    game.bus.on('reset', () => this.clear());
  }

  flush() {
    if (this.timer === null) return;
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
