import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/EventBus.js';
import { Game } from '../core/Game.js';
import { SaveManager } from '../core/SaveManager.js';
import { Settings } from '../core/Settings.js';
import { Music } from '../audio/Music.js';

function memory() {
  const data = new Map();
  return {
    getItem: (key) => data.get(key),
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
}

test('start menu distinguishes fresh, saved and cleared cities', () => {
  const storage = memory();
  const saves = new SaveManager(storage);
  const bus = new EventBus();
  const boot = (query = '') => saves.boot(bus, new URL('https://example.org/?notrees=1' + query));
  const first = boot();
  assert.equal(first.fresh, true);
  const game = new Game(bus, first);
  game.start();
  saves.watch(game);
  saves.flush(true);
  assert.equal(boot().fresh, false);
  assert.equal(boot('&cmd=clear').fresh, true);
});

test('music switch survives reload independently of master audio', () => {
  const storage = memory();
  const settings = new Settings(new EventBus(), storage);
  settings.set('music', false);
  const restored = new Settings(new EventBus(), storage);
  assert.equal(restored.get('music'), false);
  assert.equal(restored.get('sound'), true);
});

test('music waits for audio unlock, respects pause and mute, and skips missed beats', () => {
  const calls = [];
  const sound = { enabled: true, settings: new Settings(new EventBus()), tone: (...args) => calls.push(args) };
  const music = new Music(sound);
  music.update(true);
  sound.ctx = { state: 'suspended', currentTime: 1 };
  music.update(true);
  sound.ctx.state = 'running';
  music.update(false);
  assert.equal(calls.length, 0);
  music.update(true);
  assert.equal(calls.length, 2);
  sound.ctx.currentTime = 100;
  sound.settings.set('music', false);
  music.update(true);
  sound.settings.set('music', true);
  sound.enabled = false;
  music.update(true);
  assert.equal(calls.length, 2);
  sound.enabled = true;
  music.update(true);
  assert.equal(calls.length, 3);
  assert.ok(calls.at(-1)[1] >= 100);
});
