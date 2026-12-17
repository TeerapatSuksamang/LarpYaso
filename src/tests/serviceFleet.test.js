import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Game } from '../core/Game.js';
import { EventBus } from '../core/EventBus.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { FLEET, FLEET_LIMIT, VEHICLES } from '../config/constants.js';
import { FleetRenderer } from '../render/FleetRenderer.js';
import { NpcRenderer } from '../render/NpcRenderer.js';
import { vehicleRoute } from '../core/VehicleRoute.js';

function city(types) {
  const game = new Game(new EventBus(), { noTrees: true });
  game.start();
  const { world, state, npcs } = game;
  Object.assign(state, { level: 6, peakPopulation: 500, money: 50000, bonusPowerSupply: 1000 });
  const buildings = types.map((id, i) => {
    const result = world.place(BUILDING_BY_ID[id], 84 + i * 8 + (i >= 4 ? 8 : 0), 100, 2);
    assert.ok(result.ok, id + ': ' + result.reason);
    return result.building;
  });
  game.update(50);
  return { game, world, state, npcs, fleet: npcs.fleet, buildings };
}
const all = ['house_small', 'police', 'fire', 'hospital', 'factory_mfg', 'grocery', 'incinerator', 'recycling_center'];

function tripSeconds(a) {
  const distance = a.legs.reduce((total, { points }) => total + points.slice(1).reduce(
    (sum, p, i) => sum + Math.hypot(p.x - points[i].x, p.z - points[i].z), 0), 0);
  return distance / FLEET[a.kind].speed + (a.legs.length - 1) * FLEET[a.kind].dwell;
}

test('opposite curbs on one block require a drive around the connected loop', () => {
  const { world } = city([]);
  for (const x of [27, 28, 29, 30, 31]) assert.ok(world.placeRoad(x, 23).ok);
  const from = { bx: 29, bz: 24, x: 118, z: 96 };
  const to = { ...from, z: 100 };
  const leg = vehicleRoute(world.roads, from, to);
  assert.ok(leg.blocks.some(b => b.bz === 23));
  assert.equal(leg.blocks[1].bx, 30);
  assert.equal(leg.blocks.at(-2).bx, 30);
  assert.equal(leg.points[0].z, 96.4);
  assert.equal(leg.points.at(-1).z, 99.6);
});

test('service trips never jump between lane and stop or snap into the return lane', () => {
  const { fleet, state } = city(['police', 'house_small', 'grocery']);
  state.tick = 2;
  fleet.dispatch();
  const car = fleet.active[0];
  const dt = .05;
  const deadline = tripSeconds(car) + 2;
  let parked = false;
  let turned = false;
  for (let t = 0; t < deadline && fleet.active.length; t += dt) {
    const { x, z } = car.pos;
    fleet.update(dt, false);
    const distance = Math.hypot(car.pos.x - x, car.pos.z - z);
    assert.ok(distance <= FLEET.police.speed * dt + 1e-7, 'jump at ' + t);
    if (car.dwell > 0) parked = true;
    if (car.pos.x < 83 && car.pos.z < 98) turned = true;
  }
  assert.ok(parked && turned);
  assert.equal(fleet.active.length, 0);
  assert.deepEqual(car.pos, { x: car.legs[0].points[0].x, z: car.legs[0].points[0].z });
});

test('a resident boards and exits a car without skipping any distance', () => {
  const { npcs, world, buildings } = city(['house_small', 'police', 'fire', 'hospital', 'grocery']);
  const from = world.doorOf(buildings[0]);
  const to = world.doorOf(buildings.at(-1));
  const route = npcs.rideRoute(from, to);
  const a = { id: 999, pos: from, mode: 'car', route, walked: 0, destId: buildings.at(-1).id, activity: 'shop' };
  for (let i = 0; i < 1000 && a.route; i++) {
    const { x, z } = a.pos;
    npcs.move(a, .05);
    assert.ok(Math.hypot(a.pos.x - x, a.pos.z - z) <= .275001);
  }
  assert.equal(a.at, buildings.at(-1).id);
});

test('settled waste dispatches the correct trucks without a second payment or processing', () => {
  const { fleet, state, game } = city(all);
  assert.equal(fleet.active.length, 0);
  game.sim.tick();
  assert.equal(state.metrics.waste.burned, 0);
  assert.deepEqual(fleet.active.map(a => a.kind), ['recycling']);
  state.wasteBacklog = 100;
  game.sim.tick();
  assert.ok(state.metrics.waste.burned > 0);
  assert.ok(fleet.busy('refuse'));
  const before = JSON.stringify(state);
  const stops = new Set();
  for (let i = 0; i < 1500 && fleet.active.length; i++) {
    fleet.update(.1, false);
    for (const a of fleet.active) if (a.dwell > 0) stops.add(a.kind);
  }
  assert.ok(stops.has('refuse') && stops.has('recycling'));
  assert.deepEqual(fleet.active, []);
  assert.equal(JSON.stringify(state), before);
});

test('police, inspections, deliveries and visitors stop and complete the correct itineraries', () => {
  const { fleet, state, npcs } = city(all);
  state.tick = 12;
  fleet.dispatch();
  for (const kind of ['police', 'fire', 'visitor', 'delivery']) assert.ok(fleet.busy(kind));
  const visitor = fleet.active.find(a => a.kind === 'visitor');
  assert.equal(visitor.itinerary[0], 'entrance');
  assert.equal(visitor.itinerary.at(-1), 'exit');
  for (const a of fleet.active) {
    if (a !== visitor) assert.equal(a.itinerary[0], a.itinerary.at(-1));
    assert.ok(npcs.describe(a.id).service);
  }
  const count = fleet.active.length;
  fleet.dispatch();
  assert.equal(fleet.active.length, count);
  assert.ok(count <= FLEET_LIMIT);
  const stopped = new Set();
  const timeout = Math.max(...fleet.active.map(tripSeconds)) + 15; // queue allowance
  for (let i = 0; i * .05 < timeout && fleet.active.length; i++) {
    fleet.update(.05, false);
    for (const a of fleet.active) if (a.dwell > 0) stopped.add(a.kind);
  }
  assert.equal(stopped.size, count);
  assert.equal(fleet.active.length, 0);
  fleet.dispatch();
  assert.equal(fleet.pool.length, 0);
});

test('ambulance replaces a home departure, waits for pickup and admits the patient once', () => {
  const { state, npcs, fleet, buildings } = city(['house_small', 'hospital']);
  const patient = npcs.agents[0];
  state.metrics.health = 30;
  npcs.decide(patient);
  assert.equal(patient.state, 'pickup');
  assert.equal(patient.route, null);
  assert.equal(fleet.active[0].kind, 'ambulance');
  let stopped = false;
  const timeout = tripSeconds(fleet.active[0]) + 1;
  for (let i = 0; i * .1 < timeout && fleet.active.length; i++) {
    npcs.step(patient, .1);
    fleet.update(.1, false);
    if (fleet.active[0]?.dwell > 0) stopped = true;
  }
  assert.ok(stopped);
  assert.equal(patient.state, 'inside');
  assert.equal(patient.at, buildings[1].id);
  assert.equal(state.metrics.health, 30);
});

test('removing the hospital cancels pickup and releases the patient', () => {
  const { state, npcs, fleet, buildings, world, game } = city(['house_small', 'hospital']);
  state.metrics.health = 30;
  const patient = npcs.agents[0];
  npcs.decide(patient);
  assert.ok(world.demolish({ kind: 'building', id: buildings[1].id }).ok);
  game.update(50);
  assert.equal(fleet.active.length, 0);
  assert.equal(patient.state, 'home');
});

test('empty streets without residents, pause freezes a dispatched vehicle and reset clears it', () => {
  const { game, fleet, state } = city(['police', 'grocery']);
  state.tick = 2;
  fleet.dispatch();
  assert.equal(fleet.active.length, 0);
  assert.ok(game.world.place(BUILDING_BY_ID.house_small, 108, 100, 2).ok);
  fleet.dispatch();
  game.update(50);
  const a = fleet.active[0];
  const pos = { ...a.pos };
  state.speed = 0;
  game.update(1000);
  assert.deepEqual(a.pos, pos);
  state.speed = 2;
  game.update(100);
  assert.ok(Math.abs(Math.hypot(a.pos.x - pos.x, a.pos.z - pos.z) - FLEET.police.speed * .2) < 1e-6);
  game.reset();
  assert.equal(fleet.active.length, 0);
});

test('visitors use unlocked car assets, including late loads and reused fleet slots', async () => {
  const { npcs, fleet, buildings, state } = city(['house_small', 'grocery']);
  const loads = new Map();
  const renderer = new NpcRenderer(new THREE.Group(), npcs, {
    ensure: ({ modelPath }) => new Promise(resolve => loads.set(modelPath, resolve)),
  });
  const cars = VEHICLES.filter(v => v.kind === 'car').map(v => v.modelPath);
  const start = () => {
    assert.ok(fleet.start('visitor', 'entrance', [buildings[1].id]));
    const a = fleet.active[0];
    a.riding = true;
    renderer.update();
    return a;
  };
  state.level = 1;
  const first = start();
  assert.equal(first.vehicle, cars[0]);
  const fallback = renderer.fleet.items.get(first.id);
  assert.ok(fallback.isMesh);
  for (const path of cars) {
    const proto = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 2));
    proto.name = path;
    loads.get(path)(proto);
  }
  await Promise.resolve();
  first.riding = false;
  first.index = 1;
  renderer.update();
  assert.equal(fallback.parent, null);
  assert.ok(renderer.fleet.items.get(first.id).getObjectByName(first.vehicle));
  fleet.finish(first, true);
  state.level = 6;
  const seen = new Set();
  for (const _ of cars) {
    const a = start();
    assert.ok(renderer.fleet.items.get(a.id).getObjectByName(a.vehicle));
    seen.add(a.vehicle);
    fleet.finish(a, true);
  }
  assert.deepEqual(seen, new Set(cars));
  assert.ok(fleet.start('police', buildings[0].id, [buildings[1].id]));
  assert.equal(fleet.active[0].vehicle, null);
});

test('all seven vehicle bodies are bounded, reusable and pickable', () => {
  const group = new THREE.Group();
  const renderer = new FleetRenderer(group);
  const cars = Object.keys(FLEET).map((kind, i) => ({ kind, id: -i - 1, riding: true, pos: { x: 3*i, z: 1 }, heading: 0 }));
  renderer.update(cars);
  renderer.update(cars);
  assert.equal(group.children.length, 7);
  for (const mesh of group.children) {
    mesh.geometry.computeBoundingBox();
    const size = mesh.geometry.boundingBox.getSize(new THREE.Vector3());
    assert.ok(size.z <= 1.55 && size.y > .6 && size.x < 1);
  }
  const ray = new THREE.Raycaster(new THREE.Vector3(0, 5, 1), new THREE.Vector3(0, -1, 0));
  assert.equal(renderer.pick(ray, Infinity).id, -1);
  renderer.update([]);
  assert.equal(renderer.pick(ray, Infinity), null);
});

test('full city day with signals, visitors and collection rounds leaves the economy unchanged', () => {
  const live = city(all);
  const baseline = city(all);
  baseline.fleet.dispatch = () => {};
  for (const { game, state } of [live, baseline]) {
    state.wasteBacklog = 2000;
    assert.ok(game.placeRoad(29, 23).ok);
    assert.ok(game.placeRoad(29, 25).ok);
  }
  const seen = new Set();
  for (let i = 0; i < 4800; i++) {
    live.game.update(50);
    baseline.game.update(50);
    for (const a of live.fleet.active) {
      if (a.dwell > 0) seen.add(a.kind);
      assert.ok(Number.isFinite(a.pos.x) && Number.isFinite(a.pos.z));
    }
  }
  assert.equal(live.state.tick, 24);
  for (const kind of ['fire', 'police', 'refuse', 'recycling', 'delivery', 'visitor']) {
    assert.ok(seen.has(kind), kind);
    assert.ok(live.fleet.rounds[kind] >= 2, kind);
  }
  for (const k of ['money', 'wasteBacklog', 'xp', 'level']) assert.equal(live.state[k], baseline.state[k]);
  assert.deepEqual(live.state.metrics, baseline.state.metrics);
});
