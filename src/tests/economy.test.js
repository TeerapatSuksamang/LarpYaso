// GDD v4.0 economy checks: page 16 acceptance tests 01–06 and 09, page 09 worked examples, page 07 waste cases.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/EventBus.js';
import { Game } from '../core/Game.js';
import { createState } from '../core/GameState.js';
import { Simulation } from '../core/Simulation.js';
import { processWaste } from '../core/WasteSystem.js';
import { BUILDING_BY_ID as defs, BUILDINGS, CATEGORIES } from '../data/buildings.js';

const cents = (n) => Math.round(n * 100) / 100;

// Simulation over a plain list of active buildings, without grid geometry.
function cityOf(ids, overrides = {}) {
  const state = Object.assign(createState(), overrides);
  let list = ids.map((defId, id) => ({ id, defId, active: true }));
  const world = { list: () => list };
  const sim = new Simulation(state, world, new EventBus());
  sim.recalc();
  return {
    state, sim,
    m: () => state.metrics,
    swap(from, to) {
      list = list.map((b) => (b.defId === from ? { ...b, defId: to } : b));
      sim.recalc();
    },
    ticks(n) {
      for (let i = 0; i < n; i++) sim.tick();
    },
  };
}

const BASE = ['house_medium', 'house_medium', 'grocery', 'recycling_center'];
const CITY_A = [...BASE, 'factory_chem', 'coal'];
const CITY_B = [...BASE, 'factory_chem', 'solar'];
const CITY_C = [...BASE, 'factory_green', 'solar'];

test('catalogue has 8 categories and 20 types, as listed on GDD page 05 (trees are decor on top)', () => {
  const types = BUILDINGS.filter((b) => !b.isTree);
  assert.equal(CATEGORIES.length, 8);
  assert.equal(types.length, 20);
  const count = (cat) => types.filter((b) => b.category === cat).length;
  assert.deepEqual(CATEGORIES.map((c) => count(c.id)), [3, 2, 3, 5, 1, 3, 1, 2]);
  assert.equal(defs.school, undefined);
  assert.equal(defs.factory_recycle, undefined);
});

test('01 new game: $5,000, nothing built, one tick leaves cash unchanged', () => {
  const game = new Game(new EventBus(), { noTrees: true });
  game.start();
  const { state } = game;
  assert.deepEqual([state.money, game.world.list().length, state.metrics.population], [5000, 0, 0]);
  game.sim.tick();
  assert.equal(state.money, 5000);
  assert.deepEqual([state.metrics.powerRatio, state.metrics.health, state.metrics.happiness, state.metrics.safety], [1, 100, 80, 0]);
});

test('02 build a small house and demolish it before settlement: $4,950, single refund', () => {
  const game = new Game(new EventBus(), { noTrees: true });
  game.start();
  const r = game.world.place(defs.house_small, 82, 100, 2);
  assert.ok(r.ok, r.reason);
  const entity = { kind: 'building', id: r.building.id };
  assert.equal(game.world.demolish(entity).refund, 150);
  assert.equal(game.world.demolish(entity).ok, false);
  assert.equal(game.state.money, 4950);
});

test('03 power shortage: demand 40, output 20 halves business revenue, tax unchanged', () => {
  const ids = ['house_medium', 'house_medium', 'factory_chem', 'police', 'fire'];
  const full = cityOf(ids, { bonusPowerSupply: 40 }).m();
  const half = cityOf(ids, { bonusPowerSupply: 20 }).m();
  assert.deepEqual([half.demand, half.supply, half.powerRatio], [40, 20, 0.5]);
  assert.equal(half.breakdown.industry, full.breakdown.industry / 2);
  assert.equal(half.breakdown.tax, full.breakdown.tax);
});

test('04 waste: the three page-07 cases, conservation, and zero waste gives nothing', () => {
  const both = { waste: 70, burnCap: 50, burnPower: 20, burnPollution: 25, recycleCap: 30, recycleSales: 50, recyclePollution: 2 };
  const inc = { ...both, recycleCap: 0, recycleSales: 0, recyclePollution: 0 };
  const cases = [
    [processWaste(0, both, 1000, 10), [30, 40, 0, 16, 50]],
    [processWaste(0, both, 16, 64), [15, 40, 15, 16, 25]], // (16 + 16) / 64 = 50% power
    [processWaste(0, inc, 1000, 10), [0, 50, 20, 20, 0]],
  ];
  for (const [w, expected] of cases) {
    assert.deepEqual([w.recycled, w.burned, w.left, w.burnPower, cents(w.sales)], expected);
    assert.equal(w.incoming + 0, w.burned + w.recycled + w.left);
  }
  const carried = processWaste(15, { ...both, waste: 10 }, 1000, 10);
  assert.equal(carried.available, 25);
  assert.equal(carried.available, carried.burned + carried.recycled + carried.left);
  const empty = processWaste(0, { ...both, waste: 0 }, 0, 10);
  assert.deepEqual([empty.burnPower, empty.sales, empty.pollution], [0, 0, 0]);
});

test('05 recovery: switching A to B moves health from 55 to 75 in four ticks', () => {
  const city = cityOf(CITY_A);
  city.ticks(20);
  assert.equal(city.m().health, 55);
  city.swap('coal', 'solar');
  const seen = [];
  for (let i = 0; i < 4; i++) {
    city.sim.tick();
    seen.push(city.m().health);
  }
  assert.deepEqual(seen, [60, 65, 70, 75]);
});

test('06 accounts: cities A, B and C match the page-09 worked example at steady state', () => {
  const expected = {
    A: { ids: CITY_A, cost: 4100, power: [44, 100], waste: 24, pollution: 67, health: 55, happiness: 62,
      store: 51, factory: 212.5, recycling: 40, upkeep: 65, net: 298.5 },
    B: { ids: CITY_B, cost: 4600, power: [44, 60], waste: 24, pollution: 32, health: 75, happiness: 70,
      store: 51, factory: 250, recycling: 40, upkeep: 33, net: 368 },
    C: { ids: CITY_C, cost: 4800, power: [34, 60], waste: 11, pollution: 4, health: 100, happiness: 80,
      store: 60, factory: 143, recycling: 18.33, upkeep: 33, net: 248.33 },
  };
  for (const [name, e] of Object.entries(expected)) {
    const city = cityOf(e.ids);
    city.ticks(20);
    const m = city.m();
    const b = m.breakdown;
    assert.equal(e.ids.reduce((t, id) => t + defs[id].cost, 0), e.cost, name);
    assert.deepEqual([m.demand, m.supply], e.power, name);
    assert.deepEqual([m.waste.incoming, cents(m.waste.left)], [e.waste, 0], name);
    assert.deepEqual([Math.round(m.pollution), m.health, m.happiness], [e.pollution, e.health, e.happiness], name);
    assert.deepEqual([b.tax, cents(b.commerce), cents(b.industry), cents(b.recycling), m.upkeep],
      [60, e.store, e.factory, e.recycling, e.upkeep], name);
    assert.equal(cents(m.net), e.net, name);
  }
});

test('waste overflow: a full meter adds pollution and costs health and happiness', () => {
  const city = cityOf(['factory_chem'], { wasteBacklog: 90, bonusPowerSupply: 20 });
  const m = city.m();
  assert.equal(m.waste.meter, 100);
  assert.equal(m.waste.level, 3);
  assert.equal(m.pollution, 40); // chemical 30 + overflow 10
  assert.equal(m.targetHealth, 65); // band 75 − 10
  assert.equal(m.happiness, 70);
});

test('incinerator power counts toward the power ratio; idle facilities still pay upkeep', () => {
  const idle = cityOf(['incinerator', 'recycling_center']).m();
  assert.deepEqual([idle.burnPower, idle.breakdown.recycling, idle.upkeep, idle.powerRatio], [0, 0, 40, 0]);
  const fed = cityOf(['factory_chem', 'incinerator'], { wasteBacklog: 35 }).m();
  assert.deepEqual([fed.waste.burned, fed.burnPower, fed.supply], [50, 20, 20]);
  assert.equal(fed.pollution, 30 + 25);
});

test('09 pause freezes cash and the waste backlog', () => {
  const game = new Game(new EventBus(), { noTrees: true });
  game.start();
  assert.ok(game.world.place(defs.house_small, 82, 100, 2).ok); // level 1 building
  game.setSpeed(0);
  const before = [game.state.money, game.state.wasteBacklog, game.state.tick];
  game.update(60000);
  assert.deepEqual([game.state.money, game.state.wasteBacklog, game.state.tick], before);
  game.setSpeed(1);
  game.update(10000);
  assert.equal(game.state.wasteBacklog, 1);
});
