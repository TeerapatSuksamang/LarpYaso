import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/EventBus.js';
import { Game } from '../core/Game.js';
import { SaveManager } from '../core/SaveManager.js';
import { InputController } from '../input/InputController.js';
import { GestureTracker, confirmsPending, slopFor } from '../input/gestures.js';

// Package C (GDD p.12): pointerdown never commits, a drag never builds, touch previews and then
// confirms, bulldoze confirms with the refund, and + / − / pinch zoom. The canvas and scene are stubs
// that map client px 1:1 to world cells, so a press at (112, 102) is the ground point x = 112, z = 102.
globalThis.window ??= { addEventListener() {}, innerHeight: 800, innerWidth: 1280 };

function rig(query = '?notrees=1&growth=0&level=6') {
  const bus = new EventBus();
  const saves = new SaveManager({ getItem() {}, setItem() {}, removeItem() {} });
  const game = new Game(bus, saves.boot(bus, new URL('https://example.org/LarpYaso/' + query)));
  game.start();
  const handlers = {};
  const canvas = {
    style: {},
    addEventListener: (type, fn) => { handlers[type] = fn; },
    setPointerCapture() {}, releasePointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 200 }),
  };
  const cam = { drags: 0, dx: 0, beginDrag() {}, endDrag() {}, dragBy(dx) { this.drags++; this.dx += dx; }, rotate() {} };
  const zooms = [];
  const sceneMgr = {
    cameraCtl: cam,
    groundPoint: (x, y) => ({ x, z: y }),
    pointerRay: () => null,
    zoomAt: (f, x, y) => zooms.push({ f, x, y }),
  };
  const overlay = {
    hoverButton: -1, ghost: null, hover: null,
    setMouthsVisible() {}, setGhost(g) { this.ghost = g; }, clearGhost() { this.ghost = null; },
    setHover(r) { this.hover = r; }, hitButton: () => -1,
  };
  const input = new InputController({ canvas, sceneMgr, game, overlay, buildings: { pick: () => null } });
  let ui = null;
  bus.on('input:changed', (s) => { ui = s; });
  const ev = (type, x, y, extra = {}) => handlers[type]({ clientX: x, clientY: y, button: 0, pointerId: 1, pointerType: 'mouse', ...extra });
  const tap = (x, y, extra) => { ev('pointerdown', x, y, extra); ev('pointerup', x, y, extra); };
  const touch = { pointerType: 'touch' };
  const tool = (type, buildingId) => bus.emit('cmd:selectTool', { type, buildingId });
  return { bus, game, state: game.state, world: game.world, input, cam, zooms, overlay, ev, tap, touch, tool, ui: () => ui };
}

const count = (world, defId) => [...world.buildings.values()].filter((b) => b.defId === defId).length;

test('gesture rules: slop per pointer type, taps, drags and pinches', () => {
  assert.equal(slopFor('mouse'), 5);
  assert.equal(slopFor('touch'), 10);
  const g = new GestureTracker();
  g.down(1, 0, 0, 'touch');
  assert.equal(g.move(1, 8, 0).kind, 'none', 'inside the touch slop');
  assert.equal(g.up(1).kind, 'tap');
  g.down(1, 0, 0, 'touch');
  assert.equal(g.move(1, 11, 0).kind, 'dragStart');
  assert.equal(g.up(1).kind, 'end', 'a drag never becomes a tap');
  g.down(1, 0, 0, 'touch');
  assert.equal(g.down(2, 100, 0, 'touch').kind, 'pinchStart');
  const p = g.move(2, 200, 0);
  assert.equal(p.kind, 'pinch');
  assert.equal(p.factor, 2);
  assert.equal(g.up(2).kind, 'none');
  assert.equal(g.move(1, 50, 50).kind, 'none', 'the finger left after a pinch is inert');
  assert.equal(g.up(1).kind, 'end');
  assert.ok(confirmsPending({ kind: 'place', rect: { x: 10, z: 10, w: 4, d: 4 } }, { x: 13.5, z: 10 }));
  assert.ok(!confirmsPending({ kind: 'place', rect: { x: 10, z: 10, w: 4, d: 4 } }, { x: 14, z: 10 }));
  assert.ok(confirmsPending({ kind: 'bulldoze', entity: { kind: 'road', bx: 1, bz: 2 } }, { entity: { kind: 'road', bx: 1, bz: 2 } }));
});

test('a drag that starts on a valid tile never builds, with mouse or touch (test 02)', () => {
  const r = rig();
  r.tool('build', 'house_small');
  const money = r.state.money;
  for (const extra of [{}, r.touch]) {
    r.ev('pointerdown', 112, 102, extra);
    r.ev('pointermove', 140, 102, extra);
    r.ev('pointerup', 140, 102, extra);
  }
  assert.equal(count(r.world, 'house_small'), 0);
  assert.equal(r.state.money, money);
  assert.ok(r.cam.drags >= 2, 'both drags panned the camera');
});

test('mouse: hover previews and one click builds on release', () => {
  const r = rig();
  r.tool('build', 'house_small');
  r.ev('pointermove', 112, 102);
  assert.ok(r.overlay.ghost?.valid, 'hover shows a valid ghost');
  r.ev('pointerdown', 112, 102);
  assert.equal(count(r.world, 'house_small'), 0, 'pointerdown never commits');
  r.ev('pointerup', 112, 102);
  assert.equal(count(r.world, 'house_small'), 1);
});

test('touch: the first tap previews, a second tap on the ghost builds once', () => {
  const r = rig();
  r.tool('build', 'house_small');
  const money = r.state.money;
  r.tap(112, 102, r.touch);
  assert.equal(count(r.world, 'house_small'), 0);
  assert.equal(r.state.money, money);
  assert.deepEqual(r.ui().pending, { kind: 'place', ok: true, label: 'สร้าง บ้านเล็ก' });
  assert.ok(r.overlay.ghost?.valid, 'the pinned ghost stays after the finger lifts');
  r.tap(113, 103, r.touch); // anywhere on the ghost
  assert.equal(count(r.world, 'house_small'), 1);
  assert.equal(r.state.money, money - 200);
  assert.equal(r.ui().pending, null);
  assert.equal(r.state.tool.type, 'build', 'stays in build mode for the next house');
});

test('touch: tapping elsewhere moves the preview; ✓ confirms and ✕ cancels', () => {
  const r = rig();
  r.tool('build', 'house_small');
  r.tap(112, 102, r.touch);
  r.tap(124, 102, r.touch);
  assert.equal(count(r.world, 'house_small'), 0, 'a tap off the ghost only moves the preview');
  r.bus.emit('cmd:confirm');
  const [b] = [...r.world.buildings.values()];
  assert.equal(b.x0, 122);
  r.tap(130, 102, r.touch);
  assert.ok(r.ui().pending);
  r.bus.emit('cmd:cancel');
  assert.equal(r.ui().pending, null, 'the first ✕ drops the preview');
  assert.equal(r.state.tool.type, 'build');
  r.bus.emit('cmd:cancel');
  assert.equal(r.state.tool.type, 'select', 'the second ✕ leaves the tool');
  assert.equal(count(r.world, 'house_small'), 1);
});

test('pinch zooms around the fingers and never taps; + / − zoom the centre', () => {
  const r = rig();
  r.tool('build', 'house_small');
  r.ev('pointerdown', 100, 100, { ...r.touch, pointerId: 1 });
  r.ev('pointerdown', 120, 100, { ...r.touch, pointerId: 2 });
  r.ev('pointermove', 140, 100, { ...r.touch, pointerId: 2 });
  r.ev('pointerup', 140, 100, { ...r.touch, pointerId: 2 });
  r.ev('pointerup', 100, 100, { ...r.touch, pointerId: 1 });
  assert.equal(r.zooms.length, 1);
  assert.equal(r.zooms[0].f, 2);
  assert.equal(r.zooms[0].x, 120);
  assert.equal(count(r.world, 'house_small'), 0);
  assert.equal(r.ui().pending, null);
  r.bus.emit('cmd:zoom', { dir: 1 });
  r.bus.emit('cmd:zoom', { dir: -1 });
  assert.deepEqual(r.zooms.slice(1).map((z) => [z.f, z.x, z.y]), [[1.25, 100, 100], [0.8, 100, 100]]);
});

test('bulldoze confirms with the 75% refund on mouse and touch (T1-20)', () => {
  const r = rig();
  r.tool('build', 'house_small');
  r.tap(112, 102);
  r.tool('bulldoze');
  const money = r.state.money;
  r.tap(112, 102);
  assert.equal(count(r.world, 'house_small'), 1, 'the first click only asks');
  assert.equal(r.ui().pending.label, 'รื้อบ้านเล็ก · คืน 75% = $150');
  assert.equal(r.state.money, money);
  r.tap(113, 101);
  assert.equal(count(r.world, 'house_small'), 0);
  assert.equal(r.state.money, money + 150);
  r.tool('build', 'house_small');
  r.tap(112, 102);
  r.tool('bulldoze');
  r.tap(112, 102, r.touch);
  r.bus.emit('cmd:cancel');
  r.tap(112, 102, r.touch);
  assert.equal(count(r.world, 'house_small'), 1, 'cancel and a fresh tap start over');
  r.bus.emit('cmd:confirm');
  assert.equal(count(r.world, 'house_small'), 0);
});

test('roads: the mouse drag-paints, touch pans unless road-paint mode is on', () => {
  const r = rig();
  r.tool('build', 'road');
  const blocks = () => r.world.roads.blocks.size;
  const start = blocks();
  r.ev('pointerdown', 82, 102);
  r.ev('pointermove', 90, 102);
  r.ev('pointerup', 90, 102);
  assert.equal(blocks(), start + 3, 'mouse paints from the press: roads are not buildings');
  r.ev('pointerdown', 82, 106, r.touch);
  r.ev('pointermove', 90, 106, r.touch);
  r.ev('pointerup', 90, 106, r.touch);
  assert.equal(blocks(), start + 3, 'a touch drag only pans');
  r.tap(82, 106, r.touch);
  assert.equal(blocks(), start + 3, 'a touch tap only previews');
  r.tap(83, 107, r.touch);
  assert.equal(blocks(), start + 4);
  r.bus.emit('cmd:roadPaint', { on: true });
  assert.equal(r.ui().roadPaint, true);
  r.ev('pointerdown', 86, 106, r.touch);
  r.ev('pointermove', 94, 106, r.touch);
  r.ev('pointerup', 94, 106, r.touch);
  assert.equal(blocks(), start + 7, 'road-paint mode paints with one finger (bx 21–23)');
  r.tool('select');
  assert.equal(r.ui().roadPaint, false, 'leaving the road tool ends paint mode');
});

test('crosswalks on touch need a second tap; the mouse click toggles (T5-2)', () => {
  const r = rig();
  r.tool('crosswalk');
  const has = () => r.world.roadControls.target(102, 98).has;
  assert.equal(has(), false);
  r.tap(102, 98, r.touch);
  assert.equal(has(), false, 'the first tap only previews');
  r.tap(102, 98, r.touch);
  assert.equal(has(), true);
  r.tap(102, 98);
  assert.equal(has(), false, 'a mouse click toggles at once (hover is the preview)');
});

test('move: a drag never drops the building and ✕ restores it', () => {
  const r = rig();
  r.tool('build', 'house_small');
  r.tap(112, 102);
  const [b] = [...r.world.buildings.values()];
  r.game.select({ kind: 'building', id: b.id });
  r.bus.emit('cmd:move');
  assert.equal(r.state.tool.type, 'move');
  r.ev('pointerdown', 130, 102, r.touch);
  r.ev('pointermove', 150, 102, r.touch);
  r.ev('pointerup', 150, 102, r.touch);
  assert.equal(r.state.tool.type, 'move');
  r.tap(130, 102, r.touch);
  assert.equal(r.ui().pending.kind, 'move');
  r.bus.emit('cmd:cancel');
  r.bus.emit('cmd:cancel');
  assert.equal(r.state.tool.type, 'select');
  assert.deepEqual([b.x0, b.z0], [110, 100], 'the committed record is restored');
});

test('one continuous road drag crosses the river, and changing tools stops painting', () => {
  const r = rig();
  r.tool('build', 'road');
  r.ev('pointerdown', 110, 102);
  r.ev('pointermove', 110, 150);
  const spans = [...r.world.roads.blocks.values()].filter(b => b.bridge);
  assert.ok(spans.length >= 2);
  assert.equal(r.world.roads.get(27, 37).bridge, false);
  assert.equal(r.world.roads.path({ bx: 27, bz: 24 }, { bx: 27, bz: 37 }).length, 14);
  r.tool('pan');
  r.ev('pointermove', 110, 154);
  r.ev('pointerup', 110, 154);
  assert.equal(r.world.roads.has(27, 38), false);
  assert.equal(r.overlay.ghost, null);
});

test('switching tools clears a touch preview before another confirmation', () => {
  const r = rig();
  r.tool('build', 'house_small');
  r.tap(106, 102, r.touch);
  assert.ok(r.ui().pending);
  r.tool('select');
  r.bus.emit('cmd:confirm');
  assert.equal(r.ui().pending, null);
  assert.equal(r.world.buildings.size, 0);
  assert.equal(r.overlay.ghost, null);
});
