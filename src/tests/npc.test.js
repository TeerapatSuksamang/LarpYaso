import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/EventBus.js';
import { Game } from '../core/Game.js';
import { npcLimits, travelMode } from '../core/NpcSystem.js';
import { BUILDING_BY_ID as defs } from '../data/buildings.js';
import { ROAD_SIZE, VEHICLES } from '../config/constants.js';
import { readdirSync } from 'node:fs';

// Residents (GDD p.10–11): representatives only, routed door to door over the road graph.

function city({ level = 6 } = {}) {
  const bus = new EventBus();
  const game = new Game(bus, { noTrees: true });
  game.start();
  game.state.peakPopulation = 500; // unlocked catalogue fixture
  game.state.level = level;
  return { bus, game, world: game.world, state: game.state, npcs: game.npcs };
}

function place(world, id, x, z, rot) {
  const r = world.place(defs[id], x, z, rot);
  assert.ok(r.ok, r.reason);
  return r.building;
}

// Run the game in 100 ms frames until fn() is true.
function runUntil(game, fn, maxMs = 120000) {
  for (let t = 0; t < maxMs; t += 100) {
    if (fn()) return true;
    game.update(100);
  }
  return fn();
}

const onRoad = (world, p) => world.roads.has(Math.floor(p.x / ROAD_SIZE), Math.floor(p.z / ROAD_SIZE));

test('draw limits follow the GDD table and never exceed the population', () => {
  assert.deepEqual(npcLimits(0), { walkers: 0, cars: 0, motos: 0 });
  assert.deepEqual(npcLimits(10), { walkers: 3, cars: 1, motos: 1 });
  assert.deepEqual(npcLimits(100), { walkers: 20, cars: 5, motos: 4 });
  assert.deepEqual(npcLimits(900), { walkers: 50, cars: 12, motos: 8 });
  assert.equal(npcLimits(30).walkers, 7);
  assert.equal(npcLimits(1).walkers, 1);
  assert.deepEqual([1, 3, 4, 7, 8, 20].map(travelMode), ['walk', 'walk', 'moto', 'moto', 'car', 'car']);
});

test('resident trips draw all unlocked car and motorcycle files once per cycle', () => {
  const { npcs, state } = city();
  npcs.limits = npcLimits(100);
  const from = { bx: 21, bz: 24, x: 86, z: 100 };
  const trip = bx => npcs.route({ child: false }, from, { bx, bz: 24, x: bx * 4 + 2, z: 100 });
  const seen = new Set();
  for (let level = 1; level <= 6; level++) {
    state.level = level;
    for (const [kind, bx] of [['car', 30], ['moto', 26]]) {
      const paths = VEHICLES.filter(v => v.kind === kind && v.unlockLevel <= level).map(v => v.modelPath);
      const first = paths.map(() => trip(bx).vehicle);
      const second = paths.map(() => trip(bx).vehicle);
      if (paths.length > 1) assert.notEqual(first.at(-1), second[0]);
      assert.deepEqual(first.sort(), paths.sort());
      assert.deepEqual(second.sort(), paths);
      first.forEach(path => seen.add(path));
    }
  }
  for (const file of readdirSync('public/assets/models/cars').filter(f => f.endsWith('.glb'))) {
    assert.ok(seen.has('cars/' + file), file);
  }
});

test('no residents appear while the population is zero', () => {
  const { game, world, npcs } = city();
  place(world, 'grocery', 110, 100, 2);
  game.update(3000);
  assert.equal(npcs.agents.length, 0);
});

test('BFS routes are shortest and doors sit on the front edge', () => {
  const { world } = city();
  const path = world.roads.path({ bx: 21, bz: 24 }, { bx: 30, bz: 24 });
  assert.equal(path.length, 10);
  assert.equal(world.roads.path({ bx: 21, bz: 24 }, { bx: 21, bz: 30 }), null);
  const house = place(world, 'house_small', 84, 100, 2); // front faces the main road to the north
  assert.deepEqual(world.doorOf(house), { x: 86.5, z: 100, bx: 21, bz: 24 });
});

test('a resident leaves home, works, shops and returns home, hidden indoors', () => {
  const { game, world, npcs } = city();
  const home = place(world, 'house_small', 84, 100, 2);
  const factory = place(world, 'factory_mfg', 96, 100, 2);
  const store = place(world, 'grocery', 110, 100, 2);
  game.update(100);
  assert.equal(npcs.agents.length, 2); // population 5 → 2 visible
  const a = npcs.agents.find((x) => !x.child) ?? npcs.agents[0];
  a.child = false;
  const seen = [];
  const log = () => {
    const key = `${a.state}:${a.at}`;
    if (seen.at(-1) !== key) seen.push(key);
    if (a.state === 'travel') {
      for (const p of a.route.points.slice(1, -1)) assert.ok(onRoad(world, p), `point ${p.x},${p.z} leaves the road`);
    }
    return seen.includes(`inside:${store.id}`) && a.state === 'home';
  };
  assert.ok(runUntil(game, log), seen.join(' → '));
  const order = [`inside:${factory.id}`, `inside:${store.id}`, `home:${home.id}`].map((k) => seen.indexOf(k, 1));
  assert.ok(order[0] > 0 && order[0] < order[1] && order[1] < seen.lastIndexOf(`home:${home.id}`), seen.join(' → '));
});

for (const mode of ['walk', 'car']) test('removing a road reroutes once by ' + mode, () => {
  const { game, world, npcs } = city();
  for (const bz of [25, 26, 27]) {
    assert.ok(world.placeRoad(36, bz).ok);
    assert.ok(world.placeRoad(37, bz).ok);
  }
  place(world, 'house_small', 84, 100, 2);
  const factory = place(world, 'factory_mfg', 138, 104, 1); // front faces x = 144 (blocks 36,26–27)
  game.update(100);
  const a = npcs.agents[0];
  a.child = false;
  npcs.limits.cars = mode === 'car' ? 1 : 0;
  a.timer = 0;
  assert.ok(runUntil(game, () => a.state === 'travel' && a.destId === factory.id));
  const bx = mode === 'car' ? 37 : 36; // Cars approach the factory on the opposite curb.
  const gap = (p) => Math.floor(p.x / ROAD_SIZE) === bx && Math.floor(p.z / ROAD_SIZE) === 25;
  assert.ok(a.route.points.some(gap));
  const vehicle = a.vehicle;
  assert.equal(a.mode, mode);
  const r = world.demolish({ kind: 'road', bx, bz: 25 });
  assert.ok(r.ok, r.reason);
  game.update(100);
  assert.equal(a.state, 'travel');
  assert.equal(a.destId, factory.id);
  assert.ok(a.route.rerouted);
  assert.equal(a.vehicle, vehicle);
  assert.ok(!a.route.points.some(gap));
  assert.ok(runUntil(game, () => a.state === 'inside' && a.at === factory.id));
});

test('a demolished destination sends the resident to another activity', () => {
  const { game, world, npcs } = city();
  place(world, 'house_small', 84, 100, 2);
  const factory = place(world, 'factory_mfg', 130, 100, 2);
  game.update(100);
  const a = npcs.agents[0];
  a.child = false;
  assert.ok(runUntil(game, () => a.state === 'travel' && a.destId === factory.id));
  assert.ok(world.demolish({ kind: 'building', id: factory.id }).ok);
  game.update(100);
  assert.notEqual(a.destId === factory.id && a.state === 'travel', true);
  assert.ok(runUntil(game, () => a.state === 'home'));
});

test('pause freezes residents and 2× moves them twice as far', () => {
  const run = (speed) => {
    const { game, world, npcs } = city();
    place(world, 'house_small', 84, 100, 2);
    place(world, 'factory_mfg', 92, 100, 2); // two blocks away: a walk at one speed
    game.update(100);
    const a = npcs.agents[0];
    a.child = false;
    a.timer = 0;
    game.update(100);
    assert.equal(a.state, 'travel');
    game.state.speed = speed;
    const done = () => {
      const p = a.route.points;
      let d = a.route.t;
      for (let i = 0; i < a.route.i; i++) d += Math.hypot(p[i + 1].x - p[i].x, p[i + 1].z - p[i].z);
      return d;
    };
    const before = done();
    game.update(1000);
    return done() - before;
  };
  assert.equal(run(0), 0);
  const one = run(1);
  assert.ok(one > 0);
  assert.ok(Math.abs(run(2) - 2 * one) < 1e-6);
});

test('visible residents never change the economy', () => {
  const income = (hide) => {
    const { game, world, state, npcs } = city();
    place(world, 'house_small', 84, 100, 2);
    place(world, 'grocery', 110, 100, 2);
    place(world, 'wind', 120, 100, 2);
    for (let t = 0; t < 10000; t += 100) {
      if (hide) npcs.agents.splice(0, 1); // halve (and more) the visible residents
      game.update(100);
    }
    return state.money;
  };
  assert.equal(income(true), income(false));
});

test('at most three bubbles; repeats wait and solved problems clear', () => {
  const { game, world, state, npcs } = city();
  place(world, 'house_large', 84, 100, 2);
  game.update(100);
  assert.ok(npcs.agents.length >= 5);
  const [a, b, c, d, e] = npcs.agents;
  const m = state.metrics;
  Object.assign(m, { health: 30, demand: 10, powerRatio: 0.5, pollution: 60 });
  m.waste.level = 2;
  assert.ok(npcs.say(a, 'sick'));
  assert.ok(npcs.say(b, 'power'));
  assert.ok(npcs.say(c, 'waste'));
  assert.equal(npcs.say(d, 'pollution'), false); // full, and not more urgent than waste
  assert.equal(npcs.say(e, 'power'), false); // same line already showing
  assert.equal(npcs.bubbles.length, 3);
  m.powerRatio = 1;
  npcs.updateBubbles();
  assert.deepEqual(npcs.bubbles.map((x) => x.key).sort(), ['sick', 'waste']);
  assert.equal(npcs.say(e, 'power'), false); // solved: no complaint
  m.happiness = 95;
  assert.equal(npcs.say(a, 'happy'), false); // the same speaker waits
  assert.ok(npcs.say(d, 'happy'));
  assert.ok(npcs.speech().every((s) => Number.isFinite(s.x) && s.text));
});

test('tapping a resident describes them in Thai', () => {
  const { game, world, npcs, bus } = city();
  place(world, 'house_small', 84, 100, 2);
  game.update(100);
  const a = npcs.agents[0];
  let info = null;
  bus.on('selection:changed', (p) => { info = p.info; });
  game.select({ kind: 'npc', id: a.id });
  assert.equal(info.kind, 'npc');
  assert.equal(info.home, 'บ้านเล็ก');
  assert.equal(info.th, a.name);
  game.demolishSelected(); // a resident cannot be bulldozed
  assert.ok(npcs.has(a.id));
});
