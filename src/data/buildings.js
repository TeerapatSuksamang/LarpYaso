import { TAX_PER_CITIZEN } from '../config/constants.js';

// Stats are per active building. Missing entries are zero. Income, upkeep and waste are per tick.
// Waste facilities (GDD p.07): burnCap / recycleCap are units per tick. burnPower, burnPollution,
// recycleSales and recyclePollution are values at full capacity and scale with the volume processed.
export const CATEGORIES = [
  { id: 'residential', short: 'ที่อยู่อาศัย', no: '01', icon: '🏠', th: 'ที่อยู่อาศัย', en: 'Residential' },
  { id: 'commercial', short: 'พาณิชย์', no: '02', icon: '🛍️', th: 'พาณิชยกรรม', en: 'Commercial' },
  { id: 'industrial', short: 'โรงงาน', no: '03', icon: '🏭', th: 'อุตสาหกรรม', en: 'Industrial' },
  { id: 'energy', short: 'พลังงาน', no: '04', icon: '⚡', th: 'พลังงาน', en: 'Energy' },
  { id: 'nature', short: 'ธรรมชาติ/ตกแต่ง', no: '05', icon: '🌳', th: 'ธรรมชาติ/ตกแต่ง', en: 'Nature & Decor' },
  { id: 'services', short: 'บริการ', no: '06', icon: '🏥', th: 'บริการสาธารณะ', en: 'Public Services' },
  { id: 'infrastructure', short: 'ถนน/โครงสร้าง', no: '07', icon: '🛣️', th: 'โครงสร้างพื้นฐาน', en: 'Infrastructure' },
  { id: 'waste', short: 'ขยะ', no: '08', icon: '♻️', th: 'จัดการขยะ', en: 'Waste Management' },
];

export const BUILDINGS = [
  // 07 Infrastructure
  {
    id: 'road', unlockLevel: 1, category: 'infrastructure', th: 'ถนน', en: 'Road', icon: '🛣️',
    w: 4, d: 4, cost: 10, color: 0x8d8d9a, isRoad: true,
    stats: {},
    tags: ['เชื่อมทุกอาคาร', 'ลากเพื่อวาด'],
  },
  // 01 Residential
  {
    id: 'house_small', unlockLevel: 1, category: 'residential', th: 'บ้านเล็ก', en: 'Small House', icon: '🏡',
    modelPath: 'houses/house_small.glb',
    w: 4, d: 4, cost: 200, color: 0xf6b8b0,
    stats: { pop: 5, demand: 2, waste: 1 },
  },
  {
    id: 'house_medium', unlockLevel: 2, category: 'residential', th: 'บ้านกลาง', en: 'Medium House', icon: '🏠',
    modelPath: 'houses/house_medium.glb',
    w: 5, d: 4, cost: 500, color: 0xf7d29a,
    stats: { pop: 15, demand: 5, waste: 3 },
  },
  {
    id: 'house_large', unlockLevel: 4, category: 'residential', th: 'บ้านใหญ่', en: 'Large House', icon: '🏘️',
    modelPath: 'houses/house_large.glb',
    w: 6, d: 5, cost: 900, color: 0xc9b6f0,
    stats: { pop: 30, demand: 9, waste: 6 },
  },
  // 02 Commercial
  {
    id: 'grocery', unlockLevel: 1, category: 'commercial', th: 'ร้านขายของชำ', en: 'Grocery Store', icon: '🛒',
    modelPath: 'commercial/grocery.glb',
    w: 5, d: 4, cost: 400, color: 0xa8e0c0,
    stats: { income: 60, customers: 10, demand: 4, waste: 3 },
  },
  {
    id: 'mall', unlockLevel: 5, category: 'commercial', th: 'ห้างสรรพสินค้า', en: 'Shopping Mall', icon: '🏬',
    modelPath: 'commercial/mall.glb',
    w: 8, d: 6, cost: 1200, color: 0xf4a6c6,
    stats: { income: 200, customers: 40, demand: 12, waste: 10 },
  },
  // 03 Industrial
  {
    id: 'factory_mfg', unlockLevel: 1, category: 'industrial', th: 'โรงงานผลิตสินค้า', en: 'Manufacturing Factory', icon: '🏭',
    modelPath: 'factories/factory_mfg.glb',
    w: 6, d: 6, cost: 700, color: 0xd9a7a0,
    stats: { income: 150, workers: 10, demand: 15, waste: 8, pollution: 15 },
  },
  {
    id: 'factory_chem', unlockLevel: 3, category: 'industrial', th: 'โรงงานเคมี', en: 'Chemical Factory', icon: '🧪',
    modelPath: 'factories/factory_chem.glb',
    w: 7, d: 6, cost: 1000, color: 0xc7a0d8,
    stats: { income: 250, workers: 15, demand: 20, waste: 15, pollution: 30 },
  },
  {
    id: 'factory_green', unlockLevel: 5, category: 'industrial', th: 'โรงงานรักษ์โลก', en: 'Green Factory', icon: '🌿',
    modelPath: 'factories/factory_green.glb',
    w: 6, d: 6, cost: 1200, color: 0xa7dca0,

    stats: { income: 130, workers: 10, demand: 10, waste: 2, pollution: 3 },
=======
    stats: { income: 130, workers: 10, demand: 10, pollution: 3 },
  },
  {
    id: 'factory_recycle', unlockLevel: 6, category: 'industrial', th: 'โรงงานรีไซเคิล', en: 'Recycling Factory', icon: '♻️',
    modelPath: 'factories/factory_recycle.glb',
    w: 7, d: 6, cost: 1400, color: 0x9fd8d0,
    stats: { income: 110, workers: 8, demand: 8, pollution: -5 },

  },
  // 04 Energy
  {
    id: 'wind', unlockLevel: 1, category: 'energy', th: 'กังหันลม', en: 'Wind Turbine', icon: '🌬️',
    modelPath: 'energy/wind.glb',
    w: 4, d: 4, cost: 600, color: 0xe8f2f8,
    stats: { supply: 30, upkeep: 5 },
  },
  {
    id: 'solar', unlockLevel: 4, category: 'energy', th: 'โซลาร์เซลล์', en: 'Solar Farm', icon: '☀️',
    modelPath: 'energy/solar.glb',
    w: 6, d: 5, cost: 1000, color: 0x8fb4e8,
    stats: { supply: 60, upkeep: 8 },
  },
  {
    id: 'oil', unlockLevel: 4, category: 'energy', th: 'โรงไฟฟ้าน้ำมัน', en: 'Oil Power Plant', icon: '🛢️',
    modelPath: 'energy/oil.glb',
    w: 6, d: 6, cost: 800, color: 0xb5a58a,
    stats: { supply: 120, upkeep: 50, pollution: 25 },
  },
  {
    id: 'coal', unlockLevel: 1, category: 'energy', th: 'โรงไฟฟ้าถ่านหิน', en: 'Coal Power Plant', icon: '🪨',
    modelPath: 'energy/coal.glb',
    w: 7, d: 7, cost: 500, color: 0x8a8a96,
    stats: { supply: 100, upkeep: 40, pollution: 35 },
  },
  {
    id: 'hydro', unlockLevel: 6, category: 'energy', th: 'เขื่อนพลังงานน้ำ', en: 'Hydropower Dam', icon: '🌊',
    modelPath: 'energy/hydro.glb',
    w: 8, d: 6, cost: 2000, color: 0xbfcad6, needsRiver: true,
    stats: { supply: 150, upkeep: 15 },
    tags: ['ต้องติดแม่น้ำ + ถนน'],
  },
  // 05 Nature
  {
    id: 'park', unlockLevel: 1, category: 'nature', th: 'สวนสาธารณะ', en: 'Park', icon: '🌳',
    modelPath: 'landscape/park.glb',
    w: 5, d: 5, cost: 200, color: 0x9edc8a,
    stats: { upkeep: 5, happiness: 5, pollution: -3 },
  },
  {
    id: 'single_tree', unlockLevel: 1, category: 'nature', th: 'ต้นไม้เดี่ยว', en: 'Single Tree', icon: '🌳',
    modelPath: 'landscape/single_tree.glb', isTree: true, requiresRoad: false,
    w: 2, d: 2, cost: 40, chopCost: 25, chopPollution: 0.5,
    stats: { upkeep: 0, demand: 0, pollution: -1, happiness: 1 },
  },
  {
    id: 'tree_grove', unlockLevel: 1, category: 'nature', th: 'กลุ่มต้นไม้', en: 'Tree Grove', icon: '🌲',
    modelPath: 'landscape/tree_grove.glb', isTree: true, requiresRoad: false,
    w: 4, d: 4, cost: 90, chopCost: 60, chopPollution: 1.5,
    stats: { upkeep: 0, demand: 0, pollution: -2.5, happiness: 2 },
  },
  // 06 Public services
  {

    id: 'police', category: 'services', th: 'สถานีตำรวจ', en: 'Police Station', icon: '🚓',
=======
    id: 'school', unlockLevel: 2, category: 'services', th: 'โรงเรียน', en: 'School', icon: '🏫',
    modelPath: 'services/school.glb',
    w: 5, d: 5, cost: 600, color: 0xf8d98a,
    stats: { upkeep: 15, demand: 4, happiness: 8, education: 15 },
  },
  {
    id: 'police', unlockLevel: 2, category: 'services', th: 'สถานีตำรวจ', en: 'Police Station', icon: '🚓',
    modelPath: 'services/police.glb',
    w: 5, d: 5, cost: 600, color: 0x9bb8f0,
    stats: { upkeep: 15, demand: 5, safety: 15 },
  },
  {
    id: 'fire', unlockLevel: 3, category: 'services', th: 'สถานีดับเพลิง', en: 'Fire Station', icon: '🚒',
    modelPath: 'services/fire.glb',
    w: 5, d: 5, cost: 600, color: 0xf29a8a,
    stats: { upkeep: 15, demand: 5, safety: 15 },
  },
  {
    id: 'hospital', unlockLevel: 3, category: 'services', th: 'โรงพยาบาล', en: 'Hospital', icon: '🏥',
    modelPath: 'services/hospital.glb',
    w: 6, d: 5, cost: 1000, color: 0xf4f0f0,
    stats: { upkeep: 30, demand: 10, health: 15, waste: 4 },
  },
  // 08 Waste management
  {
    id: 'incinerator', category: 'waste', th: 'เตาเผาขยะ', en: 'Waste Incinerator', icon: '🔥',
    modelPath: 'factories/incinerator.glb',
    w: 6, d: 5, cost: 600, color: 0xc9a48a,
    stats: { upkeep: 15, burnCap: 50, burnPower: 20, burnPollution: 25 },
  },
  {
    id: 'recycling_center', category: 'waste', th: 'ศูนย์รีไซเคิล', en: 'Recycling Center', icon: '♻️',
    modelPath: 'factories/factory_recycle.glb',
    w: 7, d: 6, cost: 1200, color: 0x9fd8d0,
    stats: { upkeep: 25, demand: 10, recycleCap: 30, recycleSales: 50, recyclePollution: 2 },
  },
];

export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));

export const buildingsInCategory = (catId) => BUILDINGS.filter((b) => b.category === catId);

// Short, human-readable stat tags for tooltips (Thai).
export function statTags(def) {
  const s = def.stats || {};
  const t = [];
  if (s.pop) t.push(`👥 ประชากร +${s.pop}`);
  if (s.pop) t.push(`💰 ภาษี $${s.pop * TAX_PER_CITIZEN}/รอบ`);
  if (s.income) t.push(`💰 รายได้ฐาน $${s.income}/รอบ`);
  if (s.customers) t.push(`🛍️ ลูกค้า ${s.customers}`);
  if (s.workers) t.push(`👷 คนงาน ${s.workers}`);
  if (s.upkeep) t.push(`🔧 ค่าบำรุง $${s.upkeep}/รอบ`);
  if (s.happiness) t.push(`😊 สุข +${s.happiness}`);
  if (s.supply) t.push(`⚡ ผลิต +${s.supply}`);
  if (s.demand) t.push(`🔌 ใช้ไฟ ${s.demand}`);
  if (s.waste) t.push(`🗑️ ขยะ +${s.waste}/รอบ`);
  if (s.burnCap) t.push(`🔥 เผาได้ ${s.burnCap}/รอบ`, `⚡ ไฟจากขยะ สูงสุด +${s.burnPower}`, `☁️ มลพิษ สูงสุด +${s.burnPollution}`);
  if (s.recycleCap) t.push(`♻️ รีไซเคิลได้ ${s.recycleCap}/รอบ`, `💰 ขายวัสดุ สูงสุด $${s.recycleSales}/รอบ`, `☁️ มลพิษ สูงสุด +${s.recyclePollution}`);
  if (s.pollution) t.push(`☁️ มลพิษ ${s.pollution > 0 ? '+' : ''}${s.pollution}`);
  if (s.health) t.push(`❤️ สุขภาพเป้าหมาย +${s.health}`);
  if (s.safety) t.push(`🛡️ ความปลอดภัย +${s.safety}`);
  if (def.requiresRoad === false) t.push('ปลูกได้โดยไม่ต้องติดถนน');
  if (def.tags) t.push(...def.tags);
  return t;
}
