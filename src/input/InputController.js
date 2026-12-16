import { ROAD_SIZE } from '../config/constants.js';
import { TouchTracker } from './touchGesture.js';

const CLICK_SLOP = 5; // px

// Mouse + keyboard input. Uses e.code so shortcuts work on any keyboard layout
// (e.g. KeyR is "R" on English and "พ" on a Thai layout).
export class InputController {
  constructor({ canvas, sceneMgr, game, overlay, buildings }) {
    this.canvas = canvas;
    this.sceneMgr = sceneMgr;
    this.game = game;
    this.overlay = overlay;
    this.buildings = buildings;
    this.bus = game.bus;

    this.pointer = { x: 0, y: 0, inside: false };
    this.ground = null; // {x, z} world point under the cursor
    this.spaceHeld = false;
    this.pan = null; // {x, y}
    this.paint = null; // {bx, bz}
    this.downAt = null;
    this.lastHint = '';
    this.touch = new TouchTracker(CLICK_SLOP + 3); // fingers pan and pinch; only a still tap acts

    const c = canvas;
    c.addEventListener('pointerdown', (e) => this.onDown(e));
    c.addEventListener('pointermove', (e) => this.onMove(e));
    c.addEventListener('pointerup', (e) => this.onUp(e));
    c.addEventListener('pointercancel', (e) => this.onUp(e));
    c.addEventListener('pointerleave', () => this.onLeave());
    c.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    window.addEventListener('contextmenu', (e) => {
      if (this.state.tool.type === 'move') {
        e.preventDefault();
        this.game.setTool('select');
      } else if (e.target === c) {
        e.preventDefault();
      }
    });
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => {
      this.spaceHeld = false;
    });

    for (const ev of ['tool:changed', 'rotation:changed', 'world:changed']) this.bus.on(ev, () => this.refresh());
    this.bus.on('tool:changed', () => this.updateCursor());
    this.bus.on('level:up', () => { this.paint = null; });
  }

  get state() {
    return this.game.state;
  }

  get world() {
    return this.game.world;
  }

  // ---------- placement preview ----------
  currentDef() {
    return this.game.currentBuildDef();
  }

  // Where would the current building land if the player clicked right now?
  placementAt(def) {
    if (!this.ground) return null;
    if (def.isRoad) {
      const bx = Math.floor(this.ground.x / ROAD_SIZE);
      const bz = Math.floor(this.ground.z / ROAD_SIZE);
      const v = this.world.validateRoad(bx, bz);
      return { def, x0: bx * ROAD_SIZE, z0: bz * ROAD_SIZE, fw: ROAD_SIZE, fd: ROAD_SIZE, rot: 0, bx, bz, v };
    }
    const rot = this.state.rotation;
    const { fw, fd } = this.world.footprint(def, rot);
    const x0 = Math.round(this.ground.x - fw / 2);
    const z0 = Math.round(this.ground.z - fd / 2);
    return { def, x0, z0, fw, fd, rot, v: this.world.validate(def, x0, z0, rot, this.world.movingId ?? 0) };
  }

  setHint(text, kind) {
    const key = `${kind}|${text}`;
    if (key === this.lastHint) return;
    this.lastHint = key;
    this.bus.emit('hint', { text, kind });
  }

  refresh() {
    const tool = this.state.tool;
    const def = this.currentDef();
    this.overlay.setMouthsVisible(!!def && !def.isRoad);
    if (def && this.pointer.inside && this.ground) {
      const p = this.placementAt(def);
      this.overlay.setGhost({ ...p, valid: p.v.ok });
      if (p.v.ok) {
        const extra = def.isRoad ? 'ลากเพื่อวาดต่อเนื่อง'
          : tool.type === 'move' ? 'ย้ายฟรี · R หมุน · Esc หรือคลิกขวาเพื่อยกเลิก' : 'คลิกเพื่อวาง · R หมุน';
        this.setHint(`${def.th} ${p.fw}×${p.fd} — ${extra}`, 'ok');
      } else {
        this.setHint(p.v.reason, 'err');
      }
    } else {
      this.overlay.clearGhost();
      this.setHint(null, 'info');
    }
    // bulldoze hover
    if (tool.type === 'bulldoze' && this.pointer.inside && this.ground) {
      const e = this.pointedEntity();
      this.overlay.setHover(e ? this.entityRect(e) : null);
    } else {
      this.overlay.setHover(null);
    }
  }

  pointedEntity() {
    const ray = this.sceneMgr.pointerRay(this.pointer.x, this.pointer.y);
    return this.buildings.pick(ray) ?? this.world.entityAt(Math.floor(this.ground.x), Math.floor(this.ground.z));
  }

  entityRect(e) {
    if (e.kind === 'road') return { x: e.bx * ROAD_SIZE, z: e.bz * ROAD_SIZE, w: ROAD_SIZE, d: ROAD_SIZE };
    const b = this.world.buildings.get(e.id);
    return { x: b.x0, z: b.z0, w: b.fw, d: b.fd };
  }

  updateCursor() {
    const t = this.state.tool.type;
    this.canvas.style.cursor = t === 'pan' ? 'grab' : t === 'bulldoze' ? 'not-allowed' : (t === 'move' || t === 'movePick') ? 'move' : t === 'build' ? 'crosshair' : 'default';
  }

  // ---------- pointer ----------
  track(e) {
    this.pointer = { x: e.clientX, y: e.clientY, inside: true };
    const g = this.sceneMgr.groundPoint(e.clientX, e.clientY);
    this.ground = g ? { x: g.x, z: g.z } : null;
  }

  onLeave() {
    this.pointer.inside = false;
    this.refresh();
  }

  onDown(e) {
    if (e.pointerType === 'touch') return this.touchDown(e);
    this.track(e);
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* synthetic/unknown pointer */ }
    const tool = this.state.tool;
    if (e.button === 2 && (tool.type === 'move' || tool.type === 'movePick')) {
      this.game.setTool('select');
      return;
    }
    // A drag starting on a sign must pan without spending any money.
    if (e.button === 0 && !this.spaceHeld) {
      const sign = this.overlay.hitButton(e.clientX, e.clientY, this.sceneMgr);
      if (sign >= 0) {
        this.downAt = { x: e.clientX, y: e.clientY, sign };
        return;
      }
    }
    if (e.button === 2 || e.button === 1 || (e.button === 0 && (this.spaceHeld || tool.type === 'pan'))) {
      this.startPan(e);
      return;
    }
    if (e.button !== 0) return;

    if (!this.ground) return;

    if (tool.type === 'move') {
      const p = this.placementAt(this.currentDef());
      if (p) this.game.finishMove(p.x0, p.z0);
    } else if (tool.type === 'build') {
      const def = this.currentDef();
      if (def.isRoad) {
        this.paint = { bx: Math.floor(this.ground.x / ROAD_SIZE), bz: Math.floor(this.ground.z / ROAD_SIZE) };
        const r = this.game.placeRoad(this.paint.bx, this.paint.bz);
        if (!r.ok && !r.silent) this.paint = null;
      } else {
        const p = this.placementAt(def);
        if (p) this.game.placeBuilding(def, p.x0, p.z0);
      }
    } else if (tool.type === 'bulldoze') {
      const ent = this.pointedEntity();
      if (ent) this.game.demolishEntity(ent);
    } else if (tool.type === 'select' || tool.type === 'movePick') {
      this.downAt = { x: e.clientX, y: e.clientY };
    }
  }

  onMove(e) {
    if (e.pointerType === 'touch') return this.touchMove(e);
    this.track(e);
    if (this.pan) {
      this.sceneMgr.cameraCtl.dragBy(e.clientX - this.pan.x, e.clientY - this.pan.y);
      this.pan = { x: e.clientX, y: e.clientY };
      return;
    }
    // Select mode: left-drag (beyond a small slop) pans the city like Clash of Clans
    if (this.downAt && (e.buttons & 1) && Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y) > CLICK_SLOP) {
      this.startPan({ clientX: this.downAt.x, clientY: this.downAt.y });
      this.downAt = null;
      this.dragged = true;
      this.sceneMgr.cameraCtl.dragBy(e.clientX - this.pan.x, e.clientY - this.pan.y);
      this.pan = { x: e.clientX, y: e.clientY };
      return;
    }
    if (this.paint && this.ground) this.continuePaint();
    const btn = this.overlay.hitButton(e.clientX, e.clientY, this.sceneMgr);
    if (btn !== this.overlay.hoverButton) this.overlay.hoverButton = btn;
    if (btn >= 0) this.canvas.style.cursor = 'pointer';
    else if (!this.pan) this.updateCursor();
    this.refresh();
  }

  // Click-and-drag road painting: step block by block so no gaps are left
  continuePaint() {
    const tx = Math.floor(this.ground.x / ROAD_SIZE);
    const tz = Math.floor(this.ground.z / ROAD_SIZE);
    let guard = 200;
    while (this.paint && (this.paint.bx !== tx || this.paint.bz !== tz) && guard-- > 0) {
      const dx = tx - this.paint.bx;
      const dz = tz - this.paint.bz;
      if (Math.abs(dx) >= Math.abs(dz)) this.paint.bx += Math.sign(dx);
      else this.paint.bz += Math.sign(dz);
      const r = this.game.placeRoad(this.paint.bx, this.paint.bz);
      if (!r.ok && !r.silent) {
        this.paint = null;
        return;
      }
    }
  }

  onUp(e) {
    if (e.pointerType === 'touch') return this.touchUp(e);
    try { this.canvas.releasePointerCapture(e.pointerId); } catch { /* not captured */ }
    if (this.pan) {
      this.pan = null;
      this.sceneMgr.cameraCtl.endDrag();
      this.updateCursor();
    }
    this.paint = null;
    if (this.downAt && e.button === 0 && e.type !== 'pointercancel') {
      const moved = Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y);
      const { sign } = this.downAt;
      if (moved <= CLICK_SLOP && sign != null) {
        if (this.overlay.hitButton(e.clientX, e.clientY, this.sceneMgr) === sign) {
          this.bus.emit('cmd:unlockPlant', { idx: sign });
        }
      } else if (moved <= CLICK_SLOP && this.ground) {
        const ent = this.pointedEntity();
        if (this.state.tool.type === 'movePick') {
          if (ent?.kind === 'building') this.game.moveSelected(ent);
          else this.game.toast('เลือกอาคารที่ต้องการย้าย', 'err');
        } else this.game.select(ent);
      }
    }
    this.downAt = null;
  }

  // ---------- touch ----------
  // 1 finger drag pans, 2 fingers pinch-zoom (and pan), and a short still tap places or selects exactly
  // like a click. Nothing is placed on finger-down, so starting a pan never drops a building or road.
  touchDown(e) {
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    this.touch.down(e.pointerId, e.clientX, e.clientY);
  }

  touchMove(e) {
    const g = this.touch.move(e.pointerId, e.clientX, e.clientY);
    if (!g) return;
    if (!this.pan) {
      this.pan = { x: e.clientX, y: e.clientY };
      this.sceneMgr.cameraCtl.beginDrag();
    }
    if (g.type === 'pinch' && g.factor > 0 && Math.abs(g.factor - 1) > 0.002) this.sceneMgr.zoomAt(g.factor, g.cx, g.cy);
    this.sceneMgr.cameraCtl.dragBy(g.dx, g.dy);
  }

  touchUp(e) {
    try { this.canvas.releasePointerCapture(e.pointerId); } catch { /* not captured */ }
    const result = e.type === 'pointercancel' ? (this.touch.cancel(), null) : this.touch.up(e.pointerId);
    if (this.touch.count === 0 && this.pan) {
      this.pan = null;
      this.sceneMgr.cameraCtl.endDrag();
    }
    if (result === 'tap') {
      const click = { clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId, button: 0, pointerType: 'mouse' };
      this.onDown(click);
      this.onUp(click);
    }
  }

  startPan(e) {
    this.pan = { x: e.clientX, y: e.clientY };
    this.sceneMgr.cameraCtl.beginDrag();
    this.canvas.style.cursor = 'grabbing';
  }

  onWheel(e) {
    e.preventDefault();
    const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    this.sceneMgr.zoomAt(Math.exp(-dy * 0.0014), e.clientX, e.clientY);
  }

  // ---------- keyboard ----------
  onKey(e, down) {
    if (e.target?.closest?.('dialog[open]')) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.code === 'Space') {
      this.spaceHeld = down;
      if (down) e.preventDefault();
      return;
    }
    if (!down || e.repeat) return;
    switch (e.code) {
      case 'KeyM':
        this.game.moveSelected();
        break;
      case 'KeyR':
        this.game.rotateAction();
        break;
      case 'KeyQ':
        this.sceneMgr.cameraCtl.rotate(-1);
        break;
      case 'KeyE':
        this.sceneMgr.cameraCtl.rotate(1);
        break;
      case 'Escape':
        this.game.setTool('select');
        this.game.select(null);
        break;
      case 'Delete':
      case 'Backspace':
        this.game.demolishSelected();
        break;
      default:
    }
  }
}
