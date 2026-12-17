import { REFUND_RATE, ROAD_SIZE } from '../config/constants.js';
import { GestureTracker, ZOOM_STEP, confirmsPending } from './gestures.js';

const fmt$ = (n) => `$${Math.round(n * 100) / 100}`;

// Pointer + keyboard input (GDD p.12). Uses e.code so shortcuts work on any keyboard layout
// (e.g. KeyR is "R" on English and "พ" on a Thai layout).
// - pointerdown never commits. A press past the slop pans, two fingers pinch-zoom, and a release
//   inside the slop is a tap. A drag therefore never builds, demolishes or toggles anything.
// - Mouse: hover is the preview and a click builds or moves. Touch: the first tap pins a preview and
//   a second tap on it, ✓ or Enter confirms. Bulldoze always confirms and shows the refund first.
// - Roads: the mouse drag-paints (roads are not buildings). Touch paints only in road-paint mode.
// - Cancel: Escape, right-click, or the on-screen ✕ (cmd:cancel).
export class InputController {
  constructor({ canvas, sceneMgr, game, overlay, buildings, people = null, trafficLights = null }) {
    this.trafficLights = trafficLights;
    this.canvas = canvas;
    this.sceneMgr = sceneMgr;
    this.game = game;
    this.overlay = overlay;
    this.buildings = buildings;
    this.people = people;
    this.bus = game.bus;

    this.pointer = { x: 0, y: 0, inside: false };
    this.ground = null; // {x, z} world point under the cursor
    this.pointerType = 'mouse';
    this.spaceHeld = false;
    this.gestures = new GestureTracker();
    this.mousePan = null; // {x, y} while panning with right/middle button or Space + drag
    this.panning = false;
    this.paint = null; // {bx, bz} while painting roads
    this.painted = false; // this press already painted, so its release is not a tap
    this.pending = null; // preview waiting for a confirm
    this.roadPaint = false; // touch road-paint mode
    this.lastHint = '';

    const c = canvas;
    c.style.touchAction = 'none'; // the game handles pan and pinch itself
    c.addEventListener('pointerdown', (e) => this.onDown(e));
    c.addEventListener('pointermove', (e) => this.onMove(e));
    c.addEventListener('pointerup', (e) => this.onUp(e));
    c.addEventListener('pointercancel', (e) => this.onCancelPointer(e));
    c.addEventListener('pointerleave', (e) => this.onLeave(e));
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

    this.bus.on('tool:changed', ({ tool }) => {
      this.paint = null;
      this.pending = null;
      if (!(tool.type === 'build' && this.currentDef()?.isRoad)) this.roadPaint = false;
      this.updateCursor();
      this.refresh();
      this.emitState();
    });
    for (const ev of ['rotation:changed', 'world:changed']) {
      this.bus.on(ev, () => {
        if (this.pending?.kind === 'bulldoze' && !this.world.entityExists(this.pending.entity)) this.pending = null;
        this.refresh();
        this.emitState();
      });
    }
    this.bus.on('level:up', () => { this.paint = null; });
    this.bus.on('cmd:zoom', ({ dir }) => this.zoomStep(dir));
    this.bus.on('cmd:cancel', () => this.cancel());
    this.bus.on('cmd:confirm', () => this.confirm());
    this.bus.on('cmd:roadPaint', ({ on }) => {
      this.roadPaint = !!on && !!this.currentDef()?.isRoad;
      this.pending = null;
      this.refresh();
      this.emitState();
    });
  }

  get state() {
    return this.game.state;
  }

  get world() {
    return this.game.world;
  }

  get touchLike() {
    return this.pointerType !== 'mouse';
  }

  // ---------- placement preview ----------
  currentDef() {
    return this.game.currentBuildDef();
  }

  // Where would the current building land at this ground point?
  placementAt(def, ground = this.ground) {
    if (!ground) return null;
    if (def.isRoad) {
      const bx = Math.floor(ground.x / ROAD_SIZE);
      const bz = Math.floor(ground.z / ROAD_SIZE);
      const v = this.world.validateRoad(bx, bz);
      return { def, x0: bx * ROAD_SIZE, z0: bz * ROAD_SIZE, fw: ROAD_SIZE, fd: ROAD_SIZE, rot: 0, bx, bz, v };
    }
    // Same World validation as the commit. The ghost turns to face a road on its own;
    // the chosen turn becomes the current rotation, so R moves on to the next facing option.
    const p = this.world.facingPlacement(def, ground.x, ground.z, this.state.rotation, this.world.movingId ?? 0);
    if (p.v.ok && p.rot !== this.state.rotation) this.state.rotation = p.rot;
    return { def, ...p };
  }

  setHint(text, kind) {
    const key = `${kind}|${text}`;
    if (key === this.lastHint) return;
    this.lastHint = key;
    this.bus.emit('hint', { text, kind });
  }

  // Plain-data summary for the on-screen controls (UI never sees World).
  emitState() {
    const p = this.pending;
    let pending = null;
    if (p) {
      const def = this.currentDef();
      const labels = {
        place: () => `สร้าง ${def?.th ?? ''}`,
        move: () => 'ย้ายมาที่นี่',
        road: () => 'วางถนน $10',
        crosswalk: () => (p.has ? 'ลบทางม้าลาย' : 'วางทางม้าลาย'),
        bulldoze: () => p.label,
      };
      pending = { kind: p.kind, ok: p.ok !== false, label: labels[p.kind]() };
    }
    this.bus.emit('input:changed', {
      pending, roadPaint: this.roadPaint, roadTool: !!this.currentDef()?.isRoad, touch: this.touchLike,
    });
  }

  refresh() {
    const tool = this.state.tool;
    const def = this.currentDef();
    const pend = this.pending;
    this.overlay.setMouthsVisible(!!def && !def.isRoad);
    const again = this.touchLike ? 'แตะอีกครั้งหรือกด ✓' : 'คลิกอีกครั้งหรือกด ✓';
    if (def && pend && pend.ground) {
      // pinned touch preview: the ghost stays where it was tapped
      const p = this.placementAt(def, pend.ground);
      pend.rect = { x: p.x0, z: p.z0, w: p.fw, d: p.fd };
      pend.ok = p.v.ok;
      this.overlay.setGhost({ ...p, valid: p.v.ok });
      if (p.v.ok) this.setHint(`${p.v.bridge ? 'สะพานข้ามแม่น้ำ' : def.th} ${p.fw}×${p.fd} — ${again} เพื่อ${pend.kind === 'move' ? 'ย้าย' : 'วาง'}${def.isRoad ? '' : ' · ↻ หมุน'}`, 'ok');
      else this.setHint(p.v.reason, 'err');
    } else if (def && this.pointer.inside && this.ground) {
      const p = this.placementAt(def);
      this.overlay.setGhost({ ...p, valid: p.v.ok });
      if (p.v.ok) {
        const tap = this.touchLike ? 'แตะเพื่อดูตัวอย่าง' : 'คลิกเพื่อวาง';
        const extra = def.isRoad ? (this.touchLike ? (this.roadPaint ? 'ลากนิ้วเพื่อวาดถนน' : `${tap} · เปิด 🖌️ เพื่อลากวาด`) : 'คลิกหรือลากเพื่อวาดต่อเนื่อง')
          : tool.type === 'move' ? `ย้ายฟรี · ${tap} · R หมุน · Esc หรือ ✕ เพื่อยกเลิก` : `${tap} · R หมุน`;
        this.setHint(`${p.v.bridge ? 'สะพานข้ามแม่น้ำ' : def.th} ${p.fw}×${p.fd} — ${extra}`, 'ok');
      } else {
        this.setHint(p.v.reason, 'err');
      }
    } else {
      this.overlay.clearGhost();
      if (tool.type !== 'crosswalk' && tool.type !== 'bulldoze') this.setHint(null, 'info');
    }

    // crosswalk preview (pinned on touch, hover on mouse)
    if (tool.type === 'crosswalk') {
      const at = pend?.kind === 'crosswalk' ? pend.ground : this.pointer.inside ? this.ground : null;
      const t = at ? this.world.roadControls.target(at.x, at.z) : null;
      this.trafficLights?.setPreview(t);
      if (pend?.kind === 'crosswalk') this.setHint(`${pend.has ? 'ลบทางม้าลายนี้' : 'วางทางม้าลายที่นี่ · ฟรี'} — ${again}`, 'ok');
      else if (t?.ok) this.setHint(this.touchLike ? 'แตะเพื่อเลือกตำแหน่งทางม้าลาย' : (t.has ? 'คลิกเพื่อลบทางม้าลายนี้' : 'คลิกเพื่อวางทางม้าลาย · ฟรี'), 'ok');
      else if (t) this.setHint(t.reason, 'err');
      else this.setHint(null, 'info');
    } else {
      this.trafficLights?.setPreview(null);
    }

    // bulldoze: pending target first, then hover
    if (tool.type === 'bulldoze') {
      if (pend?.kind === 'bulldoze') {
        this.overlay.setHover(this.entityRect(pend.entity));
        this.setHint(`${pend.label} — ${again} เพื่อยืนยัน · ✕ ยกเลิก`, pend.ok ? 'warn' : 'err');
      } else {
        const e = this.pointer.inside && this.ground ? this.pointedEntity() : null;
        this.overlay.setHover(e ? this.entityRect(e) : null);
        this.setHint(null, 'info');
      }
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
    return b ? { x: b.x0, z: b.z0, w: b.fw, d: b.fd } : null;
  }

  updateCursor() {
    const t = this.state.tool.type;
    this.canvas.style.cursor = t === 'pan' ? 'grab' : t === 'bulldoze' ? 'not-allowed' : ['move', 'movePick'].includes(t) ? 'move' : t === 'build' || t === 'crosswalk' ? 'crosshair' : 'default';
  }

  // ---------- pending previews ----------
  bulldozePending(entity) {
    const info = this.world.describe(entity);
    if (!info) return null;
    const ok = info.canDemolish.ok;
    const label = !ok ? info.canDemolish.reason
      : info.chopCost ? `ตัด${info.th} · จ่าย ${fmt$(info.chopCost)}`
        : `รื้อ${info.th} · คืน ${REFUND_RATE * 100}% = ${fmt$(info.refund)}`;
    return { kind: 'bulldoze', entity, ok, label };
  }

  setPending(p) {
    this.pending = p;
    this.refresh();
    this.emitState();
  }

  cancel() {
    if (this.pending) {
      this.setPending(null);
      return;
    }
    this.paint = null;
    this.game.setTool('select');
  }

  confirm() {
    const p = this.pending;
    if (!p || p.ok === false) return;
    const def = this.currentDef();
    if (p.kind === 'bulldoze') {
      this.pending = null;
      this.game.demolishEntity(p.entity);
    } else if (p.kind === 'crosswalk') {
      this.pending = null;
      this.game.toggleCrossing(p.ground.x, p.ground.z);
    } else if (def) {
      const pl = this.placementAt(def, p.ground);
      if (!pl.v.ok) return this.game.toast(pl.v.reason, 'err');
      let r;
      if (p.kind === 'move') r = this.game.finishMove(pl.x0, pl.z0);
      else if (def.isRoad) r = this.game.placeRoad(pl.bx, pl.bz);
      else r = this.game.placeBuilding(def, pl.x0, pl.z0);
      if (r.ok) this.pending = null;
    }
    this.refresh();
    this.emitState();
  }

  // A tap on the map (mouse click or touch tap). Never called for drags or pinches.
  onTap() {
    const tool = this.state.tool;
    const btn = this.overlay.hitButton(this.pointer.x, this.pointer.y, this.sceneMgr);
    if (btn >= 0) {
      this.game.setTool('select');
      this.game.unlockPlant(btn);
      return;
    }
    if (!this.ground) return;
    const touch = this.touchLike;
    const tap = { x: this.ground.x, z: this.ground.z };

    if (tool.type === 'select') {
      const ray = this.people && this.sceneMgr.pointerRay(this.pointer.x, this.pointer.y);
      const ent = (ray && this.people.pick(ray)) || this.pointedEntity();
      this.game.select(ent);
    } else if (tool.type === 'movePick') {
      const ent = this.pointedEntity();
      if (ent?.kind === 'building') this.game.moveSelected(ent);
      else this.game.toast('เลือกอาคารที่ต้องการย้าย', 'err');
    } else if (tool.type === 'build' || tool.type === 'move') {
      const def = this.currentDef();
      if (!touch) {
        const p = this.placementAt(def);
        if (tool.type === 'move') this.game.finishMove(p.x0, p.z0);
        else if (def.isRoad) this.game.placeRoad(p.bx, p.bz);
        else this.game.placeBuilding(def, p.x0, p.z0);
        return;
      }
      if (confirmsPending(this.pending, tap)) return this.confirm();
      const kind = tool.type === 'move' ? 'move' : def.isRoad ? 'road' : 'place';
      this.setPending({ kind, ground: tap });
    } else if (tool.type === 'crosswalk') {
      const t = this.world.roadControls.target(tap.x, tap.z);
      if (!touch) {
        this.game.toggleCrossing(tap.x, tap.z);
        return;
      }
      if (!t.ok) {
        this.setPending(null);
        this.setHint(t.reason, 'err');
        return;
      }
      const target = t.kind === 'arm' ? `arm:${t.edge}` : `mid:${t.key}`;
      if (confirmsPending(this.pending, { target })) return this.confirm();
      this.setPending({ kind: 'crosswalk', ground: tap, target, has: t.has });
    } else if (tool.type === 'bulldoze') {
      const entity = this.pointedEntity();
      if (!entity) return this.setPending(null);
      if (confirmsPending(this.pending, { entity })) return this.confirm();
      this.setPending(this.bulldozePending(entity));
    }
  }

  // ---------- pointer ----------
  track(e) {
    this.pointer = { x: e.clientX, y: e.clientY, inside: true };
    const g = this.sceneMgr.groundPoint(e.clientX, e.clientY);
    this.ground = g ? { x: g.x, z: g.z } : null;
  }

  onLeave(e) {
    if (this.gestures.count && e?.pointerType !== 'mouse') return; // a captured finger is still down
    this.pointer.inside = false;
    this.refresh();
  }

  onDown(e) {
    this.pointerType = e.pointerType || 'mouse';
    this.track(e);
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* synthetic/unknown pointer */ }
    const tool = this.state.tool;
    if (this.pointerType === 'mouse') {
      if (e.button === 2 && tool.type === 'move') {
        this.game.setTool('select');
        return;
      }
      if (e.button === 2 || e.button === 1 || (e.button === 0 && this.spaceHeld)) {
        this.mousePan = { x: e.clientX, y: e.clientY };
        this.startPan();
        return;
      }
      if (e.button !== 0) return;
    }
    const g = this.gestures.down(e.pointerId, e.clientX, e.clientY, this.pointerType);
    if (g.kind === 'pinchStart') {
      this.paint = null;
      this.startPan();
      this.emitState();
      return;
    }
    this.painted = false;
    // Roads are not buildings: the mouse paints from the press, touch only in road-paint mode.
    const def = this.currentDef();
    if (tool.type === 'build' && def?.isRoad && this.ground && (!this.touchLike || this.roadPaint)) {
      this.pending = null;
      this.paint = { bx: Math.floor(this.ground.x / ROAD_SIZE), bz: Math.floor(this.ground.z / ROAD_SIZE) };
      this.painted = true;
      const r = this.game.placeRoad(this.paint.bx, this.paint.bz);
      if (!r.ok && !r.silent) this.paint = null;
    }
    this.emitState();
  }

  onMove(e) {
    if (e.pointerType && e.pointerType !== 'mouse') this.pointerType = e.pointerType;
    this.track(e);
    const cam = this.sceneMgr.cameraCtl;
    if (this.mousePan) {
      cam.dragBy(e.clientX - this.mousePan.x, e.clientY - this.mousePan.y);
      this.mousePan = { x: e.clientX, y: e.clientY };
      return;
    }
    const g = this.gestures.move(e.pointerId, e.clientX, e.clientY);
    if (this.paint) {
      if (this.ground) this.continuePaint();
      this.refresh();
      return;
    }
    if (g.kind === 'dragStart' || g.kind === 'drag') {
      if (!this.panning) this.startPan();
      cam.dragBy(g.dx, g.dy);
      return;
    }
    if (g.kind === 'pinch') {
      this.sceneMgr.zoomAt(g.factor, g.cx, g.cy);
      cam.dragBy(g.dx, g.dy);
      return;
    }
    if (this.panning) return;
    const btn = this.overlay.hitButton(e.clientX, e.clientY, this.sceneMgr);
    if (btn !== this.overlay.hoverButton) this.overlay.hoverButton = btn;
    if (btn >= 0) this.canvas.style.cursor = 'pointer';
    else this.updateCursor();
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
    try { this.canvas.releasePointerCapture(e.pointerId); } catch { /* not captured */ }
    if (this.mousePan) {
      this.mousePan = null;
      this.endPan();
      return;
    }
    const g = this.gestures.up(e.pointerId);
    if (this.gestures.count === 0) {
      this.paint = null;
      this.endPan();
    }
    if (g.kind === 'tap' && !this.painted) {
      this.track(e);
      this.onTap();
    }
    if (this.gestures.count === 0) this.painted = false;
    if (this.touchLike && this.gestures.count === 0) {
      this.pointer.inside = false; // no hover on touch: only a pinned preview stays
      this.refresh();
    }
  }

  onCancelPointer(e) {
    this.gestures.cancel(e.pointerId);
    this.mousePan = null;
    if (this.gestures.count === 0) {
      this.paint = null;
      this.painted = false;
      this.endPan();
    }
  }

  startPan() {
    if (this.panning) return;
    this.panning = true;
    this.sceneMgr.cameraCtl.beginDrag();
    this.canvas.style.cursor = 'grabbing';
  }

  endPan() {
    if (!this.panning) return;
    this.panning = false;
    this.sceneMgr.cameraCtl.endDrag();
    this.updateCursor();
  }

  onWheel(e) {
    e.preventDefault();
    const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    this.sceneMgr.zoomAt(Math.exp(-dy * 0.0014), e.clientX, e.clientY);
  }

  // On-screen + / − zoom toward the middle of the view.
  zoomStep(dir) {
    const r = this.canvas.getBoundingClientRect();
    this.sceneMgr.zoomAt(dir > 0 ? ZOOM_STEP : 1 / ZOOM_STEP, r.left + r.width / 2, r.top + r.height / 2);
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
      case 'Enter':
      case 'NumpadEnter':
        if (this.pending) {
          e.preventDefault();
          this.confirm();
        }
        break;
      case 'Escape':
        this.pending = null;
        this.game.setTool('select');
        this.game.select(null);
        this.emitState();
        break;
      case 'Delete':
      case 'Backspace':
        this.game.demolishSelected();
        break;
      default:
    }
  }
}
