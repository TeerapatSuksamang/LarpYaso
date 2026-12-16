// Phase 2B: eco atmosphere helpers, HUD breakdown data and procedural audio (mute, throttle, events).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/EventBus.js';
import { Game } from '../core/Game.js';
import { createState } from '../core/GameState.js';
import { computeBreakdown } from '../core/ScoreBreakdown.js';
import { MUTE_KEY, SOUND_NAMES, SoundManager, THROTTLE_MS } from '../core/SoundManager.js';
import { Simulation } from '../core/Simulation.js';
import { BUILDING_BY_ID as defs } from '../data/buildings.js';
import {
  ecoProfile, ecoTier, lerpColor, MAX_SMOG_CLOUDS, MAX_WISPS, SMOG_POOL, spriteBudget, stepProfile,
} from '../render/ecoProfile.js';

function cityOf(ids, overrides = {}) {
  const state = Object.assign(createState(), overrides);
  const list = ids.map((defId, id) => ({ id, defId, active: true }));
  const sim = new Simulation(state, { list: () => list }, new EventBus());
  sim.recalc();
  return { state, list, sim };
}

const memory = () => ({ getItem(k) { return this[k] ?? null; }, setItem(k, v) { this[k] = v; } });

// ---------- atmosphere ----------
test('eco tiers: 75–100 clean, 40–74 hazy, 0–39 smog', () => {
  assert.deepEqual([100, 75, 74, 40, 39, 0].map(ecoTier), ['clean', 'clean', 'hazy', 'hazy', 'smog', 'smog']);
});

test('clean sky has no fog or smog; heavy smog is foggy, dim, murky and cloudy', () => {
  const clean = ecoProfile(100);
  const smog = ecoProfile(0);
  assert.equal(clean.fog, 0);
  assert.equal(clean.smog, 0);
  assert.equal(clean.wisp, 0);
  assert.equal(clean.water, 0xffffff);
  assert.ok(smog.fog > ecoProfile(50).fog && ecoProfile(50).fog > 0);
  assert.ok(smog.sunI < ecoProfile(50).sunI && ecoProfile(50).sunI < clean.sunI);
  assert.equal(smog.smog, 1);
  assert.notEqual(smog.water, clean.water);
});

test('profile interpolates monotonically between keyframes and survives bad input', () => {
  let prevFog = -1;
  for (let eco = 100; eco >= 0; eco -= 5) {
    const p = ecoProfile(eco);
    assert.ok(p.fog >= prevFog, `fog never decreases as eco falls (eco ${eco})`);
    prevFog = p.fog;
  }
  assert.equal(ecoProfile(NaN).tier, 'clean');
  assert.equal(ecoProfile(-50).eco, 0);
  assert.equal(ecoProfile(500).eco, 100);
  assert.equal(lerpColor(0x000000, 0xffffff, 0.5), 0x808080);
});

test('per-frame smoothing approaches the target without overshoot and never snaps', () => {
  const target = ecoProfile(0);
  let cur = ecoProfile(100);
  const first = stepProfile(cur, target, 1 / 60);
  assert.ok(first.fog > 0 && first.fog < target.fog);
  for (let i = 0; i < 600; i++) cur = stepProfile(cur, target, 1 / 60);
  assert.ok(Math.abs(cur.fog - target.fog) < 1e-4);
  assert.equal(cur.tier, 'smog');
  assert.equal(stepProfile(cur, target, 0).fog, cur.fog);
});

test('sprite pool: at most 20 shared sprites, wisps need polluters, none when clean', () => {
  assert.deepEqual(spriteBudget(ecoProfile(100), 5), { wisps: 0, clouds: 0 });
  const hazy = spriteBudget(ecoProfile(55), 3);
  assert.ok(hazy.wisps > 0 && hazy.wisps <= 3 && hazy.clouds === 0);
  const smog = spriteBudget(ecoProfile(0), 50);
  assert.equal(smog.wisps, MAX_WISPS);
  assert.equal(smog.clouds, MAX_SMOG_CLOUDS);
  assert.ok(smog.wisps + smog.clouds <= SMOG_POOL && SMOG_POOL <= 20);
  assert.equal(spriteBudget(ecoProfile(0), 0).wisps, 0);
});

// ---------- tooltip data ----------
test('breakdown mirrors the simulation: eco, happiness multiplier and no School', () => {
  const { state, list } = cityOf(['house_medium', 'grocery', 'factory_chem', 'coal', 'park', 'park']);
  const b = computeBreakdown(state, list);
  const m = state.metrics;
  assert.equal(b.eco.score, Math.round(m.environment));
  assert.equal(b.happiness.score, m.happiness);
  assert.equal(b.happiness.mult, m.happinessMult);
  assert.equal(b.health.mult, m.healthMult);
  assert.ok(b.eco.minus.some((l) => l.label.includes(defs.factory_chem.th) && l.value === 30));
  assert.ok(b.eco.minus.some((l) => l.label.includes(defs.coal.th) && l.value === defs.coal.stats.pollution));
  assert.ok(b.eco.plus.some((l) => l.label.includes(defs.park.th) && l.label.includes('×2') && l.value === 6));
  assert.ok(b.happiness.plus.some((l) => l.label.includes(defs.park.th) && l.value === 10));
  const all = JSON.stringify(b);
  assert.ok(!all.includes('โรงเรียน') && !all.toLowerCase().includes('school'));
  for (const k of ['eco', 'happiness', 'health']) assert.ok(b[k].tip.length > 5 && !b[k].tip.includes('\n'));
});

test('breakdown lists waste processing, overflow, deforestation and the power penalty', () => {
  const { state, list } = cityOf(['house_large', 'house_large', 'incinerator', 'recycling_center'], {
    wasteBacklog: 130, deforestationPollution: 2, bonusPowerSupply: 0,
  });
  const b = computeBreakdown(state, list);
  assert.ok(b.eco.minus.some((l) => l.label.includes('ตัดต้นไม้') && l.value === 2));
  assert.ok(b.eco.minus.some((l) => l.label.includes('เผา/รีไซเคิล')) || state.metrics.waste.burned + state.metrics.waste.recycled === 0);
  assert.ok(b.happiness.minus.some((l) => l.label.includes('ไฟไม่พอ')), 'blackout penalty shown when demand exceeds supply');
  assert.ok(b.happiness.minus.some((l) => l.label.includes('ขยะ')), 'waste band penalty shown');
  assert.ok(b.eco.tip.includes('ขยะ') || b.eco.tip.includes('เตาเผา'));
  const clean = cityOf(['house_small', 'park']);
  const cb = computeBreakdown(clean.state, clean.list);
  assert.equal(cb.eco.minus.length, 0);
  assert.equal(cb.eco.score, 100);
});

test('multiplier range shown in the HUD stays within 0.50x–1.10x', () => {
  for (const ids of [['house_small'], ['house_large', 'coal', 'factory_chem', 'factory_chem']]) {
    const { state, list } = cityOf(ids);
    const b = computeBreakdown(state, list);
    for (const k of ['happiness', 'health']) assert.ok(b[k].mult >= 0.5 && b[k].mult <= 1.1);
  }
});

// ---------- audio ----------
function fakeContext() {
  const log = { oscillators: 0, noise: 0, resumed: 0 };
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = () => ({ connect() {}, start() {}, stop() {}, gain: param(), frequency: param(), type: '', buffer: null });
  return {
    log,
    ctx: {
      state: 'suspended', currentTime: 0, sampleRate: 8000, destination: {},
      resume() { log.resumed++; this.state = 'running'; return Promise.resolve(); },
      createGain: node,
      createOscillator() { log.oscillators++; return node(); },
      createBiquadFilter: node,
      createBufferSource() { log.noise++; return node(); },
      createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
    },
  };
}

test('audio stays silent and lazy until the first gesture unlocks it', () => {
  const bus = new EventBus();
  let created = 0;
  const f = fakeContext();
  const sm = new SoundManager(bus, { createContext: () => { created++; return f.ctx; } });
  bus.emit('sfx', { name: 'place' });
  assert.equal(created, 0);
  assert.equal(f.log.oscillators, 0);
  assert.ok(sm.unlock());
  assert.equal(created, 1);
  sm.unlock();
  assert.equal(created, 1, 'context is created once');
  assert.equal(f.log.resumed, 1);
  bus.emit('sfx', { name: 'place' });
  assert.ok(f.log.oscillators > 0);
});

test('every sound plays, unknown names are ignored, throttling limits road spam', () => {
  const bus = new EventBus();
  const f = fakeContext();
  let t = 1000;
  const sm = new SoundManager(bus, { createContext: () => f.ctx, now: () => t });
  sm.unlock();
  for (const name of SOUND_NAMES) {
    t += 1000;
    assert.ok(sm.play(name), name);
  }
  assert.deepEqual(SOUND_NAMES.sort(), ['chopTree', 'demolish', 'error', 'levelUp', 'move', 'place', 'rotate', 'road', 'tickIncome'].sort());
  assert.equal(sm.play('nope'), false);
  t += 1000;
  assert.ok(sm.play('road'));
  t += THROTTLE_MS.road - 1;
  assert.equal(sm.play('road'), false, 'drag spam is throttled');
  t += 2;
  assert.ok(sm.play('road'));
});

test('events drive sounds: income only when net > 0, level-up, errors from the game', () => {
  const bus = new EventBus();
  const f = fakeContext();
  let t = 0;
  const sm = new SoundManager(bus, { createContext: () => f.ctx, now: () => (t += 5000) });
  sm.unlock();
  const played = [];
  const orig = sm.play.bind(sm);
  sm.play = (n) => { played.push(n); return orig(n); };
  bus.emit('economy:tick', { income: 10, net: -3, xp: 5 });
  assert.deepEqual(played, []);
  bus.emit('economy:tick', { income: 10, net: 4, xp: 5 });
  bus.emit('level:up', { level: 2, bonus: 500 });
  assert.deepEqual(played, ['tickIncome', 'levelUp']);

  const game = new Game(bus, {});
  game.start();
  played.length = 0;
  game.toast('ผิดพลาด', 'err');
  game.toast('ok', 'ok');
  assert.deepEqual(played, ['error']);
});

test('mute persists in storage, reloads, and announces itself to the HUD', () => {
  const storage = memory();
  const bus = new EventBus();
  const seen = [];
  bus.on('audio:changed', (e) => seen.push(e.muted));
  const f = fakeContext();
  const sm = new SoundManager(bus, { storage, createContext: () => f.ctx });
  sm.unlock();
  assert.equal(sm.muted, false);
  bus.emit('cmd:toggleMute');
  assert.equal(storage[MUTE_KEY], '1');
  assert.equal(sm.play('place'), false, 'muted plays nothing');
  assert.equal(f.log.oscillators, 0);
  const again = new SoundManager(new EventBus(), { storage, createContext: () => f.ctx });
  assert.equal(again.muted, true, 'mute survives a reload');
  bus.emit('cmd:toggleMute');
  assert.equal(storage[MUTE_KEY], '0');
  assert.deepEqual(seen, [true, false]);
  assert.ok(sm.play('place'));
});

test('audio is safe without Web Audio or with broken storage', () => {
  const bus = new EventBus();
  const sm = new SoundManager(bus, {
    storage: { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } },
  });
  assert.equal(sm.unlock(), false);
  assert.equal(sm.play('place'), false);
  assert.doesNotThrow(() => bus.emit('cmd:toggleMute'));
  const broken = new SoundManager(new EventBus(), { createContext: () => { throw new Error('no audio'); } });
  assert.equal(broken.unlock(), false);
});
