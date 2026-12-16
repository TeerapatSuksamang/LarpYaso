import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/EventBus.js';
import { Game } from '../core/Game.js';
import { SAVE_KEY, SaveManager } from '../core/SaveManager.js';
import { cityHours, cityTime } from '../core/CityClock.js';
import { lightingAt } from '../render/lighting.js';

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
  const ticks = [];
  bus.on('economy:tick', (e) => ticks.push(e));
  game.start();
  saves.watch(game);
  return { game, state: game.state, saves, storage, ticks };
}

// Advance real time in 50 ms frames, as the browser loop would.
function run(game, seconds, frameMs = 50) {
  for (let i = 0; i < Math.round((seconds * 1000) / frameMs); i++) game.update(frameMs);
}

// Largest change of any lighting channel between two hours.
function lightJump(h0, h1) {
  const a = lightingAt(h0);
  const b = lightingAt(h1);
  let d = 0;
  for (const k of Object.keys(a)) {
    const va = typeof a[k] === 'number' ? [a[k]] : Array.isArray(a[k]) ? a[k] : Object.values(a[k]);
    const vb = typeof b[k] === 'number' ? [b[k]] : Array.isArray(b[k]) ? b[k] : Object.values(b[k]);
    va.forEach((v, i) => { d = Math.max(d, Math.abs(v - vb[i])); });
  }
  return d;
}

for (const speed of [1, 2]) {
  test(`acceptance 12: phases and Day 2 rollover at ${speed}x`, () => {
    const { game, state, ticks } = boot();
    game.setSpeed(speed);
    const s = (t) => t / speed;
    assert.deepEqual(cityTime(state), { day: 1, hourOfDay: 0, hour: 0, minute: 0, phase: 'night' });
    run(game, s(50));
    assert.equal(cityTime(state).phase, 'sunrise');
    assert.equal(`${cityTime(state).hour}:${cityTime(state).minute}`, '5:0');
    run(game, s(20));
    assert.equal(cityTime(state).phase, 'day');
    run(game, s(100));
    assert.equal(cityTime(state).phase, 'sunset');
    run(game, s(20));
    assert.equal(cityTime(state).phase, 'night');
    assert.equal(ticks.length, 19, 'one settlement per city hour');
    run(game, s(49.9));
    assert.equal(cityTime(state).day, 1);
    const before = cityTime(state).hourOfDay;
    run(game, s(0.1));
    assert.deepEqual(cityTime(state), { day: 2, hourOfDay: 0, hour: 0, minute: 0, phase: 'night' });
    assert.equal(ticks.length, 24, 'midnight pays exactly once');
    assert.equal(state.tick, 24);
    assert.ok(lightJump(before, 0) < 0.01, 'no flash at the date change');
  });
}

test('lighting is continuous across every phase boundary and midnight', () => {
  for (const h of [0, 5, 6, 7, 12, 17, 18, 19, 24]) {
    assert.ok(lightJump(h - 1e-4, h + 1e-4) < 1e-3, `jump at ${h}:00`);
  }
  for (let h = 0; h < 24; h += 0.01) assert.ok(lightJump(h, h + 0.01) < 0.06, `step at ${h}`);
  assert.deepEqual(lightingAt(24), lightingAt(0));
  // Night is dark and lamp-lit; noon is bright with the shortest shadows.
  const night = lightingAt(2);
  const noon = lightingAt(12);
  assert.equal(night.lamps, 1);
  assert.equal(noon.lamps, 0);
  assert.ok(noon.sunDir.y > lightingAt(9).sunDir.y && noon.sunDir.y > lightingAt(15).sunDir.y);
  assert.ok(night.hemiIntensity >= 0.9, 'streets stay visible at night');
  const { sunDir: _a, ...late } = lightingAt(23);
  const { sunDir: _b, ...early } = lightingAt(3);
  assert.deepEqual(early, late, 'the sky stays dark across the date change (only the moon moves)');
  assert.ok(lightingAt(5.5).sky[0] > lightingAt(5).sky[0], 'it brightens after 05:00');
});

test('pause holds and speed changes keep the exact city time', () => {
  const { game, state, ticks } = boot();
  run(game, 33.3);
  const held = cityHours(state);
  assert.ok(Math.abs(held - 3.33) < 1e-9);
  game.setSpeed(0);
  run(game, 60);
  assert.equal(cityHours(state), held);
  assert.equal(ticks.length, 3);
  game.setSpeed(2);
  run(game, 0.1);
  assert.ok(Math.abs(cityHours(state) - (held + 0.02)) < 1e-9);
  game.setSpeed(1);
  run(game, 0.1);
  assert.ok(Math.abs(cityHours(state) - (held + 0.03)) < 1e-9);
  // A long frame crossing several boundaries settles each hour in order.
  const order = [];
  game.bus.on('economy:tick', () => order.push(state.tick));
  game.update(35000);
  assert.deepEqual(order, [4, 5, 6]);
});

test('save and reload during sunset restores the same time and light without offline earnings', () => {
  const { game, state, saves, storage, ticks } = boot();
  run(game, 175.4); // 17:32 on Day 1
  saves.flush(true);
  const saved = { hours: cityHours(state), money: state.money, tick: state.tick };
  const data = JSON.parse(storage[SAVE_KEY]);
  assert.equal(data.schemaVersion, 2);
  assert.deepEqual(data.clock, { day: 1, tickMs: state.tickMs, originTick: 0 });

  const back = boot(storage, '');
  assert.equal(cityHours(back.state), saved.hours);
  assert.equal(cityTime(back.state).phase, 'sunset');
  assert.deepEqual(lightingAt(cityTime(back.state).hourOfDay), lightingAt(saved.hours));
  assert.equal(back.state.money, saved.money);
  assert.equal(back.state.tick, saved.tick);
  assert.equal(ticks.length, 17);
  // The rest of the hour still has to be played: the next settlement comes after 4.6 s, not at once.
  run(back.game, 4.5);
  assert.equal(back.ticks.length, 0);
  run(back.game, 0.1);
  assert.equal(back.ticks.length, 1);
});

test('older saves without a clock start at Day 1 00:00 and bad clocks are rejected', () => {
  const { game, saves, storage } = boot();
  for (let i = 0; i < 30; i++) game.sim.tick();
  saves.flush(true);
  const data = JSON.parse(storage[SAVE_KEY]);
  delete data.clock;
  storage[SAVE_KEY] = JSON.stringify(data);
  const old = boot(storage, '');
  assert.equal(old.state.tick, 30);
  assert.deepEqual(cityTime(old.state), { day: 1, hourOfDay: 0, hour: 0, minute: 0, phase: 'night' });

  for (const clock of [{ tickMs: -1, originTick: 0 }, { tickMs: 10000, originTick: 0 }, { tickMs: 0, originTick: 31 }]) {
    storage[SAVE_KEY] = JSON.stringify({ ...data, money: 1234, clock });
    assert.equal(boot(storage).state.money, 5000);
  }
  // Reset restarts the clock.
  run(old.game, 12);
  old.game.reset();
  assert.equal(cityHours(old.state), 0);
});
