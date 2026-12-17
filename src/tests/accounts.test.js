import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/EventBus.js';
import { Game } from '../core/Game.js';
import { SAVE_KEY, SaveManager } from '../core/SaveManager.js';
import { addCash, cashChange, closeDayIfDone, noteConditions, recordTick } from '../core/Accounts.js';
import { cityTime } from '../core/CityClock.js';
import { createState } from '../core/GameState.js';
import { BUILDING_BY_ID as defs } from '../data/buildings.js';
import { DAY_HOURS, TICK_MS } from '../config/constants.js';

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
  const closed = [];
  bus.on('day:closed', ({ report }) => closed.push(report));
  let replaced;
  const options = saves.boot(bus, new URL('https://example.org/LarpYaso/' + query), (href) => { replaced = href; });
  const game = new Game(bus, { ...options, growth: false });
  game.start();
  saves.watch(game);
  return { game, state: game.state, world: game.world, saves, storage, closed, replaced };
}

// One settlement the way Simulation does it: cash moves (never below zero), then the books.
function settle(state, { population, sales = 0, upkeep = 0 }) {
  state.metrics.population = population;
  const tax = population * 0.5;
  const unclamped = state.money + tax + sales - upkeep;
  state.money = Math.max(0, unclamped);
  state.tick++;
  recordTick(state, {
    tax, commerce: sales, industry: 0, recycling: 0, upkeep, adjustment: state.money - unclamped,
    waste: { incoming: 0, recycled: 0, burned: 0 },
  });
  return closeDayIfDone(state);
}

const periodOk = (p) => assert.ok(Math.abs(cashChange(p) - (p.closingCash - p.openingCash)) < 1e-9);

test('test 10: the $180 tax example, $210 profit and $4,960 closing cash; midnight starts a fresh Today', () => {
  const state = createState();
  const acc = () => state.accounts;
  assert.equal(acc().today.openingCash, 5000);
  noteConditions(state); // the first recalc fills the opening snapshot
  let report = null;
  for (let i = 0; i < DAY_HOURS; i++) {
    if (i === 6) addCash(state, 'construction', -250); // a park, recorded when it happens
    report = settle(state, { population: i < 12 ? 10 : 20, sales: 90 / 24, upkeep: 60 / 24 });
    if (i < DAY_HOURS - 1) assert.equal(report, null);
  }
  assert.ok(report, 'the 24th settlement closes the day');
  assert.equal(report.day, 1);
  assert.equal(report.ticks, 24);
  assert.equal(report.tax, 180);
  assert.equal(report.gross, 270);
  assert.equal(report.upkeep, 60);
  assert.equal(report.operating, 210);
  assert.equal(report.other.construction, -250);
  assert.equal(cashChange(report), -40);
  assert.equal(report.closingCash, 4960);
  periodOk(report);

  const { today, yesterday, lifetime } = acc();
  assert.equal(yesterday, report);
  assert.deepEqual([today.day, today.ticks, today.tax, today.gross, today.openingCash], [2, 0, 0, 0, 4960]);
  assert.equal(yesterday.tax, 180);
  assert.equal(lifetime.tax, 180); // All time was updated per tick and never re-added at midnight
  assert.equal(lifetime.closingCash, 4960);
  assert.deepEqual(today.conditions.opening, yesterday.conditions.latest);
  assert.equal(yesterday.conditions.opening.population, 0);
  assert.equal(yesterday.conditions.latest.population, 20); // snapshots, never summed
  assert.equal(acc().lastTick.tax, 10); // the last tick stays a single sample
  assert.equal(acc().lastTick.hour, 0);
});

test('cash adjustment records the amount prevented from going below zero', () => {
  const state = createState();
  state.money = 10;
  state.accounts.today.openingCash = state.accounts.lifetime.openingCash = 10;
  settle(state, { population: 0, upkeep: 25 });
  const t = state.accounts.today;
  assert.equal(state.money, 0);
  assert.deepEqual([t.operating, t.adjustment, cashChange(t)], [-25, 15, -10]);
  periodOk(t);
});

test('real city: construction, refunds and land are recorded while paused and the books balance', () => {
  const { game, state, world } = boot('?notrees=1&level=6');
  game.setSpeed(0);
  assert.ok(world.placeRoad(26, 25).ok);
  const house = world.place(defs.house_small, 110, 100, 2);
  assert.ok(house.ok, house.reason);
  assert.ok(world.demolish({ kind: 'road', bx: 26, bz: 25 }).ok);
  assert.ok(world.plants.purchasable().length > 0);
  assert.ok(game.unlockPlant(world.plants.purchasable()[0]).ok);
  game.update(60_000);
  const t = state.accounts.today;
  assert.equal(t.ticks, 0, 'pause settles nothing');
  assert.equal(t.other.construction, -(defs.road.cost + defs.house_small.cost));
  assert.equal(t.other.refunds, defs.road.cost * 0.75);
  assert.ok(t.other.land < 0);
  periodOk(t);
  game.setSpeed(1);
  game.update(3 * TICK_MS);
  assert.equal(t.ticks, 3);
  assert.equal(t.tax, 3 * 0.5 * state.metrics.population);
  assert.ok(t.tax > 0);
  assert.equal(t.waste.closingBacklog, state.wasteBacklog);
  assert.equal(t.closingCash, state.money);
  periodOk(t);
  periodOk(state.accounts.lifetime);
});

test('test 11: pause halfway through tick 24, reload, resume at 2x; one day closes after 2.5 s', () => {
  const { game, state, world, saves, storage } = boot('?notrees=1');
  assert.ok(world.place(defs.house_small, 110, 100, 2).ok); // makes waste with no treatment
  game.update(23 * TICK_MS + TICK_MS / 2);
  game.setSpeed(0);
  assert.deepEqual([state.accounts.today.ticks, state.tickMs], [23, TICK_MS / 2]);
  saves.flush(true);
  const before = { money: state.money, backlog: state.wasteBacklog, tax: state.accounts.today.tax };
  assert.ok(before.backlog > 0);

  const again = boot('', storage);
  const s = again.state;
  assert.equal(s.speed, 0, 'T3-2: pause is saved');
  assert.deepEqual([s.money, s.wasteBacklog, s.tickMs, s.accounts.today.ticks, s.accounts.today.tax],
    [before.money, before.backlog, TICK_MS / 2, 23, before.tax]);
  assert.equal(cityTime(s).hour, 23);
  again.game.update(10_000); // paused: nothing moves, no offline earnings
  assert.equal(again.closed.length, 0);

  again.game.setSpeed(2);
  again.game.update(2499);
  assert.equal(again.closed.length, 0);
  again.game.update(1);
  assert.equal(again.closed.length, 1, 'exactly one day closes');
  const y = s.accounts.yesterday;
  assert.equal(y.day, 1);
  assert.equal(y.ticks, 24);
  assert.equal(y.tax, before.tax + s.accounts.lastTick.tax);
  assert.equal(y.closingCash, s.money);
  assert.equal(s.money, before.money + s.accounts.lastTick.operating);
  const t = s.accounts.today;
  assert.deepEqual([t.day, t.ticks, t.tax, t.openingCash], [2, 0, 0, s.money]);
  assert.equal(t.waste.openingBacklog, s.wasteBacklog);
  assert.equal(y.waste.closingBacklog, s.wasteBacklog);
  periodOk(y);
  periodOk(s.accounts.lifetime);

  // A second reload right after midnight never settles the day again.
  again.saves.flush(true);
  const third = boot('', storage);
  third.game.update(0);
  assert.equal(third.closed.length, 0);
  assert.equal(third.state.accounts.yesterday.tax, y.tax);
  assert.equal(third.state.accounts.lifetime.tax, s.accounts.lifetime.tax);
  assert.equal(third.state.speed, 2, 'T3-2: speed is saved');
});

test('older saves without accounts start reporting on Day 1 at 00:00 with the restored cash', () => {
  const { game, world, saves, storage } = boot('?notrees=1');
  assert.ok(world.place(defs.house_small, 110, 100, 2).ok);
  game.update(30 * TICK_MS + 3000);
  saves.flush(true);
  const data = JSON.parse(storage[SAVE_KEY]);
  delete data.accounts;
  delete data.speed;
  storage[SAVE_KEY] = JSON.stringify(data);
  const old = boot('', storage);
  const s = old.state;
  assert.equal(s.tick, data.tick);
  assert.deepEqual([cityTime(s).day, cityTime(s).hour, s.tickMs, s.speed], [1, 0, 0, 1]);
  assert.deepEqual([s.accounts.today.day, s.accounts.today.ticks, s.accounts.today.openingCash], [1, 0, data.money]);
  assert.equal(s.accounts.yesterday, null);
  assert.equal(s.accounts.lifetime.openingCash, data.money);
  assert.equal(s.accounts.today.waste.openingBacklog, data.wasteBacklog);

  // Accounts that disagree with the clock migrate the same way instead of losing the city.
  data.accounts = JSON.parse(storage[SAVE_KEY]).accounts ?? { today: { day: 9 } };
  data.accounts.today = { ...data.accounts.today, ticks: 5 };
  storage[SAVE_KEY] = JSON.stringify(data);
  const odd = boot('', storage);
  assert.equal(odd.world.buildings.size, 1);
  assert.deepEqual([odd.state.accounts.today.ticks, odd.state.accounts.today.openingCash], [0, data.money]);
});

test('T2-5: URL overrides apply once and are stripped; a saved city records a money override', () => {
  const first = boot('?notrees=1&level=3&money=900&energy=20');
  assert.equal(first.replaced, 'https://example.org/LarpYaso/?notrees=1');
  assert.deepEqual([first.state.level, first.state.money, first.state.accounts.today.openingCash], [3, 900, 900]);
  first.state.level = 4; // progress made after the override
  first.saves.flush(true);
  const reload = boot('?notrees=1', first.storage);
  assert.deepEqual([reload.state.level, reload.state.money, reload.replaced], [4, 900, undefined]);
  const debug = boot('?money=50', first.storage);
  const t = debug.state.accounts.today;
  assert.deepEqual([debug.state.money, t.other.adjustments, debug.replaced], [50, -850, 'https://example.org/LarpYaso/']);
  periodOk(t);
});
