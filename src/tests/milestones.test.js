import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/EventBus.js';
import { Game } from '../core/Game.js';
import { emptyMetrics } from '../core/GameState.js';
import { evaluateMilestones, milestoneMet } from '../core/MilestoneSystem.js';
import { SAVE_KEY, SaveManager } from '../core/SaveManager.js';
import { BUILDING_BY_ID as defs } from '../data/buildings.js';

function memory() {
  return {
    getItem(key) { return this[key]; },
    setItem(key, value) { this[key] = value; },
    removeItem(key) { delete this[key]; },
  };
}

function boot(query = '?notrees=1&growth=0', storage = memory()) {
  const bus = new EventBus();
  const saves = new SaveManager(storage);
  const reached = [];
  bus.on('milestone:reached', (e) => reached.push(e.id));
  const url = new URL('https://example.org/LarpYaso/' + query);
  const game = new Game(bus, saves.boot(bus, url));
  game.start();
  saves.watch(game);
  return { bus, game, world: game.world, state: game.state, saves, storage, reached };
}

// Gus-Update rules: the front (+Z) must face the road (north of z = 100), and growth=0 fills
// homes at once so these tests read the milestone rules rather than the arrival pace.
const FACE_ROAD = 2;
const metrics = (over) => ({ ...emptyMetrics(), ...over });
const thriving = { population: 100, demand: 40, supply: 40, health: 80, happiness: 80, pollution: 20 };

test('first home needs residents and powered city needs demand met by supply', () => {
  assert.equal(milestoneMet('firstHome', metrics({ population: 0 })), false);
  assert.equal(milestoneMet('firstHome', metrics({ population: 5 })), true);
  assert.equal(milestoneMet('powered', metrics({ demand: 0, supply: 30 })), false);
  assert.equal(milestoneMet('powered', metrics({ demand: 31, supply: 30 })), false);
  assert.equal(milestoneMet('powered', metrics({ demand: 30, supply: 30 })), true);
});

test('healthy community needs residents and rounded health and happiness of at least 80', () => {
  assert.equal(milestoneMet('healthy', metrics({ population: 0, health: 100, happiness: 100 })), false);
  assert.equal(milestoneMet('healthy', metrics({ population: 5, health: 79.5, happiness: 80 })), true);
  assert.equal(milestoneMet('healthy', metrics({ population: 5, health: 79.4, happiness: 80 })), false);
  assert.equal(milestoneMet('healthy', metrics({ population: 5, health: 90, happiness: 79 })), false);
});

test('sustainable city checks population, power, scores and rounded pollution', () => {
  assert.equal(milestoneMet('sustainable', metrics(thriving)), true);
  assert.equal(milestoneMet('sustainable', metrics({ ...thriving, pollution: 20.4 })), true);
  for (const bad of [{ population: 99 }, { supply: 39 }, { health: 79 }, { happiness: 79 }, { pollution: 20.5 }]) {
    assert.equal(milestoneMet('sustainable', metrics({ ...thriving, ...bad })), false, JSON.stringify(bad));
  }
});

test('milestones are recorded once with their tick and never revoked', () => {
  const state = { tick: 3, milestones: {} };
  assert.deepEqual(evaluateMilestones(state, metrics(thriving)), ['firstHome', 'powered', 'healthy', 'sustainable']);
  assert.deepEqual(state.milestones, { firstHome: 3, powered: 3, healthy: 3, sustainable: 3 });
  state.tick = 4;
  assert.deepEqual(evaluateMilestones(state, metrics({ population: 0, pollution: 90 })), []);
  assert.deepEqual(evaluateMilestones(state, metrics(thriving)), []);
  assert.equal(state.milestones.firstHome, 3);
});

test('ticks celebrate first home and powered city once, without money or XP', () => {
  const { game, world, state, reached } = boot('?notrees=1&growth=0');
  assert.ok(world.place(defs.house_small, 110, 100, FACE_ROAD).ok);
  // Placement alone does not celebrate: milestones read the completed tick (GDD p.06 step 5).
  assert.deepEqual(reached, []);
  game.sim.tick();
  assert.deepEqual(reached, ['firstHome']);
  assert.ok(world.place(defs.wind, 116, 100, FACE_ROAD).ok);
  const money = state.money;
  const xp = state.xp;
  game.sim.tick();
  // With power the lone house is also healthy (health 100, happiness 80), so both fire on this tick.
  assert.deepEqual(reached, ['firstHome', 'powered', 'healthy']);
  // Same tick income, XP and upkeep as without milestones: the reward is only the celebration.
  assert.equal(state.money, money + state.metrics.net);
  assert.equal(state.xp, xp + Math.max(5, Math.floor(state.metrics.income * 0.15)));
  for (let i = 0; i < 4; i++) game.sim.tick();
  assert.deepEqual(reached, ['firstHome', 'powered', 'healthy']);
  assert.deepEqual(state.milestones, { firstHome: 1, powered: 2, healthy: 2 });
});

test('reached milestones survive demolition, save and load without re-celebrating', () => {
  const first = boot('?notrees=1&growth=0');
  const home = first.world.place(defs.house_small, 110, 100, FACE_ROAD).building;
  first.game.sim.tick();
  assert.ok(first.world.demolish({ kind: 'building', id: home.id }).ok);
  first.game.sim.tick();
  assert.deepEqual(first.state.milestones, { firstHome: 1 });
  first.saves.flush();
  assert.deepEqual(JSON.parse(first.storage[SAVE_KEY]).milestones, { firstHome: 1 });

  const second = boot('?notrees=1&growth=0', first.storage);
  assert.deepEqual(second.state.milestones, { firstHome: 1 });
  assert.ok(second.world.place(defs.house_small, 110, 100, FACE_ROAD).ok);
  second.game.sim.tick();
  assert.deepEqual(second.reached, []);
});

test('old saves load with no milestones; bad entries are rejected and unknown ids dropped', () => {
  const first = boot('?notrees=1&growth=0');
  first.game.sim.tick();
  first.saves.flush();
  const data = JSON.parse(first.storage[SAVE_KEY]);
  delete data.milestones;
  first.storage[SAVE_KEY] = JSON.stringify(data);
  const old = boot('?notrees=1&growth=0', first.storage);
  assert.deepEqual(old.state.milestones, {});
  assert.equal(old.state.tick, 1);
  assert.deepEqual(old.reached, []);

  first.storage[SAVE_KEY] = JSON.stringify({ ...data, milestones: { firstHome: 1, retired: 0 } });
  assert.deepEqual(boot('?notrees=1&growth=0', first.storage).state.milestones, { firstHome: 1 });
  first.storage[SAVE_KEY] = JSON.stringify({ ...data, milestones: { firstHome: 99 } });
  const rejected = boot('?notrees=1&growth=0', first.storage);
  assert.equal(rejected.state.tick, 0, 'a milestone from a future tick starts a fresh city');
});

test('reset and cmd=clear clear milestones', () => {
  const run = boot('?notrees=1&growth=0');
  run.world.place(defs.house_small, 110, 100, FACE_ROAD);
  run.game.sim.tick();
  run.saves.flush();
  assert.deepEqual(Object.keys(boot('?notrees=1&growth=0', run.storage).state.milestones), ['firstHome']);
  assert.deepEqual(boot('?cmd=clear&notrees=1&growth=0', run.storage).state.milestones, {});

  run.game.reset();
  assert.deepEqual(run.state.milestones, {});
  run.world.place(defs.house_small, 110, 100, FACE_ROAD);
  run.game.sim.tick();
  assert.deepEqual(run.reached, ['firstHome', 'firstHome']);
});

test('construction keeps working while a milestone celebration is showing', () => {
  const { bus, game, world, reached } = boot('?notrees=1&growth=0');
  let celebrating = false;
  bus.on('milestone:reached', () => { celebrating = true; });
  game.state.rotation = FACE_ROAD;
  game.placeBuilding(defs.house_small, 110, 100);
  game.sim.tick();
  assert.ok(celebrating);
  assert.deepEqual(reached, ['firstHome']);
  // Nothing pauses or locks the tool while the banner is up.
  assert.equal(game.state.speed, 1);
  assert.ok(game.placeBuilding(defs.wind, 116, 100).ok);
  game.setTool('build', 'house_small');
  assert.equal(game.state.tool.type, 'build');
  game.state.rotation = FACE_ROAD;
  assert.ok(game.placeBuilding(defs.house_small, 122, 100).ok);
});
