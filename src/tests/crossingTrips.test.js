import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../core/Game.js';
import { EventBus } from '../core/EventBus.js';

function street() {
  const game = new Game(new EventBus(), { noTrees: true });
  game.start();
  const { world, npcs } = game;
  const controls = world.roadControls;
  const rider = (id, x) => {
    const points = [110, 114, 118, 122, 126, 130].map(x => ({ x, z: 97.4, ride: true }));
    const route = npcs.finishRoute(points, 5);
    route.i = Math.floor((x - 110) / 4);
    route.t = x - points[route.i].x;
    const a = { id, route, mode: 'car', riding: true, pos: { x, z: 97.4 } };
    npcs.agents.push(a);
    return a;
  };
  return { game, world, npcs, controls, rider };
}

test('opposite doors use a marked crossing and wait at the curb', () => {
  const { game, npcs, controls } = street();
  assert.ok(game.toggleCrossing(122, 98).ok);
  const from = { bx: 30, bz: 24, x: 121.5, z: 96 };
  const to = { ...from, z: 100 };
  const route = npcs.walkRoute([from], from, to);
  const id = controls.crossingIds()[0];
  assert.ok(route.points.some(p => p.cross === id));
  const a = { id: 1, route, walked: 0, pos: from };
  npcs.move(a, 2);
  assert.equal(controls.pedSignal(id).queue, 1);
  assert.equal(a.pos.z, 96.4);
  controls.advance(0.1);
  controls.advance(0.1);
  assert.equal(controls.pedSignal(id).figure, 'walk');
  npcs.move(a, 1);
  assert.ok(a.pos.z > 96.4 && a.pos.z < 99.6);
  controls.advance(3);
  assert.equal(controls.pedSignal(id).countdown, 2);
  assert.ok(controls.vehicleHold(id));
  npcs.move(a, 1.4);
  controls.advance(0.1);
  assert.equal(controls.vehicleHold(id), false);
});

test('red light stops a queue outside a four-way junction and green releases it', () => {
  const { game, npcs, controls, rider } = street();
  for (const z of [23, 25]) assert.ok(game.placeRoad(30, z).ok);
  const first = rider(1, 116);
  const next = rider(2, 113);
  const key = controls.junctionAt(30, 24).key;
  for (let i = 0; i < 30; i++) {
    controls.advance(0.1);
    assert.equal(controls.signalAt(key).ew, 'red');
    npcs.move(first, 0.1);
    npcs.move(next, 0.1);
  }
  assert.equal(first.pos.x, 119.5);
  assert.ok(first.pos.x - next.pos.x >= 1.54);
  for (let i = 0; i < 80 && controls.signalAt(key).ew !== 'green'; i++) controls.advance(0.1);
  npcs.move(first, 0.3);
  assert.ok(first.pos.x > 119.5);
});

test('a removed crossing protects a walker until the far curb', () => {
  const { game, npcs, controls, rider } = street();
  game.toggleCrossing(122, 98);
  const id = controls.crossingIds()[0];
  const car = rider(2, 118);
  controls.pedJoin(id, 1);
  controls.pedStart(id, 1, 2, 1);
  game.toggleCrossing(122, 98);
  controls.advance(0.1);
  npcs.move(car, 1);
  assert.ok(car.pos.x < 122);
  controls.pedDone(id, 1);
  controls.advance(0.1);
  npcs.move(car, 0.4);
  assert.ok(car.pos.x > 122);
});

test('a manual crossing stops a car, then gives it a turn before the next group', () => {
  const { game, npcs, controls, rider } = street();
  game.toggleCrossing(122, 98);
  const id = controls.crossingIds()[0];
  const car = rider(2, 118);
  controls.pedJoin(id, 1);
  controls.advance(0.1);
  controls.advance(0.1);
  assert.equal(controls.pedSignal(id).figure, 'walk');
  controls.pedStart(id, 1, 3, 1);
  npcs.move(car, 1);
  assert.equal(car.waitingAt, id);
  assert.ok(car.pos.x < 122);
  controls.advance(3);
  controls.pedJoin(id, 3);
  controls.pedDone(id, 1);
  controls.advance(0.1);
  assert.equal(controls.pedSignal(id).state, 'car');
  npcs.move(car, 0.35);
  assert.ok(car.pos.x > 122);
  assert.equal(controls.pedSignal(id).queue, 1);
});

test('a signalized crossing waits for all red and extends clearance for a late walker', () => {
  const { game, controls } = street();
  for (const z of [23, 25]) game.placeRoad(30, z);
  const key = controls.junctionAt(30, 24).key;
  const id = controls.crossingIds()[0];
  controls.advance(2);
  controls.pedJoin(id, 7);
  for (let i = 0; i < 160 && !controls.pedMayStart(id); i++) controls.advance(0.1);
  assert.ok(controls.pedMayStart(id));
  controls.pedStart(id, 7, 3, 1);
  controls.advance(4);
  assert.equal(controls.signalAt(key).ns, 'red');
  assert.equal(controls.signalAt(key).ew, 'red');
  assert.equal(controls.pedSignal(id).countdown, 3);
  assert.equal(controls.pedMayStart(id), false);
  controls.pedDone(id, 7);
  controls.advance(0.1);
  assert.equal(controls.signalAt(key).ns, 'green');
});
