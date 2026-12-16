import * as THREE from 'three';

const SIZE = 160;

function pngUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// One offscreen pass per frame at most. The GLB prototypes, materials and geometry
// belong to AssetManager, so only the temporary scene graph is detached here.
export class ThumbnailBakery {
  constructor(renderer, assets, bus, defs) {
    this.renderer = renderer;
    this.assets = assets;
    this.bus = bus;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    this.camera.position.set(6, 5.5, 8).setLength(60);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();
    const key = new THREE.DirectionalLight(0xffedd2, 1.9);
    key.position.set(4, 8, 5);
    const fill = new THREE.DirectionalLight(0xfff9ea, 0.85);
    fill.position.set(-6, 4, 1);
    this.scene.add(key, fill, new THREE.HemisphereLight(0xfff8f0, 0xffdfba, 1.25));
    this.target = new THREE.WebGLRenderTarget(SIZE, SIZE, {
      colorSpace: THREE.SRGBColorSpace, samples: 4,
    });
    this.pixels = new Uint8Array(SIZE * SIZE * 4);

    this.queue = new Set(defs);
    for (const def of defs) {
      // Same promise as BuildingRenderer.preload. A late GLB queues a second
      // pass only if we already took the fallback off the queue.
      if (def.modelPath) assets.ensure(def).then((proto) => {
        if (proto) this.queue.add(def);
      });
    }
  }

  fit(model) {
    // Measure in camera space, including nested transforms and off-centre roofs.
    const bounds = new THREE.Box3();
    const box = new THREE.Box3();
    const view = new THREE.Matrix4();
    model.updateMatrixWorld(true);
    model.traverseVisible((mesh) => {
      if (!mesh.isMesh) return;
      const g = mesh.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      view.multiplyMatrices(this.camera.matrixWorldInverse, mesh.matrixWorld);
      bounds.union(box.copy(g.boundingBox).applyMatrix4(view));
    });
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    const half = Math.max(size.x, size.y, 0.1) * 0.55;
    Object.assign(this.camera, {
      left: center.x - half, right: center.x + half,
      top: center.y + half, bottom: center.y - half,
    });
    this.camera.updateProjectionMatrix();
  }

  capture(def) {
    const model = this.assets.createModel(def);
    this.fit(model);
    const r = this.renderer;
    const previous = r.getRenderTarget();
    const color = r.getClearColor(new THREE.Color());
    const alpha = r.getClearAlpha();
    const shadows = r.shadowMap.enabled;
    this.scene.add(model);
    try {
      r.shadowMap.enabled = false;
      r.setRenderTarget(this.target);
      r.setClearColor(0, 0);
      r.render(this.scene, this.camera);
      r.readRenderTargetPixels(this.target, 0, 0, SIZE, SIZE, this.pixels);
    } finally {
      r.setRenderTarget(previous);
      r.setClearColor(color, alpha);
      r.shadowMap.enabled = shadows;
      this.scene.remove(model);
    }
    if (!this.canvas) {
      this.canvas = new OffscreenCanvas(SIZE, SIZE);
      this.ctx = this.canvas.getContext('2d');
      this.image = this.ctx.createImageData(SIZE, SIZE);
    }
    // WebGL's first scanline is the bottom of the image.
    const stride = SIZE * 4;
    for (let y = 0; y < SIZE; y++) {
      const start = (SIZE - y - 1) * stride;
      this.image.data.set(this.pixels.subarray(start, start + stride), y * stride);
    }
    this.ctx.putImageData(this.image, 0, 0);
    return this.canvas.convertToBlob({ type: 'image/png' }).then(pngUrl);
  }

  update() {
    if (!this.busy && this.queue.size) return this.bake(this.queue.values().next().value);
  }

  async bake(def) {
    this.busy = true;
    this.queue.delete(def);
    try {
      const url = await this.capture(def);
      this.bus.emit('thumbnail:ready', { id: def.id, url });
    } catch (error) {
      console.warn('Preview unavailable', def.id, error);
    } finally {
      this.busy = false;
    }
  }
}
