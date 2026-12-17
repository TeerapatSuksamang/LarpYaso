import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/EventBus.js';
import { Game } from '../core/Game.js';
import { SAVE_KEY, SaveManager } from '../core/SaveManager.js';
import { admit, arrivalRate, demandScores, growthTickXp, occupancy } from '../core/Growth.js';
import { BUILDING_BY_ID as defs } from '../data/buildings.js';

// Building demand and gradual growth (GDD p.06 trial, checks 17 and 18 on p.16).

function memory() {
  return {
    getItem(key) { return this[key]; },
    setItem(key, value) { this[key] = value; },
    removeItem(key) { delete this[key]; },
  };
}

function city({ level = 6, power = 200, storage, query = '?notrees=1' } = {}) {
  const bus = new EventBus();
  const saves = new SaveManager(storage ?? memory());
  const game = new Game(bus, saves.boot(bus, new URL(`https://example.org/${query}`)));
  game.start();
  saves.watch(game);
  game.state.peakPopulation = 500; // unlocked catalogue fixture
  game.state.level = level;
  game.state.bonusPowerSupply = power;
  game.sim.recalc();
  return { bus, game, saves, world: game.world, state: game.state };
}

function place(world, id, x, z, rot = 2) {
  const r = world.place(defs[id], x, z, rot);
  assert.ok(r.ok, r.reason);
  return r.building;
}

const growth = (state) => state.metrics.growth;

test('demand bars match the GDD example (check 18)', () => {
  assert.deepEqual(demandScores({ population: 15, capacity: 20, customers: 10, jobs: 0 }), { homes: 0, shops: 50, industry: 100 });
  assert.deepEqual(demandScores({ population: 15, capacity: 20, customers: 10, jobs: 10 }), { homes: 0, shops: 50, industry: 50 });
  assert.equal(demandScores({ population: 0, capacity: 0, customers: 0, jobs: 0 }).homes, 100);
  assert.equal(demandScores({ population: 20, capacity: 20, customers: 0, jobs: 0 }).homes, 100);
  assert.equal(demandScores({ population: 0, capacity: 5, customers: 0, jobs: 0 }).homes, 0);
  assert.equal(demandScores({ population: 30, capacity: 33, customers: 30, jobs: 30 }).homes, 50); // B = max(5, 6)
});

test('arrival rules apply in GDD order', () => {
  const base = { population: 0, capacity: 20, supply: 30, powerRatio: 1, health: 100, happiness: 80, customers: 0, jobs: 0 };
  const rate = (o) => arrivalRate({ ...base, ...o });
  assert.deepEqual(rate({ capacity: 0 }), { rate: 0, reason: 'beds' });
  assert.deepEqual(rate({ supply: 0 }), { rate: 0, reason: 'power' });
  assert.equal(rate({ powerRatio: 0.5 }).rate, 1 / 3);
  assert.equal(rate({ health: 59 }).rate, 1 / 3);
  assert.equal(rate({ happiness: 59.4 }).rate, 1 / 3);
  assert.equal(rate({ population: 10, customers: 4, jobs: 10 }).rate, 1 / 2);
  assert.equal(rate({ population: 9, customers: 0, jobs: 0 }).rate, 1);
  assert.deepEqual(rate({ population: 30, capacity: 40, health: 80, happiness: 80, customers: 30, jobs: 30 }), { rate: 2, reason: 'thriving' });
  assert.equal(rate({ population: 30, capacity: 40, health: 80, happiness: 79, customers: 30, jobs: 30 }).rate, 1);
});

test('fractions accumulate while eligible, unused arrivals are never banked', () => {
  let p = 0;
  const got = [];
  for (let i = 0; i < 6; i++) {
    const a = admit(p, 1 / 3, 10);
    got.push(a.arrived);
    p = a.progress;
  }
  assert.deepEqual(got, [0, 0, 1, 0, 0, 1]);
  assert.deepEqual(admit(0.5, 2, 1), { arrived: 1, progress: 0 }); // full: clear the fraction
  assert.deepEqual(admit(0.5, 0, 4), { arrived: 0, progress: 0 }); // arrivals stopped
  assert.deepEqual(occupancy([{ id: 9, capacity: 5 }, { id: 2, capacity: 5 }], 7), { 2: 5, 9: 2 });
});

test('five medium houses start empty and admit one person per tick (check 17)', () => {
  const storage = memory();
  const { game, world, state, saves } = city({ storage });
  game.setSpeed(0);
  for (const x of [84, 90, 96, 102, 108]) place(world, 'house_medium', x, 100);
  assert.equal(growth(state).capacity, 75);
  assert.equal(state.metrics.population, 0);
  game.update(60000); // paused: no arrivals
  assert.equal(state.residents, 0);
  const before = state.money;
  game.sim.tick();
  assert.equal(state.residents, 1);
  assert.equal(state.money - before, 0.5); // tax for one resident, no upkeep yet
  saves.flush();
  const again = city({ storage });
  assert.equal(again.state.residents, 1);
  assert.equal(again.state.growth, true);
  again.game.sim.tick();
  assert.equal(again.state.residents, 2);
});

test('the oldest home fills first and demolition rehouses before anyone leaves', () => {
  const { game, world, state } = city();
  const old = place(world, 'house_small', 84, 100);
  const young = place(world, 'house_small', 90, 100);
  for (let i = 0; i < 7; i++) game.sim.tick();
  assert.equal(state.residents, 7);
  assert.deepEqual(growth(state).occupancy, { [old.id]: 5, [young.id]: 2 });
  const other = place(world, 'house_medium', 100, 100);
  assert.ok(world.demolish({ kind: 'building', id: old.id }).ok);
  assert.equal(state.residents, 7); // five rehoused, nobody leaves
  assert.deepEqual(growth(state).occupancy, { [young.id]: 5, [other.id]: 2 });
  assert.ok(world.demolish({ kind: 'building', id: other.id }).ok);
  assert.equal(state.residents, 5); // only those without a bed leave
});

test('poor conditions slow arrivals without evicting anyone', () => {
  const { game, world, state } = city({ power: 0 });
  place(world, 'house_medium', 84, 100);
  game.sim.tick();
  assert.equal(state.residents, 0);
  assert.equal(growth(state).reason, 'power');
  state.bonusPowerSupply = 10;
  place(world, 'grocery', 96, 100); // demand 9 → full power
  for (let i = 0; i < 4; i++) game.sim.tick();
  assert.equal(state.residents, 4);
  place(world, 'factory_mfg', 110, 100); // demand 24 of 10: partial power
  assert.equal(growth(state).reason, 'partialPower');
  for (let i = 0; i < 3; i++) game.sim.tick();
  assert.equal(state.residents, 5);
});

test('residential waste follows occupied beds; power demand does not', () => {
  const { game, world, state } = city();
  place(world, 'house_medium', 84, 100);
  game.sim.recalc();
  assert.equal(state.metrics.demand, 5);
  assert.equal(state.metrics.waste.incoming, 0);
  for (let i = 0; i < 5; i++) game.sim.tick();
  game.sim.recalc();
  assert.equal(state.residents, 5);
  assert.ok(Math.abs(state.metrics.waste.incoming - 1) < 1e-9); // 3 × 5/15 of new waste per tick
});

test('trial XP: 4 + $17 steps, capped at 8, and two one-time milestones', () => {
  assert.deepEqual([0, 16, 17, 33, 34, 50, 51, 67, 68, 500].map((income) => growthTickXp(1, income)), [4, 4, 5, 5, 6, 6, 7, 7, 8, 8]);
  assert.equal(growthTickXp(0, 500), 0);
  const { game, world, state, bus } = city();
  const seen = [];
  bus.on('growth:milestone', ({ key }) => seen.push(key));
  place(world, 'house_medium', 84, 100);
  assert.equal(state.xp, 0); // no placement XP in the trial
  assert.ok(world.placeRoad(26, 25).ok);
  assert.equal(state.xp, 0);
  game.sim.tick();
  assert.deepEqual(seen, ['firstHome']);
  const shop = place(world, 'grocery', 96, 100);
  game.sim.tick();
  assert.deepEqual(seen, ['firstHome', 'firstSales']);
  world.demolish({ kind: 'building', id: shop.id });
  place(world, 'grocery', 96, 100);
  game.sim.tick();
  assert.deepEqual(seen, ['firstHome', 'firstSales']);
});

test('worked example: a powered medium house alone reaches level 2 at tick 48', () => {
  const { game, world, state } = city({ level: 2, power: 5 });
  place(world, 'house_medium', 84, 100);
  state.level = 1;
  state.xp = 0;
  let tick = 0;
  while (state.level < 2 && tick < 60) {
    game.sim.tick();
    tick++;
  }
  assert.equal(tick, 48);
});

test('worked example: house, grocery and factory reach level 2 at tick 32', () => {
  const { game, world, state } = city({ level: 2, power: 24 });
  place(world, 'house_medium', 84, 100);
  place(world, 'grocery', 92, 100);
  place(world, 'factory_mfg', 100, 100);
  state.level = 1;
  state.xp = 0;
  let tick = 0;
  while (state.level < 2 && tick < 60) {
    game.sim.tick();
    tick++;
  }
  assert.equal(tick, 32);
});

test('old saves keep their homes full and never pay retroactive milestones', () => {
  const storage = memory();
  const first = city({ storage, query: '?notrees=1&growth=0' });
  place(first.world, 'house_small', 84, 100);
  place(first.world, 'grocery', 92, 100);
  first.saves.flush();
  const raw = JSON.parse(storage[SAVE_KEY]);
  for (const key of ['growth', 'residents', 'arrivalProgress', 'xpMilestones', 'milestones']) delete raw[key];
  storage[SAVE_KEY] = JSON.stringify(raw);
  const { state, game } = city({ storage });
  assert.equal(state.growth, true);
  assert.equal(state.residents, 5);
  assert.deepEqual(state.xpMilestones, { firstHome: true, firstSales: true });
  const xp = state.xp;
  game.sim.tick();
  assert.ok(state.xp - xp <= 8);
});

test('Gus-Update saves with boolean XP flags under milestones migrate to xpMilestones', () => {
  const storage = memory();
  const first = city({ storage, query: '?notrees=1' });
  place(first.world, 'house_small', 84, 100);
  first.game.sim.tick();
  first.saves.flush();
  const raw = JSON.parse(storage[SAVE_KEY]);
  raw.milestones = { ...raw.xpMilestones }; // the pre-integration layout
  delete raw.xpMilestones;
  storage[SAVE_KEY] = JSON.stringify(raw);
  const { state } = city({ storage });
  assert.equal(state.residents, raw.residents, 'the save was accepted, not reset');
  assert.deepEqual(state.xpMilestones, raw.milestones);
  assert.equal(state.milestones.firstHome, state.tick, 'first home stays reached without a celebration');
  assert.equal(state.milestones.firstSales, undefined, 'XP flags are not sandbox milestones');
});

test('growth=0 keeps the baseline that fills homes at once', () => {
  const { world, state } = city({ query: '?notrees=1&growth=0' });
  place(world, 'house_medium', 84, 100);
  assert.equal(state.metrics.population, 15);
  assert.equal(growth(state).reason, 'baseline');
});
