import * as THREE from 'three';
import {
  CAMERA_BASE_VIEW_HEIGHT,
  CAMERA_EDGE_MARGIN,
  CAMERA_ELEVATION_DEG,
  CAMERA_MAX_ZOOM,
  CAMERA_MIN_ZOOM,
  CAMERA_PAN_DAMPING,
  WORLD_CELLS_X,
  WORLD_CELLS_Z,
} from '../config/constants.js';

const EL = THREE.MathUtils.degToRad(CAMERA_ELEVATION_DEG);
export const CAMERA_DISTANCE = 400; // camera to target along the view direction
const GROUND = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

// Clash-of-Clans style camera rig: 45-degree diamond view, 90-degree Q/E turns, pan with
// inertia, cursor-centred smooth zoom and a soft elastic edge so you never get lost in the void.
export class CameraController {
  constructor(camera) {
    this.camera = camera;
    this.target = new THREE.Vector3(WORLD_CELLS_X / 2, 0, WORLD_CELLS_Z / 2);
    this.yaw = Math.PI / 4; // 45 degrees
    this.yawTarget = this.yaw;
    this.zoom = 1;
    this.zoomTarget = 1;
    this.aspect = 1;
    this.viewport = { w: 1, h: 1 };
    this.dirty = true;

    this.velocity = new THREE.Vector3(); // world units / second (inertia)
    this.dragging = false;
    this.lastDragT = 0;
    this.zoomAnchor = null; // {point, ndc}: ground point that must stay under the cursor
    this._ray = new THREE.Raycaster();
  }

  resize(w, h) {
    this.viewport = { w, h };
    this.aspect = w / h;
    this.dirty = true;
  }

  get viewHeight() {
    return CAMERA_BASE_VIEW_HEIGHT / this.zoom;
  }

  rotate(dir) {
    this.yawTarget += dir * (Math.PI / 2);
  }

  // Smooth zoom. Pass the ground point + NDC under the cursor to zoom towards it.
  zoomBy(factor, anchorPoint = null, ndc = null) {
    this.zoomTarget = THREE.MathUtils.clamp(this.zoomTarget * factor, CAMERA_MIN_ZOOM, CAMERA_MAX_ZOOM);
    if (anchorPoint && ndc) this.zoomAnchor = { point: anchorPoint.clone(), ndc: ndc.clone() };
  }

  // directions on the ground plane for the current camera yaw
  basis() {
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);
    return { right: new THREE.Vector3(cy, 0, -sy), forward: new THREE.Vector3(-sy, 0, -cy) };
  }

  // ---- panning (drag with inertia) ----
  beginDrag() {
    this.dragging = true;
    this.velocity.set(0, 0, 0);
    this.lastDragT = performance.now();
  }

  dragBy(dx, dy) {
    const now = performance.now();
    const dt = Math.max(0.004, (now - this.lastDragT) / 1000);
    this.lastDragT = now;
    const upp = this.viewHeight / this.viewport.h; // world units per screen pixel
    const { right, forward } = this.basis();
    const d = new THREE.Vector3().addScaledVector(right, -dx * upp).addScaledVector(forward, (dy * upp) / Math.sin(EL));
    // rubber-band resistance when dragging past the world edge
    if (this.outside(this.target.x, 0, WORLD_CELLS_X) && Math.sign(d.x) === this.outsideSign(this.target.x, 0, WORLD_CELLS_X)) d.x *= 0.3;
    if (this.outside(this.target.z, 0, WORLD_CELLS_Z) && Math.sign(d.z) === this.outsideSign(this.target.z, 0, WORLD_CELLS_Z)) d.z *= 0.3;
    this.target.add(d);
    this.clampHard();
    this.velocity.lerp(d.divideScalar(dt), 0.45);
    this.dirty = true;
  }

  endDrag() {
    this.dragging = false;
    if (performance.now() - this.lastDragT > 90) this.velocity.set(0, 0, 0); // held still before release
  }

  outside(v, lo, hi) {
    return v < lo || v > hi;
  }

  outsideSign(v, lo, hi) {
    return v < lo ? -1 : v > hi ? 1 : 0;
  }

  clampHard() {
    const m = CAMERA_EDGE_MARGIN;
    this.target.x = THREE.MathUtils.clamp(this.target.x, -m, WORLD_CELLS_X + m);
    this.target.z = THREE.MathUtils.clamp(this.target.z, -m, WORLD_CELLS_Z + m);
  }

  groundAtNdc(ndc) {
    this._ray.setFromCamera(ndc, this.camera);
    return this._ray.ray.intersectPlane(GROUND, new THREE.Vector3());
  }

  update(dt) {
    // inertia glide
    if (!this.dragging && this.velocity.lengthSq() > 0.0004) {
      this.target.addScaledVector(this.velocity, dt);
      this.velocity.multiplyScalar(Math.exp(-dt * CAMERA_PAN_DAMPING));
      this.dirty = true;
    } else if (!this.dragging) {
      this.velocity.set(0, 0, 0);
    }
    // elastic spring back inside the world
    if (!this.dragging) {
      const k = 1 - Math.exp(-dt * 7);
      const cx = THREE.MathUtils.clamp(this.target.x, 0, WORLD_CELLS_X);
      const cz = THREE.MathUtils.clamp(this.target.z, 0, WORLD_CELLS_Z);
      if (Math.abs(cx - this.target.x) > 1e-3 || Math.abs(cz - this.target.z) > 1e-3) {
        this.target.x += (cx - this.target.x) * k;
        this.target.z += (cz - this.target.z) * k;
        this.dirty = true;
      }
    }
    this.clampHard();

    const k = 1 - Math.exp(-dt * 10);
    let zooming = false;
    if (Math.abs(this.zoomTarget - this.zoom) > 1e-4) {
      this.zoom += (this.zoomTarget - this.zoom) * k;
      this.dirty = true;
      zooming = true;
    } else {
      this.zoomAnchor = null;
    }
    if (Math.abs(this.yawTarget - this.yaw) > 1e-4) {
      this.yaw += (this.yawTarget - this.yaw) * k;
      this.dirty = true;
    } else if (this.yaw !== this.yawTarget) {
      this.yaw = this.yawTarget;
      this.dirty = true;
    }
    if (this.dirty) {
      this.apply();
      if (zooming && this.zoomAnchor) {
        // keep the ground point under the cursor fixed while zooming
        const p = this.groundAtNdc(this.zoomAnchor.ndc);
        if (p) {
          this.target.x += this.zoomAnchor.point.x - p.x;
          this.target.z += this.zoomAnchor.point.z - p.z;
          this.clampHard();
          this.apply();
        }
      }
    }
  }

  apply() {
    const h = this.viewHeight;
    const w = h * this.aspect;
    const c = this.camera;
    c.left = -w / 2;
    c.right = w / 2;
    c.top = h / 2;
    c.bottom = -h / 2;
    c.near = 1;
    c.far = 900;
    c.updateProjectionMatrix();
    const dist = CAMERA_DISTANCE;
    c.position.set(
      this.target.x + Math.sin(this.yaw) * Math.cos(EL) * dist,
      this.target.y + Math.sin(EL) * dist,
      this.target.z + Math.cos(this.yaw) * Math.cos(EL) * dist,
    );
    c.lookAt(this.target);
    c.updateMatrixWorld();
    this.dirty = false;
  }
}
