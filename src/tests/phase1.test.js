import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextLevelXp } from '../config/constants.js';
import { EventBus } from '../core/EventBus.js';
import { Game } from '../core/Game.js';
import { BUILDINGS, BUILDING_BY_ID as defs } from '../data/buildings.js';
import { AssetManager } from '../render/AssetManager.js';

function city() {
  const game = new Game(new EventBus(), { noTrees: true });
  game.state.peakPopulation = 500; // unlocked catalogue fixture
  game.state.level = 6;
  game.state.nextLevelXp = nextLevelXp(game.state.level);
  game.start();
  return game;
}

// Most lots sit just below the starter road (z 96–99). Rotation 2 keeps the rot-0 footprint
// and turns the front (model +Z) north, toward that road.
function place(world, id, x, z, rot = 2) {
  const result = world.place(defs[id], x, z, rot);
  assert.ok(result.ok, result.reason);
  return result.building;
}

test('road adjacency, 4×4 mouth, protected endpoints, connectivity and exact road refund', () => {
  const { world, state } = city();
  for (const def of BUILDINGS.filter((b) => !b.isRoad && b.requiresRoad !== false)) {
    assert.equal(world.place(def, 110, 110, 0).ok, false, def.id);
  }
  assert.equal(state.money, 5000);
  for (const bx of [20, 30, 39]) assert.equal(world.canDemolishRoad(bx, 24).ok, false);
  assert.ok(world.placeRoad(26, 25).ok);
  assert.equal(state.money, 4990);
  assert.equal(world.placeRoad(26, 25).ok, false);
  assert.match(world.validate(defs.house_small, 104, 104, 0).reason, /ปลายถนน/);
  const road = { kind: 'road', bx: 26, bz: 25 };
  assert.match(world.validate(defs.house_small, 108, 102, 0).reason, /ด้านหน้า/);
  const b = place(world, 'house_small', 108, 102, 3); // front faces the new road to the west
  assert.match(world.demolish(road).reason, /ด้านหน้า/);
  assert.equal(world.demolish({ kind: 'building', id: b.id }).refund, 150);
  assert.equal(world.demolish(road).refund, 7.5);
  assert.equal(state.money, 4947.5);
});

test('dam needs a bank and a road on initial placement and relocation', () => {
  const { world } = city();
  assert.match(world.validate(defs.hydro, 108, 100, 0).reason, /แม่น้ำ/);
  assert.match(world.validate(defs.hydro, 108, 120, 0).reason, /ถนน/);
  for (let bz = 25; bz <= 30; bz++) assert.ok(world.placeRoad(26, bz).ok);
  // The only lot here that touches the river also turns its front west onto the road.
  assert.match(world.validate(defs.hydro, 108, 118, 1).reason, /ด้านหน้า/);
  const dam = place(world, 'hydro', 108, 118, 3);
  assert.ok(dam.active && dam.connected && dam.riverOk);
  const before = { ...dam };
  assert.equal(world.rotate(dam.id).ok, false);
  assert.deepEqual(dam, before);
  world.beginMove(dam.id);
  assert.equal(world.finishMove(108, 100, 0).ok, false);
  world.cancelMove();
  assert.equal(world.entityAt(108, 118).id, dam.id);
});

for (const id of ['house_medium', 'house_large', 'factory_chem', 'mall']) {
  test(id + ' at a road corner turns only between road-facing sides and keeps its anchor', () => {
    const { world } = city();
    // Starter road to the north and a road column to the west: fronts may face north (2) or west (3).
    for (const bz of [25, 26, 27]) assert.ok(world.placeRoad(26, bz).ok);
    const b = place(world, id, 108, 100, 2);
    const original = world.grid.occ.slice();
    const seen = [];
    do {
      const result = world.rotate(b.id);
      assert.ok(result.ok, result.reason);
      assert.ok(b.connected, `rot ${b.rot} must face a road`);
      assert.deepEqual([b.baseAx, b.baseAz], [108, 100]);
      seen.push(b.rot);
    } while (b.rot !== 2 && seen.length < 4);
    assert.deepEqual(seen, [3, 2]);
    assert.deepEqual([b.x0, b.z0], [108, 100]);
    assert.deepEqual(world.grid.occ, original);
  });
}

test('a lone lot below the road can only face north', () => {
  const { world } = city();
  for (const rot of [0, 1, 3]) assert.match(world.validate(defs.house_medium, 110, 100, rot).reason, /ด้านหน้า|ทับถนน/);
  assert.ok(world.validate(defs.house_medium, 110, 100, 2).ok);
  // Placement preview turns the ghost toward the road on its own.
  assert.equal(world.facingPlacement(defs.house_medium, 112.5, 102, 0).rot, 2);
  assert.equal(world.facingPlacement(defs.single_tree, 112, 110, 1).rot, 1);
});

test('blocked rotation is atomic and emits Thai feedback', () => {
  const game = city();
  const b = place(game.world, 'house_medium', 110, 100);
  place(game.world, 'tree_grove', 110, 104);
  game.select({ kind: 'building', id: b.id });
  const before = { ...b };
  const grid = game.world.grid.occ.slice();
  let toast;
  game.bus.on('toast', (event) => { toast = event; });
  game.rotateAction();
  assert.match(toast.text, /หมุนไม่ได้.*ถนน/);
  assert.deepEqual(b, before);
  assert.deepEqual(game.world.grid.occ, grid);
});

test('move frees cells, cancels exactly, then allows a one-cell overlap with zero funds', () => {
  const game = city();
  const { world, state } = game;
  // Above the starter road, rotation 0 faces south onto it.
  const b = place(world, 'house_medium', 110, 92, 0);
  const before = { ...b };
  const grid = world.grid.occ.slice();
  const select = () => game.select({ kind: 'building', id: b.id });
  select();
  game.bus.emit('cmd:move');
  assert.equal(world.entityAt(110, 92), null);
  assert.equal(state.metrics.population, 15);
  game.rotateAction();
  assert.equal(game.finishMove(110, 110).ok, false);
  game.setTool('select');
  assert.deepEqual(b, before);
  assert.deepEqual(world.grid.occ, grid);
  state.money = 0;
  select();
  game.moveSelected();
  assert.ok(game.finishMove(111, 92).ok);
  assert.equal(state.money, 0);
  assert.deepEqual([b.baseAx, b.baseAz, b.rot], [111, 92, 0]);
  assert.equal(world.entityAt(110, 92), null);
  assert.equal(world.entityAt(115, 92).id, b.id);
  // No other side of this lot faces a road, so R refuses without moving it.
  assert.match(world.rotate(b.id).reason, /หมุนไม่ได้/);
  assert.deepEqual([b.x0, b.z0, b.rot], [111, 92, 0]);
});

test('tick timing, immediate population, tax without power, independent demand ratios', () => {
  const game = city();
  const { state, world } = game;
  const m = state.metrics;
  assert.deepEqual([m.health, m.happiness, m.environment, m.population, m.supply], [100, 80, 100, 0, 0]);
  assert.deepEqual([m.customerRatio, m.workerRatio, m.powerRatio], [1, 1, 1]);
  place(world, 'house_small', 80, 100);
  place(world, 'grocery', 84, 100);
  place(world, 'factory_mfg', 90, 100);
  assert.deepEqual(state.metrics.breakdown, { tax: 2.5, commerce: 0, industry: 0, recycling: 0 });
  game.update(9999);
  assert.equal(state.tick, 0);
  game.update(1);
  assert.equal(state.money, 3502.5);
  place(world, 'wind', 96, 100);
  game.setSpeed(0);
  game.update(10000);
  assert.equal(state.tick, 1);
  game.setSpeed(2);
  game.update(5000);
  assert.equal(state.tick, 2);
  assert.deepEqual(state.metrics.breakdown, { tax: 2.5, commerce: 7, industry: 28 * 0.5 * 1.1, recycling: 0 });
  assert.equal(state.money, 2974.4);
  place(world, 'mall', 104, 100);
  const { powerRatio, workerRatio, customerRatio, breakdown } = state.metrics;
  assert.deepEqual([powerRatio, workerRatio, customerRatio], [30 / 33, 0.5, 0.1]);
  assert.equal(breakdown.tax, 2.5);
  // Health is 90 after two ticks. Happiness 80 + 0.4×(90−100) − 20×(1 − 30/33) rounds to 74, so stores earn ×0.85.
  assert.equal(state.metrics.happiness, 74);
  assert.equal(breakdown.commerce, 74 * 0.1 * 0.85 * powerRatio);
  assert.equal(breakdown.industry, 28 * 0.5 * 1.1 * powerRatio);
});

test('pollution, health steps, services, upkeep, and non-negative money', () => {
  const { world, state, sim } = city();
  place(world, 'coal', 80, 100);
  place(world, 'factory_chem', 87, 100);
  place(world, 'park', 101, 100);
  place(world, 'police', 111, 100);
  place(world, 'fire', 116, 100);
  const m = state.metrics;
  assert.deepEqual([m.pollution, m.environment, m.targetHealth, m.health], [62, 38, 55, 100]);
  // 80 + 5 per park + 0.1 × safety 30, full power.
  assert.deepEqual([m.safety, m.happiness, m.upkeep], [30, 88, 75]);
  state.money = 100;
  sim.tick();
  assert.equal(state.money, 25);
  assert.equal(state.metrics.health, 95);
  sim.tick();
  assert.equal(state.money, 0);
  assert.equal(state.metrics.health, 90);
  assert.equal(state.wasteBacklog, 30);
  state.money = 1350;
  place(world, 'hospital', 121, 100);
  assert.equal(state.metrics.targetHealth, 70);
  assert.equal(state.metrics.health, 90);
  sim.tick();
  assert.equal(state.metrics.health, 85);
  assert.equal(state.metrics.healthMult, 1);
  // Backlog 68 of 100 reaches the 51–75% band: target health −5 and happiness −5.
  sim.tick();
  assert.equal(state.wasteBacklog, 68);
  assert.deepEqual([state.metrics.waste.level, state.metrics.targetHealth, state.metrics.health], [2, 65, 80]);
});

test('grant checks threshold, net profit and cooldown in the command handler', () => {
  const { bus, state, sim } = city();
  const claim = () => bus.emit('cmd:grant');
  state.money = 200;
  claim();
  assert.equal(state.money, 200);
  state.money = 199;
  state.metrics.net = 0.01;
  claim();
  assert.equal(state.money, 199);
  sim.recalc();
  claim();
  assert.equal(state.money, 699);
  state.money = 0;
  sim.tick();
  sim.tick();
  claim();
  assert.equal(state.money, 0);
  sim.tick();
  claim();
  assert.equal(state.money, 500);
});

test('missing models fall back to procedural meshes without reading GLB data', async (t) => {
  const assets = new AssetManager();
  const head = t.mock.method(globalThis, 'fetch', async () => ({ ok: false }));
  for (const def of BUILDINGS.filter((b) => !b.isRoad)) {
    assert.equal(await assets.ensure(def), null);
    const url = head.mock.calls.at(-1).arguments[0];
    assert.equal(url, './assets/models/' + def.modelPath);
    assert.equal(new URL(url, 'https://example.org/LarpYaso/').pathname, '/LarpYaso/assets/models/' + def.modelPath);
    assert.equal(assets.createModel(def).name, 'proc_' + def.id);
  }
});

test('the model probe and loader use the same subpath-safe URL', async (t) => {
  const assets = new AssetManager();
  const head = t.mock.method(globalThis, 'fetch', async () => ({ ok: true, headers: new Headers() }));
  const load = t.mock.method(assets.loader, 'loadAsync', async () => ({ scene: { traverse() {} } }));
  const def = defs.house_small;
  assert.ok(await assets.ensure({ ...def, modelPath: '/' + def.modelPath }));
  for (const mock of [head, load]) {
    assert.equal(mock.mock.calls[0].arguments[0], './assets/models/' + def.modelPath);
  }
});
