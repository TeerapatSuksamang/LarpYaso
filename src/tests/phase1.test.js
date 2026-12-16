import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextLevelXp } from '../config/constants.js';
import { EventBus } from '../core/EventBus.js';
import { Game } from '../core/Game.js';
import { BUILDINGS, BUILDING_BY_ID as defs } from '../data/buildings.js';
import { AssetManager } from '../render/AssetManager.js';

function city() {
  const game = new Game(new EventBus(), { noTrees: true });
  game.state.level = 6;
  game.state.nextLevelXp = nextLevelXp(game.state.level);
  game.start();
  return game;
}

function place(world, id, x, z, rot = 0) {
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
  const b = place(world, 'house_small', 108, 102);
  assert.equal(world.demolish(road).ok, false);
  assert.equal(world.demolish({ kind: 'building', id: b.id }).refund, 150);
  assert.equal(world.demolish(road).refund, 7.5);
  assert.equal(state.money, 4947.5);
});

test('dam needs a bank and a road on initial placement and relocation', () => {
  const { world } = city();
  assert.match(world.validate(defs.hydro, 108, 100, 0).reason, /แม่น้ำ/);
  assert.match(world.validate(defs.hydro, 108, 120, 0).reason, /ถนน/);
  for (let bz = 25; bz <= 30; bz++) assert.ok(world.placeRoad(26, bz).ok);
  const dam = place(world, 'hydro', 108, 120);
  assert.ok(dam.active);
  assert.ok(world.rotate(dam.id).ok);
  assert.ok(dam.connected && dam.riverOk);
  assert.ok(world.rotate(dam.id).ok);
  world.beginMove(dam.id);
  assert.equal(world.finishMove(108, 100, 0).ok, false);
  world.cancelMove();
  assert.equal(world.entityAt(108, 120).id, dam.id);
});

for (const id of ['house_medium', 'house_large', 'factory_chem', 'mall']) {
  test(id + ' preserves every occupied cell over four turns from either orientation', () => {
    for (const start of [0, 1]) {
      const { world } = city();
      const { w, d } = defs[id];
      // The 8×6 needs an inside corner to touch a road in both orientations.
      if (w === 8) assert.ok(world.placeRoad(26, 25).ok);
      const ax = 108;
      const az = w === 8 ? 101 : 96 - d;
      const expected = (rot) => rot % 2 ? [ax + (w === 8 ? 1 : 0), az - 1, d, w] : [ax, az, w, d];
      const [x, z] = expected(start);
      const b = place(world, id, x, z, start);
      const original = world.grid.occ.slice();
      for (let i = 1; i <= 4; i++) {
        const result = world.rotate(b.id);
        assert.ok(result.ok, result.reason);
        assert.deepEqual([b.baseAx, b.baseAz, b.rot], [ax, az, (start + i) % 4]);
        assert.deepEqual([b.x0, b.z0, b.fw, b.fd], expected(start + i));
      }
      assert.deepEqual(world.grid.occ, original);
    }
  });
}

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
  const b = place(world, 'house_medium', 110, 91, 1);
  const before = { ...b };
  const grid = world.grid.occ.slice();
  const select = () => game.select({ kind: 'building', id: b.id });
  select();
  game.bus.emit('cmd:move');
  assert.equal(world.entityAt(110, 91), null);
  assert.equal(state.metrics.population, 15);
  game.rotateAction();
  assert.equal(game.finishMove(110, 110).ok, false);
  game.setTool('select');
  assert.deepEqual(b, before);
  assert.deepEqual(world.grid.occ, grid);
  state.money = 0;
  select();
  game.moveSelected();
  assert.ok(game.finishMove(111, 91).ok);
  assert.equal(state.money, 0);
  assert.deepEqual([b.baseAx, b.baseAz, b.rot], [111, 92, 1]);
  assert.equal(world.entityAt(110, 91), null);
  assert.equal(world.entityAt(114, 91).id, b.id);
  assert.ok(world.rotate(b.id).ok);
  assert.equal(b.z0, 92);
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
  assert.deepEqual(state.metrics.breakdown, { tax: 10, commerce: 0, industry: 0, recycling: 0 });
  game.update(9999);
  assert.equal(state.tick, 0);
  game.update(1);
  assert.equal(state.money, 3710);
  place(world, 'wind', 96, 100);
  game.setSpeed(0);
  game.update(10000);
  assert.equal(state.tick, 1);
  game.setSpeed(2);
  game.update(5000);
  assert.equal(state.tick, 2);
  assert.deepEqual(state.metrics.breakdown, { tax: 10, commerce: 30, industry: 82.5, recycling: 0 });
  assert.equal(state.money, 3227.5);
  place(world, 'mall', 104, 100);
  const { powerRatio, workerRatio, customerRatio, breakdown } = state.metrics;
  assert.deepEqual([powerRatio, workerRatio, customerRatio], [30 / 33, 0.5, 0.1]);
  assert.equal(breakdown.tax, 10);
  // Health is 90 after two ticks. Happiness 80 + 0.4×(90−100) − 20×(1 − 30/33) rounds to 74, so stores earn ×0.85.
  assert.equal(state.metrics.happiness, 74);
  assert.equal(breakdown.commerce, 260 * 0.1 * 0.85 * powerRatio);
  assert.equal(breakdown.industry, 150 * 0.5 * 1.1 * powerRatio);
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
  state.money = 1000;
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
