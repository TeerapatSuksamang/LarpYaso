import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/EventBus.js';
import { Game } from '../core/Game.js';
import { SAVE_KEY, SaveManager } from '../core/SaveManager.js';
import { SIGNAL_TIMING } from '../config/constants.js';

// Main road runs along bz = 24 from bx = 20 (entrance) to 39 (exit).
const BZ = 24;
const C = (b) => b * 4 + 2; // block centre in cells

function memory() {
  return {
    getItem(key) { return this[key]; },
    setItem(key, value) { this[key] = value; },
    removeItem(key) { delete this[key]; },
  };
}

function boot(storage = memory(), query = '?notrees=1') {
  const bus = new EventBus();
  const saves = new SaveManager(storage);
  const game = new Game(bus, saves.boot(bus, new URL(`https://example.org/LarpYaso/${query}`), () => {}));
  game.start();
  saves.watch(game);
  const c = game.world.roadControls;
  return { game, world: game.world, state: game.state, c, saves, storage };
}

const road = (game, bx, bz) => assert.ok(game.placeRoad(bx, bz).ok, `road ${bx},${bz}`);
const at = (c, bx, bz) => c.junctionAt(bx, bz);
// Click a junction arm: aim from the block centre towards direction (dx, dz).
const toggleArm = (game, bx, bz, dx, dz) => game.toggleCrossing(C(bx) + dx * 1.5, C(bz) + dz * 1.5);

test('a three-way junction gets crossings on every arm and lights off', () => {
  const { game, c } = boot();
  assert.equal(c.markings().length, 0, 'a straight road has no default crossings');
  road(game, 30, 25);
  const j = at(c, 30, BZ);
  assert.equal(j.arms, 3);
  assert.equal(j.crossings, 3);
  assert.equal(j.lightsOn, false);
  assert.equal(c.markings().length, 3);
  assert.equal(c.signalAt(j.key), null);
});

test('four arms force the lights on and returning to three restores the preference', () => {
  const { game, world, c } = boot();
  road(game, 30, 25);
  assert.ok(game.setLights(30, BZ, true).ok);
  road(game, 30, 23);
  let j = at(c, 30, BZ);
  assert.equal(j.arms, 4);
  assert.equal(j.crossings, 4, 'the new arm gets a default crossing');
  assert.equal(j.lightsOn, true);
  assert.equal(j.locked, true);
  const r = game.setLights(30, BZ, false);
  assert.equal(r.ok, false);
  assert.match(r.reason, /สี่แยก/);
  assert.ok(world.demolish({ kind: 'road', bx: 30, bz: 23 }).ok);
  j = at(c, 30, BZ);
  assert.equal(j.arms, 3);
  assert.equal(j.lightsOn, true, 'the earlier three-way choice is restored');

  // A junction that was born four-way defaults to off when it drops to three arms.
  road(game, 34, 25);
  road(game, 34, 23);
  assert.equal(at(c, 34, BZ).lightsOn, true);
  assert.ok(world.demolish({ kind: 'road', bx: 34, bz: 23 }).ok);
  assert.equal(at(c, 34, BZ).lightsOn, false);
});

test('a removed crossing stays removed across nearby edits and reloads; a rebuilt arm is new', () => {
  const { game, world, c, saves, storage } = boot();
  road(game, 30, 25);
  assert.ok(toggleArm(game, 30, BZ, 1, 0).ok);
  assert.equal(at(c, 30, BZ).crossings, 2);
  road(game, 30, 26); // edit nearby
  road(game, 26, 25);
  assert.equal(at(c, 30, BZ).crossings, 2, 'not recreated by nearby edits');
  saves.flush(true);
  const back = boot(storage, '');
  assert.equal(at(back.c, 30, BZ).crossings, 2, 'not recreated by reloading');
  assert.equal(back.c.markings().length, c.markings().length);

  // Restore it by selecting the empty approach again.
  assert.ok(toggleArm(game, 30, BZ, 1, 0).ok);
  assert.equal(at(c, 30, BZ).crossings, 3);

  // Remove the south arm crossing, then remove and rebuild that arm: it comes back as new.
  assert.ok(toggleArm(game, 30, BZ, 0, 1).ok);
  assert.equal(at(c, 30, BZ).crossings, 2);
  assert.ok(world.demolish({ kind: 'road', bx: 30, bz: 26 }).ok);
  assert.ok(world.demolish({ kind: 'road', bx: 30, bz: 25 }).ok);
  assert.equal(at(c, 30, BZ), null, 'below three arms the controls go away');
  assert.equal(c.markings().length, 3, 'only the other junction keeps its stripes');
  road(game, 30, 25);
  assert.equal(at(c, 30, BZ).crossings, 3);
});

test('adjacent junctions share one crossing on their common edge', () => {
  const { game, c } = boot();
  road(game, 30, 25);
  road(game, 31, 25);
  // (30,24) and (31,24) are both three-way: 3 + 3 arms, one edge shared.
  assert.equal(at(c, 30, BZ).arms, 3);
  assert.equal(at(c, 31, BZ).arms, 3);
  assert.equal(c.markings().length, 5);
  // (30,25) and (31,25) became bends/dead ends; no controls there.
  assert.equal(at(c, 30, 25), null);
});

test('mid-block crossings only on straight blocks; Thai reasons elsewhere; edits are free', () => {
  const { game, state, c } = boot();
  road(game, 30, 25);
  const money = state.money;
  const xp = state.xp;
  assert.ok(game.toggleCrossing(C(25), C(BZ)).ok, 'straight block');
  assert.equal(c.markings().length, 4);
  assert.match(game.toggleCrossing(C(30), C(25)).reason, /ทางตัน/);
  assert.match(game.toggleCrossing(C(20), C(BZ)).reason, /ทางเข้า/);
  assert.match(game.toggleCrossing(C(10), C(10)).reason, /ถนน/);
  assert.equal(state.xp, xp, 'crossing edits award no XP');
  road(game, 31, 25);
  assert.match(game.toggleCrossing(C(31), C(25)).reason, /โค้ง/);
  assert.equal(state.money, money - 10, 'only the extra road cost money');
  // Removing it again works, and a mid crossing disappears when its block stops being straight.
  assert.ok(game.toggleCrossing(C(25), C(BZ)).ok);
  assert.ok(game.toggleCrossing(C(25), C(BZ)).ok);
  road(game, 25, 25);
  assert.equal([...c.mid].length, 0);
});

test('a rejected demolition and a cancelled preview leave the controls unchanged', () => {
  const { game, world, c } = boot();
  road(game, 30, 25);
  road(game, 30, 26);
  const before = JSON.stringify(c.toJSON());
  const version = c.version;
  // Demolishing (30,25) would strand (30,26): rejected.
  assert.equal(world.demolish({ kind: 'road', bx: 30, bz: 25 }).ok, false);
  c.target(C(30), C(BZ)); // hovering never edits
  world.afterChange();
  assert.equal(c.version, version);
  assert.equal(JSON.stringify(c.toJSON()), before);
});

test('older saves without road controls get the defaults once', () => {
  const { game, saves, storage } = boot();
  road(game, 30, 25);
  assert.ok(toggleArm(game, 30, BZ, 1, 0).ok);
  saves.flush(true);
  const data = JSON.parse(storage[SAVE_KEY]);
  delete data.roadControls;
  storage[SAVE_KEY] = JSON.stringify(data);
  const old = boot(storage, '');
  assert.equal(at(old.c, 30, BZ).crossings, 3);
  // Malformed controls reject the save as a whole.
  storage[SAVE_KEY] = JSON.stringify({ ...data, money: 1234, roadControls: { crossings: 'x' } });
  assert.equal(boot(storage).state.money, 5000);
});

test('signal phases follow the GDD timings, freeze on pause and run twice as fast at 2x', () => {
  const { game, c } = boot();
  road(game, 30, 25);
  road(game, 30, 23);
  const key = at(c, 30, BZ).key;
  const phaseAfter = (ms) => {
    game.update(ms);
    return c.signalAt(key);
  };
  const T = SIGNAL_TIMING;
  // A new signal starts all-red so current movements clear.
  assert.equal(phaseAfter(1).phase, 'clear');
  game.update(T.clearance * 1000 - 1);
  const seen = [];
  for (let t = 0; t < 14000; t += 500) seen.push(phaseAfter(500));
  assert.equal(seen[0].phase, 'ns');
  assert.equal(seen[0].ns, 'green');
  assert.equal(seen[0].ew, 'red');
  const order = seen.map((s) => s.phase).filter((p, i, a) => p !== a[i - 1]);
  assert.deepEqual(order, ['ns', 'ns_amber', 'clear', 'ew', 'ew_amber', 'clear', 'ns'], 'no walk phase when nobody waits');

  // Pause freezes the phase.
  const held = JSON.stringify(c.signals.get(key));
  game.setSpeed(0);
  game.update(60000);
  assert.equal(JSON.stringify(c.signals.get(key)), held);

  // 2x: a 5 s green lasts 2.5 s of real time.
  game.setSpeed(2);
  while (c.signalAt(key).phase !== 'ew') game.update(100);
  while (c.signalAt(key).phase === 'ew') game.update(100);
  let real = 0;
  while (c.signalAt(key).phase !== 'ns') game.update(100);
  while (c.signalAt(key).phase === 'ns') { game.update(100); real += 100; }
  assert.ok(Math.abs(real - (T.green * 1000) / 2) <= 100, `green took ${real} ms`);

  // A pedestrian waiting adds the walk phase after the second clearance.
  c.pedWaiting = () => true;
  while (c.signalAt(key).phase !== 'ew_amber') game.update(100);
  while (!c.signalAt(key).walk && c.signalAt(key).phase !== 'ns') game.update(100);
  assert.equal(c.signalAt(key).walk, true);
  assert.equal(c.signalAt(key).ns, 'red');
  assert.equal(c.signalAt(key).ew, 'red');
});
