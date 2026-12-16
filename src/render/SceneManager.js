import * as THREE from 'three';
import { CAMERA_DISTANCE, CameraController } from './CameraController.js';

const SUN_DISTANCE = 110; // the sun sits this far from the shadow centre along its direction
const SHADOW_SNAP = 2; // snap the shadow frustum centre so shadows don't swim while panning

// Owns the renderer, scene, orthographic camera, lights and screen<->world helpers.
export class SceneManager {
  constructor(canvas, pixelRatio = 1) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(pixelRatio, 2));
    // vibrant toy-town colour pipeline
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcdeefa);
    // Pollution haze (pollutionFx.js). Kept on with a far range at clean air, so shaders never recompile.
    this.scene.fog = new THREE.Fog(0xcdeefa, 0, 1e7);

    this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 1, 900);
    this.cameraCtl = new CameraController(this.camera);

    // strong sky/ground fill keeps shaded sides colourful (blue-teal tinted, never pitch black)
    this.hemi = new THREE.HemisphereLight(0xdff4ff, 0xb8e994, 0.95);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff6e5, 1.45);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.radius = 2;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 500;
    this.scene.add(this.sun, this.sun.target);

    this.lightDir = new THREE.Vector3(55, 90, 38).normalize(); // set by applyLighting each frame

    this.raycastPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._ray = new THREE.Raycaster();
    this._v = new THREE.Vector3();
    this._lastShadowKey = '';
  }

  resize(rect) {
    this.viewport = rect;
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    this.renderer.setSize(w, h, false);
    this.cameraCtl.resize(w, h);
  }

  // Selection and ground placement share the same camera ray.
  pointerRay(clientX, clientY) {
    const rect = this.viewport;
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this._ray.setFromCamera(ndc, this.camera);
    return this._ray;
  }

  groundPoint(clientX, clientY) {
    return this.pointerRay(clientX, clientY).ray.intersectPlane(this.raycastPlane, new THREE.Vector3());
  }

  // Cursor-centred zoom: the ground point under the cursor stays put while zooming.
  zoomAt(factor, clientX, clientY) {
    const g = this.groundPoint(clientX, clientY);
    if (!g) return this.cameraCtl.zoomBy(factor);
    const rect = this.viewport;
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.cameraCtl.zoomBy(factor, g, ndc);
  }

  // World position -> client pixel position (and whether it's in front of the camera)
  toScreen(x, y, z) {
    const rect = this.viewport;
    this._v.set(x, y, z).project(this.camera);
    return {
      x: rect.left + ((this._v.x + 1) / 2) * rect.width,
      y: rect.top + ((1 - this._v.y) / 2) * rect.height,
      visible: this._v.z > -1 && this._v.z < 1,
    };
  }

  // Keep the shadow frustum centred on the camera target so shadows stay crisp at any zoom.
  updateShadowFrustum() {
    const cc = this.cameraCtl;
    const t = cc.target;
    const sx = Math.round(t.x / SHADOW_SNAP) * SHADOW_SNAP;
    const sz = Math.round(t.z / SHADOW_SNAP) * SHADOW_SNAP;
    const half = Math.ceil((Math.max(cc.viewHeight * cc.aspect, cc.viewHeight) * 0.75) / 2) * 2 + 8;
    const d = this.lightDir;
    const key = `${sx},${sz},${half},${d.x.toFixed(4)},${d.y.toFixed(4)},${d.z.toFixed(4)}`;
    if (key === this._lastShadowKey) return;
    this._lastShadowKey = key;
    this.sun.position.set(sx + d.x * SUN_DISTANCE, d.y * SUN_DISTANCE, sz + d.z * SUN_DISTANCE);
    this.sun.target.position.set(sx, 0, sz);
    this.sun.target.updateMatrixWorld();
    const sc = this.sun.shadow.camera;
    sc.left = -half;
    sc.right = half;
    sc.top = half;
    sc.bottom = -half;
    sc.updateProjectionMatrix();
  }

  // Day/night (see lighting.js). Pausing simply stops the input, so light and shadows hold.
  applyLighting(L) {
    this.scene.background.setRGB(...L.sky, THREE.SRGBColorSpace);
    this.sun.color.setRGB(...L.sunColor, THREE.SRGBColorSpace);
    this.sun.intensity = L.sunIntensity;
    this.hemi.color.setRGB(...L.hemiSky, THREE.SRGBColorSpace);
    this.hemi.groundColor.setRGB(...L.hemiGround, THREE.SRGBColorSpace);
    this.hemi.intensity = L.hemiIntensity;
    this.renderer.toneMappingExposure = L.exposure;
    this.lightDir.set(L.sunDir.x, L.sunDir.y, L.sunDir.z);
    // The camera sits CAMERA_DISTANCE from the ground, so linear fog from 0 gives about `haze` there.
    const haze = L.haze ?? 0;
    this.scene.fog.color.setRGB(...(L.fogColor ?? L.sky), THREE.SRGBColorSpace);
    this.scene.fog.far = haze > 0.002 ? CAMERA_DISTANCE / haze : 1e7;
  }

  update(dt) {
    this.cameraCtl.update(dt);
    this.updateShadowFrustum();
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
