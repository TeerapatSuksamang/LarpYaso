// Phase 3: two-lane traffic math, dead-end U-turns, citizen scaling, pooling, routing and touch gestures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLES } from '../config/constants.js';
import { TouchTracker } from '../input/touchGesture.js';
import {
  bfsRoute, citizenSpeedFactor, citizenTarget, MAX_CITIZENS, MAX_VEHICLES, mood, ObjectPool, smoothstep,
  unlockedVehicles, vehicleTarget,
} from '../render/crowdMath.js';
import {
  bezier, BLOCK, curveLength, followSpeed, headingYaw, isDeadEnd, lerpAngle, LANE_OFFSET, latX, latZ, leadGap,
  traversal, turnKind, TURN, WALK_OFFSET,
} from '../render/laneMath.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);
const pt = () => ({ x: 0, z: 0, tx: 0, tz: 0 });

// ---------- two lanes ----------
test('lane offset is on the right of the heading, so opposing traffic is 2×offset apart', () => {
  // heading east (1,0): right-hand side is south (+z). Heading west is the mirror.
  near(latX(1, 0, LANE_OFFSET), 0); near(latZ(1, 0, LANE_OFFSET), LANE_OFFSET);
  near(latX(-1, 0, LANE_OFFSET), 0); near(latZ(-1, 0, LANE_OFFSET), -LANE_OFFSET);
  // heading south (0,1): right is west; heading north: east
  near(latX(0, 1, LANE_OFFSET), -LANE_OFFSET);
  near(latX(0, -1, LANE_OFFSET), LANE_OFFSET);
  const east = new Float64Array(8);
  const west = new Float64Array(8);
  traversal(east, 10, 10, 1, 0, 1, 0, LANE_OFFSET);
  traversal(west, 10, 10, -1, 0, -1, 0, LANE_OFFSET);
  const a = pt(); const b = pt();
  bezier(east, 0.5, a); bezier(west, 0.5, b);
  near(Math.abs(a.z - b.z), 2 * LANE_OFFSET);
  assert.ok(LANE_OFFSET < 1.2 && WALK_OFFSET > 1.2 && WALK_OFFSET < 2, 'cars on the street, walkers on the sidewalk');
});

test('straight blocks join end to end (no gaps between neighbouring blocks)', () => {
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const a = new Float64Array(8);
    const b = new Float64Array(8);
    traversal(a, 50, 50, dx, dz, dx, dz, LANE_OFFSET);
    traversal(b, 50 + dx * BLOCK, 50 + dz * BLOCK, dx, dz, dx, dz, LANE_OFFSET);
    near(a[6], b[0]); near(a[7], b[1]);
    near(curveLength(a), BLOCK, 1e-6);
  }
});

test('90° turns leave the right lane tangentially and arrive tangentially', () => {
  const c = new Float64Array(8);
  assert.equal(traversal(c, 0, 0, 1, 0, 0, 1, LANE_OFFSET), TURN.TURN); // east then south
  const s = pt(); const e = pt();
  bezier(c, 0, s); bezier(c, 1, e);
  near(s.tx, 1); near(s.tz, 0);
  near(e.tx, 0); near(e.tz, 1);
  near(s.x, -BLOCK / 2); near(s.z, LANE_OFFSET);
  near(e.x, -LANE_OFFSET); near(e.z, BLOCK / 2); // south-heading lane is on the west side
  const mid = pt();
  bezier(c, 0.5, mid);
  assert.ok(mid.x > -BLOCK / 2 && mid.z < BLOCK / 2, 'stays inside the block while turning');
});

// ---------- dead ends and U-turns ----------
test('dead end = exactly one connected neighbour', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(isDeadEnd), [false, true, false, false, false]);
});

test('U-turn swings from the incoming lane to the opposite lane through a smooth 180° arc', () => {
  const c = new Float64Array(8);
  const cx = 6;
  const cz = 6;
  assert.equal(turnKind(0, -1, 0, 1), TURN.U);
  traversal(c, cx, cz, 0, -1, 0, 1, LANE_OFFSET); // driving north into a dead end, coming back south
  const s = pt(); const e = pt();
  bezier(c, 0, s); bezier(c, 1, e);
  // enters on the east lane and leaves on the west lane of the same entry boundary
  near(s.x, cx + LANE_OFFSET); near(e.x, cx - LANE_OFFSET);
  near(s.z, cz + BLOCK / 2); near(e.z, cz + BLOCK / 2);
  assert.ok(Math.abs(s.x - e.x) - 2 * LANE_OFFSET < 1e-9);
  near(s.tx, 0); near(s.tz, -1); // heading north in
  near(e.tx, 0); near(e.tz, 1); // heading south out: exactly 180°
  // heading rotates monotonically through west, never snaps, and never leaves the block
  let prev = headingYaw(s.tx, s.tz);
  let total = 0;
  const p = pt();
  for (let i = 1; i <= 40; i++) {
    bezier(c, i / 40, p);
    const yaw = headingYaw(p.tx, p.tz);
    const step = Math.atan2(Math.sin(yaw - prev), Math.cos(yaw - prev));
    assert.ok(Math.abs(step) < 0.35, 'no snapping heading');
    total += step;
    prev = yaw;
    assert.ok(p.z >= cz - BLOCK / 2 && p.z <= cz + BLOCK / 2 + 1e-9 && Math.abs(p.x - cx) <= BLOCK / 2, 'inside block');
  }
  near(Math.abs(total), Math.PI, 1e-6);
  // the loop goes deeper than the entry boundary, i.e. an arc, not a flip on the spot
  let far = Infinity;
  for (let i = 0; i <= 20; i++) { bezier(c, i / 20, p); far = Math.min(far, p.z); }
  assert.ok(far < cz, 'arc reaches past the block centre');
});

// ---------- spacing ----------
test('followSpeed: stop inside the stop gap, free beyond the slow gap, linear between', () => {
  assert.equal(followSpeed(1, 2, 1.5, 3), 0);
  assert.equal(followSpeed(5, 2, 1.5, 3), 2);
  near(followSpeed(2.25, 2, 1.5, 3), 1);
});

test('leadGap: only a car ahead in the same lane counts', () => {
  near(leadGap(0, 0, 1, 0, 2, 0, 1, 0), 2);
  assert.equal(leadGap(0, 0, 1, 0, -2, 0, 1, 0), Infinity, 'behind');
  assert.equal(leadGap(0, 0, 1, 0, 2, 1.2, 1, 0), Infinity, 'other lane');
  assert.equal(leadGap(0, 0, 1, 0, 2, 0, -1, 0), Infinity, 'oncoming');
  assert.equal(leadGap(0, 0, 1, 0, 9, 0, 1, 0), Infinity, 'too far');
});

test('lerpAngle takes the short way round', () => {
  assert.ok(Math.abs(lerpAngle(3.0, -3.0, 0.5)) > 3.0, 'does not swing through 0');
});

// ---------- vehicles by level ----------
test('vehicle tiers come from VEHICLES and unlock with the level (definitions unchanged)', () => {
  assert.equal(VEHICLES.length, 8);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((l) => unlockedVehicles(VEHICLES, l).length), [2, 3, 4, 5, 6, 8]);
  assert.ok(unlockedVehicles(VEHICLES, 1).every((v) => v.unlockLevel === 1));
});

test('vehicle target grows with roads, buildings and level, and never exceeds the pool', () => {
  assert.equal(vehicleTarget(1, 5, 6), 0, 'no traffic without a road network');
  assert.equal(vehicleTarget(20, 0, 6), 0, 'no traffic in an empty city');
  assert.ok(vehicleTarget(20, 8, 1) < vehicleTarget(20, 8, 6));
  assert.ok(vehicleTarget(20, 4, 3) < vehicleTarget(20, 20, 3));
  assert.equal(vehicleTarget(500, 500, 6), MAX_VEHICLES);
  assert.ok(MAX_VEHICLES <= 30 && MAX_CITIZENS <= 50);
});

// ---------- citizens ----------
test('citizen target scales smoothly with population and happiness, and respects the cap', () => {
  assert.equal(citizenTarget(0, 90), 0);
  let prev = 0;
  for (const pop of [5, 15, 30, 75, 150, 400, 2000]) {
    const n = citizenTarget(pop, 90);
    assert.ok(n >= prev && n >= 1 && n <= MAX_CITIZENS, `pop ${pop} -> ${n}`);
    prev = n;
  }
  assert.equal(citizenTarget(100000, 100), MAX_CITIZENS);
  assert.ok(citizenTarget(75, 100) > citizenTarget(75, 40), 'happy cities are livelier');
  assert.ok(citizenTarget(75, 40) > citizenTarget(75, 0) || citizenTarget(75, 0) >= 1);
  assert.ok(citizenTarget(75, 90, 20) < citizenTarget(75, 90, 100), 'heavy smog keeps people indoors');
  assert.ok(citizenTarget(NaN, NaN) === 0);
});

test('mood and pace: sad or smoggy cities walk a little slower, never below 70%', () => {
  assert.ok(mood(100, 100) > mood(30, 100));
  assert.ok(mood(80, 100) > mood(80, 10));
  assert.ok(citizenSpeedFactor(100, 100) > citizenSpeedFactor(0, 0));
  assert.ok(citizenSpeedFactor(0, 0) >= 0.7 && citizenSpeedFactor(100, 100) <= 1);
  near(smoothstep(0), 0); near(smoothstep(1), 1); near(smoothstep(0.5), 0.5); near(smoothstep(2), 1);
});

// ---------- pooling ----------
test('pool acquires, recycles and never grows past its size', () => {
  let created = 0;
  const pool = new ObjectPool((i) => ({ i, n: created++ }), 3);
  assert.equal(created, 3);
  const a = pool.acquire(); const b = pool.acquire(); const c = pool.acquire();
  assert.ok(a && b && c && new Set([a, b, c]).size === 3);
  assert.equal(pool.acquire(), null, 'exhausted');
  assert.equal(pool.active.length, 3);
  assert.ok(pool.release(b));
  assert.equal(pool.release(b), false, 'double release ignored');
  assert.equal(pool.active.length, 2);
  assert.equal(pool.acquire(), b, 'released item is reused');
  for (let i = 0; i < 1000; i++) pool.release(pool.acquire() ?? pool.active[0]);
  assert.equal(created, 3, 'nothing is allocated after start-up');
  assert.equal(pool.size, 3);
});

// ---------- routing ----------
test('bfsRoute finds the shortest block path and respects missing roads', () => {
  const roads = new Set(['0,0', '1,0', '2,0', '2,1', '2,2', '0,1']);
  const has = (x, z) => roads.has(`${x},${z}`);
  assert.deepEqual(bfsRoute(has, 0, 0, 2, 2), [0, 0, 1, 0, 2, 0, 2, 1, 2, 2]);
  assert.deepEqual(bfsRoute(has, 0, 0, 0, 0), [0, 0]);
  assert.equal(bfsRoute(has, 0, 0, 5, 5), null, 'unknown goal');
  roads.delete('2,1');
  assert.equal(bfsRoute(has, 0, 0, 2, 2), null, 'demolished link splits the route');
  roads.add('3,3');
  assert.equal(bfsRoute(has, 0, 0, 3, 3), null, 'diagonal-only neighbours are not connected');
  assert.deepEqual(bfsRoute(has, 0, 0, 0, 1), [0, 0, 0, 1]);
});

// ---------- touch ----------
test('touch: a still tap acts, a drag pans and never acts, a pinch zooms and never acts', () => {
  const t = new TouchTracker(8);
  t.down(1, 100, 100);
  assert.equal(t.move(1, 102, 101), null, 'jitter inside the slop is ignored');
  assert.equal(t.up(1), 'tap');

  t.down(1, 100, 100);
  const first = t.move(1, 130, 100);
  assert.equal(first.type, 'pan');
  assert.equal(first.dx, 30, 'first pan includes the slop distance, so it does not jump');
  const next = t.move(1, 140, 95);
  assert.deepEqual([next.dx, next.dy], [10, -5]);
  assert.equal(t.up(1), null, 'releasing after a drag never places or selects');

  t.down(1, 100, 100);
  t.down(2, 200, 100);
  const spread = t.move(2, 300, 100);
  assert.equal(spread.type, 'pinch');
  near(spread.factor, 2, 1e-9);
  near(spread.cx, 200);
  assert.equal(t.up(2), null);
  assert.equal(t.move(1, 120, 100).type, 'pan', 'remaining finger keeps panning');
  assert.equal(t.up(1), null, 'a finger lifted from a pinch is never a tap');

  t.down(1, 5, 5);
  assert.equal(t.up(1), 'tap', 'state resets between gestures');
  assert.equal(t.up(9), null, 'unknown pointer is ignored');
});

test('touch: cancel clears a gesture', () => {
  const t = new TouchTracker();
  t.down(1, 0, 0);
  t.cancel();
  assert.equal(t.count, 0);
  t.down(2, 10, 10);
  assert.equal(t.up(2), 'tap');
});
