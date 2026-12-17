import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import * as THREE from 'three';
import { AssetManager } from '../render/AssetManager.js';
import { MODEL_FOLDERS, MODEL_MANIFEST, missingModels } from '../data/modelManifest.js';
import { BUILDINGS } from '../data/buildings.js';
import { VEHICLES } from '../config/constants.js';

test('manifest covers every building with art, vehicle and citizen with unique lowercase paths', () => {
  const paths = MODEL_MANIFEST.map((m) => m.path);
  assert.equal(new Set(paths).size, paths.length);
  for (const p of paths) {
    assert.match(p, /^[a-z]+\/[a-z0-9_]+\.glb$/);
    assert.ok(MODEL_FOLDERS.includes(p.split('/')[0]), p);
  }
  for (const b of BUILDINGS.filter((x) => x.modelPath)) assert.ok(paths.includes(b.modelPath), b.id);
  for (const v of VEHICLES) assert.ok(paths.includes(v.modelPath), v.modelPath);
  assert.ok(paths.includes('humans/man.glb'));
});

test('missingModels lists only entries with no file', () => {
  assert.equal(missingModels(MODEL_MANIFEST.map((m) => m.path)).length, 0);
  assert.deepEqual(missingModels(MODEL_MANIFEST.slice(1).map((m) => m.path)).map((m) => m.path), [MODEL_MANIFEST[0].path]);
});

test('every .glb on disk is a manifest path (no misnamed drop-ins)', () => {
  const known = new Set(MODEL_MANIFEST.map((m) => m.path));
  const extras = readdirSync('public/assets/models', { recursive: true })
    .map((n) => n.replaceAll('\\', '/')).filter((n) => n.endsWith('.glb') && !known.has(n));
  // landscape art not yet wired (mansion_house, forest_landscape, park_scene, vegetable_garden) is allowed
  for (const e of extras) assert.ok(e.startsWith('landscape/'), `unmapped model ${e}`);
});

test('a missing .glb resolves null without throwing and procedural model is used', async () => {
  const am = new AssetManager();
  globalThis.fetch = async () => { throw new Error('offline'); };
  const def = BUILDINGS.find((b) => b.id === 'grocery');
  assert.equal(await am.ensure(def), null);
  assert.ok(am.createModel(def));
});

test('fitToLot scales to footprint, centres and grounds; empty scenes do not produce NaN', () => {
  const am = new AssetManager();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 5), new THREE.MeshBasicMaterial());
  mesh.position.set(30, 7, -9);
  const g = am.fitToLot(mesh, { id: 't', w: 4, d: 4 });
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g);
  assert.ok(Math.abs(box.min.y) < 1e-6);
  assert.ok(Math.abs((box.min.x + box.max.x) / 2) < 1e-6 && Math.abs((box.min.z + box.max.z) / 2) < 1e-6);
  const empty = am.fitToLot(new THREE.Group(), { id: 'e', w: 4, d: 4 });
  assert.ok(Number.isFinite(empty.children[0].scale.x) && empty.children[0].scale.x === 1);
});

test('two ids sharing one file fetch it once', async () => {
  const am = new AssetManager();
  let n = 0;
  globalThis.fetch = async () => { n++; return { ok: false, headers: new Headers() }; };
  await Promise.all([am.ensureByPath('cars/x.glb'), am.ensure({ id: 'npc:x', modelPath: 'cars/x.glb' })]);
  assert.equal(n, 1);
});
