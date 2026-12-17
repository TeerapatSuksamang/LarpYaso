import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BUILDING_BY_ID as defs } from '../data/buildings.js';
import { EventBus } from '../core/EventBus.js';
import { Game } from '../core/Game.js';
import { SaveManager } from '../core/SaveManager.js';
import { RoadRenderer } from '../render/RoadRenderer.js';
import { TrafficLights } from '../render/TrafficLights.js';

function city(storage = {}) {
  const bus = new EventBus();
  const saves = new SaveManager(storage);
  const game = new Game(bus, saves.boot(bus, new URL('https://example.org/?notrees=1')));
  game.start();
  return { game, world: game.world, saves };
}

test('park works on any side, keeps its visitor entrance and still needs a road', () => {
  const { world, game } = city();
  assert.equal(world.validate(defs.park, 108, 110, 0).ok, false);
  assert.equal(world.validate(defs.house_small, 108, 100, 0).ok, false);
  const ghost = world.facingPlacement(defs.park, 110.5, 102.5, 0);
  assert.equal(ghost.rot, 0);
  const park = world.place(defs.park, 108, 100, 0).building;
  for (let rot = 0; rot < 4; rot++) {
    assert.equal(park.rot, rot);
    assert.ok(park.active && park.connected);
    assert.equal(game.state.metrics.happiness, 85);
    assert.deepEqual(world.doorOf(park), { x: 110.5, z: 100, bx: 27, bz: 24 });
    assert.ok(world.rotate(park.id).ok);
  }
  assert.ok(world.placeRoad(26, 25).ok);
  assert.ok(world.beginMove(park.id).ok);
  assert.ok(world.finishMove(108, 103, 1).ok); // one road cell at the west edge
  assert.ok(park.active);
  assert.equal(world.doorOf(park).x, 108);
  assert.equal(world.canDemolishRoad(26, 25).ok, false);
  assert.ok(world.placeRoad(26, 26).ok);
  assert.ok(world.demolish({ kind: 'road', bx: 26, bz: 26 }).ok);
  assert.ok(park.active);
});

test('bridge retains the normal price, connectivity, water and rail openings through edits and saves', () => {
  const storage = { getItem() { return this.raw; }, setItem(_, raw) { this.raw = raw; } };
  const { game, world, saves } = city(storage);
  const mask = world.grid.river.slice();
  const renderer = new RoadRenderer(new THREE.Scene(), world);
  renderer.sync();
  assert.equal(renderer.bridge.count, 0);
  for (let bz = 25; bz <= 37; bz++) {
    const preview = world.validateRoad(27, bz);
    assert.ok(world.placeRoad(27, bz).ok);
    assert.equal(world.roads.get(27, bz).bridge, preview.bridge);
  }
  const spans = [...world.roads.blocks.values()].filter(b => b.bridge);
  assert.ok(spans.length >= 2);
  assert.equal(game.state.money, 5000 - 13 * defs.road.cost);
  const { bx, bz } = spans[0];
  assert.equal(world.describe({ kind: 'road', bx, bz }).en, 'River Bridge');
  assert.equal(world.canDemolishRoad(bx, bz).ok, false);
  renderer.sync();
  assert.ok(renderer.bridge.count > 0);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < renderer.bridge.count; i++) {
    renderer.bridge.getMatrixAt(i, matrix);
    assert.ok(Math.abs(matrix.elements[12] - 110) > 1.7, 'the road and both walking paths stay open');
  }
  saves.watch(game);
  saves.flush(true);
  const loaded = city(storage).world;
  assert.deepEqual([...loaded.roads.blocks.values()].filter(b => b.bridge).sort((a,b) => a.bz - b.bz), spans);
  for (let z = 37; z >= bz; z--) {
    assert.equal(world.demolish({ kind: 'road', bx, bz: z }).refund, 7.5);
  }
  renderer.sync();
  assert.equal(renderer.bridge.count, 0);
  assert.deepEqual(world.grid.river, mask);
});

test('crosswalks keep their signals without pedestrian sprites', () => {
  const { world } = city();
  assert.ok(world.placeRoad(26, 25).ok);
  assert.ok(world.placeRoad(26, 23).ok);
  assert.ok([...world.roadControls.crossingIds()].length);
  const lights = new TrafficLights(new THREE.Scene(), world);
  lights.sync();
  lights.update();
  assert.equal(lights.poles.count, 4);
  assert.equal(lights.group.children.some(child => child.isSprite), false);
});
