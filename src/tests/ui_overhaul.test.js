import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/EventBus.js';
import { Game } from '../core/Game.js';
import { createState } from '../core/GameState.js';
import { PlantManager } from '../core/PlantManager.js';
import { SaveManager, parseGrant } from '../core/SaveManager.js';
import { ThumbnailBakery } from '../render/ThumbnailBakery.js';
import { happinessBadge } from '../ui/hud.js';

function boot(query, storage) {
  const saves = new SaveManager(storage);
  const bus = new EventBus();
  const rewards = [];
  for (const type of ['level:up', 'economy:tick', 'world:placed']) bus.on(type, () => rewards.push(type));
  let href = 'https://example.org/LarpYaso/' + query;
  const game = new Game(bus, saves.boot(bus, new URL(href), (url) => { href = url; }));
  game.start();
  saves.watch(game);
  saves.flush();
  return { game, saves, state: game.state, rewards, href };
}

test('happiness face and accent agree throughout the five bands, including each boundary', () => {
  for (const [lo, hi, face, accent] of [
    [0, 19, '😢', 'coral'], [20, 39, '🙁', 'orange'], [40, 59, '😐', 'amber'],
    [60, 79, '🙂', 'mint'], [80, 100, '😄', 'green'],
  ]) {
    for (let i = lo; i <= hi; i++) assert.deepEqual(happinessBadge(i), { face, accent });
    if (hi < 100) assert.deepEqual(happinessBadge(hi + 0.99), { face, accent });
  }
});

test('get accepts positive amounts and sandbox, and rejects invalid values', () => {
  assert.deepEqual(parseGrant('50000'), { money: 50000, power: 0 });
  assert.deepEqual(parseGrant('0.25'), { money: 0.25, power: 0 });
  assert.deepEqual(parseGrant('sandbox'), { money: 9999, power: 9999 });
  for (const value of [null, '', ' ', '0', '-5', 'Infinity', 'NaN', '4cats', '0x20', '9'.repeat(400)]) {
    assert.equal(parseGrant(value), null);
  }
  assert.equal(boot('?notrees=1&get=-5').state.money, 5000);
});

test('fresh city grants are additive after clear and absolute overrides, with no XP rewards', () => {
  const { state, href, rewards } = boot('?cmd=clear&get=9999&notrees=1&money=25&level=6&energy=50&unlock=4#game');
  assert.deepEqual([state.money, state.metrics.supply, state.level, state.xp], [10024, 50, 6, 0]);
  assert.equal(state.plants.filter(Boolean).length, 4);
  assert.equal(href, 'https://example.org/LarpYaso/?notrees=1&money=25&level=6&energy=50&unlock=4#game');
  assert.deepEqual(rewards, []);
  const sandbox = boot('?notrees=1&get=sandbox');
  assert.deepEqual([sandbox.state.money, sandbox.state.bonusPowerSupply], [14999, 9999]);
  assert.deepEqual(sandbox.rewards, []);
});

test('both grants apply once to a saved city, preserving progression and the next land price', () => {
  const storage = {
    getItem(key) { return this[key]; },
    setItem(key, value) { this[key] = value; },
  };
  const first = boot('?notrees=1&get=10&energy=2&unlock=3&level=4', storage);
  first.game.sim.gainXp(75);
  first.game.bus.emit('state:changed');
  first.saves.flush();
  const added = boot('?get=50000', storage);
  assert.deepEqual([added.state.money, added.state.level, added.state.xp], [55010, 4, 75]);
  assert.deepEqual(added.rewards, []);
  const sandbox = boot('?get=sandbox', storage);
  assert.deepEqual([sandbox.state.money, sandbox.state.metrics.supply, sandbox.state.level, sandbox.state.xp],
    [65009, 10001, 4, 75]);
  assert.deepEqual(sandbox.rewards, []);
  assert.equal(sandbox.game.world.plants.unlockCost(), 7500);
  const reload = boot(new URL(sandbox.href).search, storage);
  assert.deepEqual([reload.state.money, reload.state.bonusPowerSupply], [65009, 10001]);
});

test('P5 is free, only edge neighbours qualify and the eight purchases cost $2,500 through $20,000', () => {
  const state = createState();
  const plants = new PlantManager(state);
  assert.deepEqual(plants.purchasable(), [1, 3, 5, 7]);
  assert.equal(plants.unlock(0).ok, false);
  assert.equal(plants.unlock(4).ok, false);
  assert.equal(state.money, 5000);
  for (const cost of [2500, 5000, 7500, 10000, 12500, 15000, 17500, 20000]) {
    const idx = plants.purchasable().at(-1);
    assert.equal(plants.unlockCost(), cost);
    state.money = cost - 0.01;
    assert.equal(plants.unlock(idx).ok, false);
    assert.equal(state.money, cost - 0.01);
    assert.equal(plants.isUnlocked(idx), false);
    state.money = cost;
    assert.equal(plants.unlock(idx).ok, true);
    assert.equal(state.money, 0);
    assert.equal(plants.unlock(idx).ok, false);
  }
  assert.deepEqual(plants.purchasable(), []);
  assert.equal(plants.unlockCost(), null);
});

test('a sign purchase plays a success cue, a refused purchase plays only an error and grants no XP', () => {
  const { game, state } = boot('?notrees=1');
  const cues = [], signs = [];
  game.bus.on('sfx', ({ name }) => cues.push(name));
  game.bus.on('plant:feedback', (event) => signs.push(event));
  game.bus.emit('cmd:unlockPlant', { idx: 1 });
  game.bus.emit('cmd:unlockPlant', { idx: 0 });
  assert.deepEqual(signs, [{ idx: 1, ok: true }, { idx: 0, ok: false }]);
  assert.deepEqual(cues, ['place', 'error']);
  assert.deepEqual([state.money, state.xp], [2500, 50]);
});

test('a GLB arriving mid-encode refreshes the fallback exactly once on the shared target', async () => {
  const bus = new EventBus();
  const updates = [];
  bus.on('thumbnail:ready', (event) => updates.push(event));
  let finishLoad, finishEncode;
  const loading = new Promise((resolve) => { finishLoad = resolve; });
  const def = { id: 'house', modelPath: 'houses/house.glb' };
  const bakery = new ThumbnailBakery({}, { ensure: () => loading }, bus, [def]);
  const target = bakery.target;
  assert.deepEqual([target.width, target.height], [160, 160]);
  bakery.capture = () => new Promise((resolve) => { finishEncode = resolve; });
  const first = bakery.update();
  finishLoad({});
  await loading;
  assert.equal(bakery.update(), undefined);
  finishEncode('fallback');
  await first;
  bakery.capture = () => 'loaded';
  await bakery.update();
  await bakery.update();
  assert.equal(bakery.target, target);
  assert.deepEqual(updates, [{ id: 'house', url: 'fallback' }, { id: 'house', url: 'loaded' }]);
});
