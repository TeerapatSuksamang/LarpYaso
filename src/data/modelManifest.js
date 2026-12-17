import { BUILDINGS } from './buildings.js';
import { VEHICLES } from '../config/constants.js';

// Canonical drop-in model manifest. Every entity that can use a real .glb is listed here with one
// lowercase path under public/assets/models/. Drop a correctly named file in and the game uses it
// (scaled to the footprint, centred, bottom at y=0); until then the procedural fallback is drawn.
export const MODEL_FOLDERS = ['houses', 'commercial', 'factories', 'energy', 'services', 'landscape', 'cars', 'humans'];

export const HUMAN_MODELS = [
  { id: 'man', th: 'ผู้ชาย', en: 'Man' },
  { id: 'woman', th: 'ผู้หญิง', en: 'Woman' },
  { id: 'boy', th: 'เด็กชาย', en: 'Boy' },
  { id: 'girl', th: 'เด็กหญิง', en: 'Girl' },
];
export const HUMAN_PATHS = HUMAN_MODELS.map((h) => `humans/${h.id}.glb`);

const KIND_OF = { residential: 'building', commercial: 'building', industrial: 'building', energy: 'building', services: 'building', waste: 'building', nature: 'building' };

export function buildManifest() {
  const list = [];
  for (const b of BUILDINGS) {
    if (!b.modelPath) continue;
    list.push({ key: b.id, kind: b.isTree ? 'tree' : KIND_OF[b.category] ?? 'building', th: b.th, en: b.en, w: b.w, d: b.d, path: b.modelPath });
  }
  for (const v of VEHICLES) {
    list.push({ key: v.modelPath, kind: 'vehicle', th: v.name, en: v.name, w: null, d: null, path: v.modelPath });
  }
  for (const h of HUMAN_MODELS) {
    list.push({ key: `human:${h.id}`, kind: 'citizen', th: h.th, en: h.en, w: null, d: null, path: `humans/${h.id}.glb` });
  }
  return list;
}

export const MODEL_MANIFEST = buildManifest();

// existing: iterable of paths relative to public/assets/models (e.g. 'houses/house_small.glb').
export const missingModels = (existing) => {
  const have = new Set(existing);
  return MODEL_MANIFEST.filter((m) => !have.has(m.path));
};
