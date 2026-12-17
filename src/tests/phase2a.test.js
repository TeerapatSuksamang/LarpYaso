import test from 'node:test';
import * as THREE from 'three';
import { RoadRenderer } from '../render/RoadRenderer.js';
import { Y, overlayMaterial } from '../render/Surfaces.js';
import assert from 'node:assert/strict';
import { EventBus } from '../core/EventBus.js';
import { Game } from '../core/Game.js';
import { SAVE_KEY, SaveManager } from '../core/SaveManager.js';
import { BUILDINGS, BUILDING_BY_ID as defs } from '../data/buildings.js';
import { nextLevelXp, VEHICLES } from '../config/constants.js';

function memory() {
  return {
    getItem(key) { return this[key]; },
    setItem(key, value) { this[key] = value; },
    removeItem(key) { delete this[key]; },
  };
}

function boot(query = '?notrees=1', storage = memory()) {
  const bus = new EventBus();
  const saves = new SaveManager(storage);
  const levels = [];
  bus.on('level:up', (event) => levels.push(event));
  let replaced;
  const url = new URL('https://example.org/LarpYaso/' + query);
  // These tests cover the baseline (every active bed occupied); npc/growth tests cover the GDD p.06 trial.
  const options = saves.boot(bus, url, (href) => { replaced = href; });
  const game = new Game(bus, { ...options, growth: query.includes('growth') ? undefined : false });
  game.start();
  saves.watch(game);
  return { game, world: game.world, state: game.state, saves, storage, levels, replaced };
}

// Lots below the starter road use rotation 2 so the front (model +Z) faces north onto it.
function place(world, type, x, z, rot = 2) {
  const result = world.place(defs[type], x, z, rot);
  assert.ok(result.ok, result.reason);
  return result.building;
}

test('nudge is minimal, respects a planted tree, and returns to the original anchor', () => {
  const { world, state } = boot('?level=2&notrees=1');
  state.peakPopulation = 100;
  // Road corner: the front may face the starter road (north, rot 2) or a road column (west, rot 3).
  for (const bz of [25, 26]) assert.ok(world.placeRoad(26, bz).ok);
  const b = place(world, 'house_medium', 108, 100);
  const xp = state.xp;
  for (const [rot, x0, z0] of [[3, 108, 100], [2, 108, 100]]) {
    assert.ok(world.rotate(b.id).ok);
    // rot 3 starts at the canonical (108, 99) on the road and nudges one cell south.
    assert.deepEqual([b.rot, b.x0, b.z0], [rot, x0, z0]);
    assert.deepEqual([b.baseAx, b.baseAz], [108, 100]);
  }
  assert.equal(state.xp, xp);
  // A planted tree in the west-facing footprint blocks that turn, so R refuses atomically.
  place(world, 'single_tree', 110, 104, 0);
  const before = { ...b };
  assert.equal(world.rotate(b.id).ok, false);
  assert.deepEqual(b, before);
});

test('forests use empty, buffered grass in each Plant and persist independently of notrees', () => {
  const { world, state, game, storage, saves } = boot('');
  const counts = Array(9).fill(0);
  for (const b of world.buildings.values()) {
    assert.ok(b.wild && !b.active);
    counts[world.plants.plantOfCell(b.x0, b.z0)]++;
    assert.ok(world.grid.rectEvery(b.x0, b.z0, b.fw, b.fd,
      (i, x, z) => world.grid.occ[i] === b.id && !world.grid.river[i] &&
        (x < 70 || x >= 170 || z < 86 || z >= 110)));
  }
  counts.forEach((n, i) => assert.ok(i === 4 ? n >= 8 && n <= 10 : n >= 16 && n <= 22));
  assert.equal(state.metrics.happiness, 80);
  game.sim.tick();
  saves.flush();
  assert.deepEqual(boot('?notrees=1', storage).world.grid.occ, world.grid.occ);
});

test('wild clearing checks funds and ownership, charges once, planted trees heal and move freely', () => {
  const { world, state, game } = boot();
  const wild = world.insert(defs.single_tree, 104, 100, 0, { wild: true });
  const grove = world.insert(defs.tree_grove, 110, 110, 0, { wild: true });
  world.insert(defs.single_tree, 20, 20, 0, { wild: true });
  world.afterChange();
  assert.equal(world.placeRoad(26, 25).ok, false);
  assert.equal(world.place(defs.house_small, 104, 100, 0).ok, false);
  assert.equal(world.beginMove(wild.id).ok, false);
  assert.equal(world.demolish(world.entityAt(20, 20)).ok, false);
  state.money = 24;
  assert.equal(world.demolish(world.entityAt(104, 100)).ok, false);
  state.money = 500;
  game.select(world.entityAt(104, 100));
  assert.equal(world.describe(state.selected).chopCost, 25);
  game.bus.emit('cmd:demolishSelected');
  assert.deepEqual([state.money, state.metrics.pollution], [475, 0.5]);
  const planted = place(world, 'single_tree', 114, 115);
  assert.ok(planted.active && !planted.connected);
  world.beginMove(planted.id);
  assert.equal(world.finishMove(111, 111, 0).ok, false);
  assert.ok(world.finishMove(120, 115, 0).ok);
  assert.equal(game.demolishEntity(world.entityAt(grove.x0, grove.z0)).chopCost, 60);
  assert.deepEqual([state.money, state.deforestationPollution, state.metrics.pollution], [365, 2, 1]);
  place(world, 'tree_grove', 110, 110);
  assert.deepEqual([state.metrics.pollution, state.metrics.happiness], [0, 83]);
  assert.equal(world.demolish(world.entityAt(120, 115)).refund, 37.5);
  assert.equal(state.deforestationPollution, 2);
});

test('catalogue gates, cumulative rewards, placement cap and Plant XP', () => {
  const { game, world, state, levels } = boot();
  assert.equal(BUILDINGS.length, 22);
  assert.equal(BUILDINGS.filter(d => d.unlockPopulation === 0).length, 8);
  assert.deepEqual(VEHICLES.map((v) => v.unlockLevel), [1,1,2,3,4,5,6,6]);
  assert.equal(world.place(defs.house_medium, 110, 100, 0).ok, false);
  assert.equal(state.xp, 0);
  for (let i = 0; i < 8; i++) {
    place(world, 'single_tree', 113, 113);
    world.demolish(world.entityAt(113, 113));
  }
  assert.equal(state.xp, 10);
  place(world, 'house_small', 100, 100);
  assert.equal(state.xp, 16);
  game.unlockPlant(1);
  assert.equal(state.xp, 66);
  const before = state.money;
  game.sim.gainXp(415);
  assert.deepEqual(levels, [{ level: 2, bonus: 200 }, { level: 3, bonus: 300 }]);
  assert.deepEqual([state.money, state.level, state.xp, state.nextLevelXp], [before + 500, 3, 11, nextLevelXp(3)]);
  state.peakPopulation = 60;
  place(world, 'hospital', 110, 100);
  assert.equal(world.validate(defs.oil, 120, 100, 0).ok, false);
});

// School was removed with GDD decision D5, so tick XP is 15% of gross income with no multiplier.
test('economy event uses gross revenue, with minimum tick XP', () => {
  const { game, state, world } = boot('?notrees=1&level=4');
  state.peakPopulation = 100;
  const ticks = [];
  game.bus.on('economy:tick', (e) => ticks.push(e));
  game.update(10000);
  assert.equal(state.xp, 5);
  place(world, 'police', 100, 100);
  place(world, 'house_large', 105, 100);
  const xp = state.xp;
  game.update(10000);
  assert.equal(state.xp - xp, 5);
  assert.deepEqual(ticks.at(-1), { income: 15, net: 0, xp: 5 });
});

test('save preserves committed nudge, trees, roads, grants and health without replaying rewards', () => {
  const { game, state, world, saves, storage } = boot('?notrees=1&level=3&energy=7');
  state.peakPopulation = 100;
  assert.ok(world.placeRoad(26, 25).ok);
  const b = place(world, 'house_medium', 108, 100);
  assert.ok(world.rotate(b.id).ok); // west-facing, nudged
  world.placeRoad(22, 25);
  place(world, 'tree_grove', 104, 115);
  state.deforestationPollution = 4.5;
  state.grantReadyTick = 3;
  state.metrics.health = 60;
  game.sim.tick();
  const committed = world.grid.occ.slice();
  world.beginMove(b.id);
  saves.flush();
  assert.equal(JSON.parse(storage[SAVE_KEY]).schemaVersion, 2);
  const restored = boot('', storage);
  assert.deepEqual(restored.levels, []);
  assert.deepEqual(restored.world.grid.occ, committed);
  assert.deepEqual(restored.state.metrics, state.metrics);
  for (const key of ['money','level','xp','tick','grantReadyTick','deforestationPollution','bonusPowerSupply']) {
    assert.equal(restored.state[key], state[key]);
  }
  assert.ok(restored.world.rotate(b.id).ok);
  assert.equal(restored.world.buildings.get(b.id).z0, 100);
  restored.saves.flush();
  const overridden = boot('?money=-50&energy=45&level=5.9&unlock=7', storage);
  const s = overridden.state;
  assert.deepEqual([s.money, s.metrics.supply, s.level, s.plants.filter(Boolean).length], [0, 45, 5, 7]);
  assert.deepEqual(overridden.levels, []);
  assert.ok(overridden.world.buildings.has(b.id));
  const fresh = boot('?cmd=clear&notrees=1&level=2&money=700#map', storage);
  state.peakPopulation = 100;
  assert.equal(storage[SAVE_KEY], undefined);
  // T2-5: numeric overrides apply once and leave the URL with cmd=clear
  assert.equal(fresh.replaced, 'https://example.org/LarpYaso/?notrees=1#map');
  assert.deepEqual([fresh.state.money, fresh.state.level, fresh.world.buildings.size], [700, 2, 0]);
});

test('saves from before the facing rule load; away-facing lots stay inactive until turned', () => {
  const { world, saves, storage } = boot('?notrees=1');
  const b = place(world, 'house_small', 110, 100);
  saves.flush();
  const data = JSON.parse(storage[SAVE_KEY]);
  data.buildings[0].rotIndex = 0; // back to the road, as older builds allowed
  storage[SAVE_KEY] = JSON.stringify(data);
  const old = boot('', storage);
  const legacy = old.world.buildings.get(b.id);
  assert.deepEqual([legacy.rot, legacy.active], [0, false]);
  assert.match(old.world.describe({ kind: 'building', id: b.id }).statusText, /ด้านหน้า.*R/);
  assert.ok(old.world.rotate(b.id).ok);
  assert.deepEqual([legacy.rot, legacy.active], [2, true]);
});

test('debounce, reset, invalid records and unavailable storage are safe', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { world, storage, game } = boot();
  place(world, 'house_small', 110, 100);
  t.mock.timers.tick(299);
  assert.equal(storage[SAVE_KEY], undefined);
  t.mock.timers.tick(1);
  const data = JSON.parse(storage[SAVE_KEY]);
  data.buildings[0].ax = -100;
  for (const bad of ['{', 'null', '{"schemaVersion":1}', JSON.stringify(data)]) {
    storage[SAVE_KEY] = bad;
    const fresh = boot('?notrees=1', storage);
    assert.equal(fresh.world.buildings.size, 0);
    assert.equal(fresh.state.money, 5000);
  }
  game.sim.tick();
  game.reset();
  t.mock.timers.tick(500);
  assert.equal(storage[SAVE_KEY], undefined);
  const denied = () => { throw new Error('unavailable'); };
  const isolated = boot('?notrees=1', { getItem: denied, setItem: denied, removeItem: denied });
  isolated.game.sim.tick();
  isolated.saves.flush();
  isolated.game.reset();
});

test('wave extrema, road surfaces and translucent highlights occupy distinct tiers', () => {
  const tiers = [Y.grass, Y.water - 0.041, Y.water + 0.041, Y.bank, Y.street, Y.marking,
    Y.marking + 0.015, Y.walk, Y.border, Y.mouth, Y.ghost, Y.frame, Y.arrow];
  for (let i = 1; i < tiers.length; i++) assert.ok(tiers[i] > tiers[i - 1]);
  assert.equal(overlayMaterial.depthWrite, false);
  assert.equal(overlayMaterial.polygonOffset, true);
  assert.equal(overlayMaterial.polygonOffsetFactor, -1);
  assert.equal(overlayMaterial.polygonOffsetUnits, -1);
});

test('street and sidewalk tops never overlap for any road neighbor combination', () => {
  const roads = { blocks: new Map([[0, { bx: 0, bz: 0 }]]) };
  const renderer = new RoadRenderer(new THREE.Scene(), { roads });
  for (let mask = 0; mask < 16; mask++) {
    roads.version = mask;
    roads.has = (x, z) => Boolean(mask & (x > 0 ? 1 : x < 0 ? 2 : z > 0 ? 4 : 8));
    renderer.sync();
    const boxes = [];
    let area = 0;
    for (const mesh of [renderer.walk, renderer.street]) {
      for (let i = 0; i < mesh.count; i++) {
        const matrix = new THREE.Matrix4();
        mesh.getMatrixAt(i, matrix);
        const m = matrix.elements;
        area += m[0] * m[10];
        for (const other of boxes) {
          const dx = Math.abs(m[12] - other[12]);
          const dz = Math.abs(m[14] - other[14]);
          assert.ok(dx + 1e-6 >= (m[0] + other[0]) / 2 || dz + 1e-6 >= (m[10] + other[10]) / 2);
        }
        boxes.push(m);
      }
    }
    assert.ok(Math.abs(area - 16) < 1e-5);
  }
});
