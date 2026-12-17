import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BUILDINGS, BUILDING_BY_ID as defs } from '../data/buildings.js';
import { Game } from '../core/Game.js';
import { EventBus } from '../core/EventBus.js';
import { Simulation } from '../core/Simulation.js';
import { createState } from '../core/GameState.js';
import { SaveManager } from '../core/SaveManager.js';

test('GDD 4.1 lists the price and population gate for every item', () => {
  const rows = readFileSync(new URL('../../Little_Big_Earth_GDD_EN.md', import.meta.url), 'utf8')
    .split(/\r?\n/).map(line => line.split('|').map(c => c.trim()));
  for (const def of BUILDINGS) {
    const row = rows.find(c => c[1]?.replace(/^\d+\s+/, '') === def.en);
    assert.deepEqual(row?.slice(2, 4), ['$' + def.cost.toLocaleString('en-US'), String(def.unlockPopulation)], def.id);
  }
});

test('high level cannot bypass population and a peak survives departures and reload', () => {
  const storage = { getItem() { return this.raw; }, setItem(_, raw) { this.raw = raw; }, removeItem() { delete this.raw; } };
  function load() {
    const bus = new EventBus();
    const saves = new SaveManager(storage);
    const game = new Game(bus, saves.boot(bus, new URL('https://example.org/?notrees=1&level=9&growth=0')));
    game.start();
    saves.watch(game);
    return { game, saves };
  }
  const { game, saves } = load();
  for (const x of [80, 84]) assert.ok(game.world.place(defs.house_small, x, 100, 2).ok);
  game.setTool('build', 'house_medium');
  assert.equal(game.state.tool.type, 'select');
  assert.equal(game.world.place(defs.house_medium, 100, 100, 2).ok, false);
  assert.ok(game.world.place(defs.house_small, 88, 100, 2).ok);
  game.world.demolish(game.world.entityAt(88, 100));
  saves.flush(true);
  const next = load().game;
  assert.deepEqual([next.state.residents, next.state.peakPopulation], [10, 15]);
  assert.ok(next.world.place(defs.house_medium, 100, 100, 2).ok);
  next.reset();
  assert.deepEqual([next.state.peakPopulation, next.state.completed], [0, false]);
});

test('growth from starter budget can finance 1,000 people and continued play', () => {
  // Simulate operating cash and purchases on existing frontage, without map geometry.
  const state = createState({ growth: true });
  const records = [];
  const bus = new EventBus();
  let wins = 0;
  bus.on('city:won', () => wins++);
  const sim = new Simulation(state, { list: () => records }, bus);
  function buy(defId) {
    const def = defs[defId];
    assert.ok(state.peakPopulation >= def.unlockPopulation);
    assert.ok(state.money >= def.cost);
    state.money -= def.cost;
    records.push({ defId, id: records.length + 1, active: true });
    sim.recalc();
  }
  for (const id of ['house_small','house_small','house_small','wind','grocery','factory_mfg']) buy(id);
  for (let i = 0; i < 5; i++) sim.tick();
  assert.equal(state.residents, 5);
  buy('incinerator');
  for (let t = 0; t < 3600 && !wins; t++) {
    sim.tick();
    const m = state.metrics;
    if (m.population < 15 || m.growth.vacancies > 0 || m.population === 1000) continue;
    const home = m.population < 100 ? 'house_medium' : 'house_large';
    if (state.money < defs[home].cost + defs.wind.cost) continue;
    if (m.demand + defs[home].stats.demand > m.plantSupply) buy('wind');
    buy(home);
  }
  assert.equal(wins, 1);
  assert.equal(state.completed, true);
  for (let i = 0; i < 10; i++) sim.tick();
  assert.equal(state.metrics.population, 1000);
  assert.equal(state.metrics.breakdown.tax, 500);
  assert.equal(state.metrics.growth.homes, 0);
  assert.equal(Object.values(state.metrics.growth.occupancy).reduce((a, b) => a + b), 1000);
  state.growth = false;
  records.at(-1).active = false;
  sim.recalc();
  assert.ok(state.residents < 1000);
  records.at(-1).active = true;
  sim.recalc();
  assert.equal(state.residents, 1000);
  assert.equal(wins, 1);
});

test('a city with 1,020 actual beds wins once and restores at 1,000', () => {
  const storage = { getItem() { return this.raw; }, setItem(_, raw) { this.raw = raw; } };
  let wins = 0;
  function load(query) {
    const bus = new EventBus();
    bus.on('city:won', () => wins++);
    const saves = new SaveManager(storage);
    const game = new Game(bus, saves.boot(bus, new URL('https://example.org/' + query)));
    game.start();
    saves.watch(game);
    return { game, saves };
  }
  const { game, saves } = load('?notrees=1&money=100000&growth=0');
  game.state.peakPopulation = 100;
  const w = game.world;
  for (let bz = 25; bz <= 28; bz++) assert.ok(w.placeRoad(21, bz).ok);
  for (let bx = 22; bx <= 38; bx++) assert.ok(w.placeRoad(bx, 28).ok);
  for (const [z, rot] of [[91,0],[100,2],[107,0],[116,2]]) {
    for (let x = 88; x <= 152 && w.buildings.size < 34; x += 6) {
      if (w.validate(defs.house_large, x, z, rot).ok) w.place(defs.house_large, x, z, rot);
    }
  }
  assert.equal(w.buildings.size, 34);
  assert.equal(wins, 1);
  saves.flush(true);
  const restored = load('');
  assert.equal(restored.game.state.residents, 1000);
  assert.equal(restored.game.state.completed, true);
  assert.equal(wins, 1);
  restored.saves.flush(true);
  const legacy = JSON.parse(storage.raw);
  delete legacy.completed;
  delete legacy.peakPopulation;
  legacy.residents = 1020;
  storage.raw = JSON.stringify(legacy);
  const migrated = load('');
  assert.equal(migrated.game.state.residents, 1000);
  assert.equal(wins, 2);
  migrated.saves.flush(true);
});
