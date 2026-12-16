// Game balance + catalogue. Pure data: no Three.js, no DOM.
//
// stats fields (all optional, per active building, per tick unless noted):
//   pop         population capacity (houses)
//   tax         tax income at full happiness
//   income      business income at full demand
//   need        population required to run business at 100%
//   economy     economy points
//   happiness   happiness points
//   demand      energy demand        supply   energy supply
//   pollution   pollution emitted    pollutionCut  pollution absorbed/removed
//   waste       waste produced       wasteTreat    waste processed
//   education / health / police / fire   service capacity (people covered)
//   upkeep      running cost per tick

export const CATEGORIES = [
  { id: 'residential', short: 'ที่อยู่อาศัย', no: '01', icon: '🏠', th: 'ที่อยู่อาศัย', en: 'Residential' },
  { id: 'commercial', short: 'พาณิชย์', no: '02', icon: '🛍️', th: 'พาณิชยกรรม', en: 'Commercial' },
  { id: 'industrial', short: 'โรงงาน', no: '03', icon: '🏭', th: 'อุตสาหกรรม', en: 'Industrial' },
  { id: 'energy', short: 'พลังงาน', no: '04', icon: '⚡', th: 'พลังงาน', en: 'Energy' },
  { id: 'nature', short: 'ธรรมชาติ', no: '05', icon: '🌳', th: 'ธรรมชาติ', en: 'Nature' },
  { id: 'services', short: 'บริการ', no: '06', icon: '🏥', th: 'บริการสาธารณะ', en: 'Public Services' },
  { id: 'infrastructure', short: 'ถนน/โครงสร้าง', no: '07', icon: '🛣️', th: 'โครงสร้างพื้นฐาน', en: 'Infrastructure' },
];

export const BUILDINGS = [
  // 07 Infrastructure
  {
    id: 'road', category: 'infrastructure', th: 'ถนน', en: 'Road', icon: '🛣️',
    w: 4, d: 4, cost: 20, color: 0x8d8d9a, isRoad: true,
    stats: {},
    tags: ['เชื่อมทุกอาคาร', 'ลากเพื่อวาด'],
  },
  // 01 Residential
  {
    id: 'house_small', category: 'residential', th: 'บ้านเล็ก', en: 'Small House', icon: '🏡',
    w: 4, d: 4, cost: 300, color: 0xf6b8b0,
    stats: { pop: 6, tax: 8, demand: 2, waste: 1, upkeep: 1 },
  },
  {
    id: 'house_medium', category: 'residential', th: 'บ้านกลาง', en: 'Medium House', icon: '🏠',
    w: 5, d: 4, cost: 550, color: 0xf7d29a,
    stats: { pop: 12, tax: 15, demand: 3, waste: 2, upkeep: 2 },
  },
  {
    id: 'house_large', category: 'residential', th: 'บ้านใหญ่', en: 'Large House', icon: '🏘️',
    w: 6, d: 5, cost: 900, color: 0xc9b6f0,
    stats: { pop: 24, tax: 28, demand: 5, waste: 4, upkeep: 3 },
  },
  // 02 Commercial
  {
    id: 'grocery', category: 'commercial', th: 'ร้านขายของชำ', en: 'Grocery Store', icon: '🛒',
    w: 5, d: 4, cost: 600, color: 0xa8e0c0,
    stats: { income: 22, need: 30, economy: 8, happiness: 2, demand: 3, waste: 1, upkeep: 2 },
  },
  {
    id: 'mall', category: 'commercial', th: 'ห้างสรรพสินค้า', en: 'Shopping Mall', icon: '🏬',
    w: 8, d: 6, cost: 2200, color: 0xf4a6c6,
    stats: { income: 85, need: 150, economy: 30, happiness: 6, demand: 12, waste: 4, upkeep: 8 },
  },
  // 03 Industrial — General path
  {
    id: 'factory_mfg', category: 'industrial', path: 'general', th: 'โรงงานผลิตสินค้า', en: 'Manufacturing Factory', icon: '🏭',
    w: 6, d: 6, cost: 1500, color: 0xd9a7a0,
    stats: { income: 70, need: 40, economy: 25, pollution: 12, waste: 5, demand: 10, upkeep: 5 },
  },
  {
    id: 'factory_chem', category: 'industrial', path: 'general', th: 'โรงงานเคมี', en: 'Chemical Factory', icon: '🧪',
    w: 7, d: 6, cost: 2200, color: 0xc7a0d8,
    stats: { income: 125, need: 60, economy: 45, pollution: 22, waste: 8, demand: 14, upkeep: 8 },
  },
  // 03 Industrial — Green path
  {
    id: 'factory_green', category: 'industrial', path: 'green', th: 'โรงงานรักษ์โลก', en: 'Green Factory', icon: '🌿',
    w: 6, d: 6, cost: 1800, color: 0xa7dca0,
    stats: { income: 50, need: 40, economy: 18, pollution: 2, waste: 2, happiness: 1, demand: 8, upkeep: 4 },
  },
  {
    id: 'factory_recycle', category: 'industrial', path: 'green', th: 'โรงงานรีไซเคิล', en: 'Recycling Factory', icon: '♻️',
    w: 7, d: 6, cost: 2000, color: 0x9fd8d0,
    stats: { income: 30, need: 30, economy: 10, wasteTreat: 22, pollutionCut: 6, demand: 8, upkeep: 5 },
  },
  // 04 Energy
  {
    id: 'wind', category: 'energy', th: 'กังหันลม', en: 'Wind Turbine', icon: '🌬️',
    w: 4, d: 4, cost: 400, color: 0xe8f2f8,
    stats: { supply: 8, upkeep: 1 },
  },
  {
    id: 'solar', category: 'energy', th: 'โซลาร์เซลล์', en: 'Solar Farm', icon: '☀️',
    w: 6, d: 5, cost: 900, color: 0x8fb4e8,
    stats: { supply: 20, upkeep: 2 },
  },
  {
    id: 'oil', category: 'energy', th: 'โรงไฟฟ้าน้ำมัน', en: 'Oil Power Plant', icon: '🛢️',
    w: 6, d: 6, cost: 1200, color: 0xb5a58a,
    stats: { supply: 45, pollution: 14, upkeep: 6 },
  },
  {
    id: 'coal', category: 'energy', th: 'โรงไฟฟ้าถ่านหิน', en: 'Coal Power Plant', icon: '🪨',
    w: 7, d: 7, cost: 1600, color: 0x8a8a96,
    stats: { supply: 80, pollution: 24, upkeep: 9 },
  },
  {
    id: 'hydro', category: 'energy', th: 'เขื่อนพลังงานน้ำ', en: 'Hydropower Dam', icon: '🌊',
    w: 8, d: 6, cost: 3000, color: 0xbfcad6, needsRiver: true,
    stats: { supply: 120, upkeep: 6 },
    tags: ['ต้องติดแม่น้ำ + ถนน'],
  },
  // 05 Nature
  {
    id: 'park', category: 'nature', th: 'สวนสาธารณะ', en: 'Park', icon: '🌳',
    w: 5, d: 5, cost: 350, color: 0x9edc8a,
    stats: { happiness: 6, pollutionCut: 3, upkeep: 1 },
  },
  // 06 Public services
  {
    id: 'school', category: 'services', th: 'โรงเรียน', en: 'School', icon: '🏫',
    w: 5, d: 5, cost: 800, color: 0xf8d98a,
    stats: { education: 150, happiness: 2, demand: 4, upkeep: 6 },
  },
  {
    id: 'police', category: 'services', th: 'สถานีตำรวจ', en: 'Police Station', icon: '🚓',
    w: 5, d: 5, cost: 800, color: 0x9bb8f0,
    stats: { police: 200, demand: 4, upkeep: 6 },
  },
  {
    id: 'fire', category: 'services', th: 'สถานีดับเพลิง', en: 'Fire Station', icon: '🚒',
    w: 5, d: 5, cost: 800, color: 0xf29a8a,
    stats: { fire: 200, demand: 4, upkeep: 6 },
  },
  {
    id: 'hospital', category: 'services', th: 'โรงพยาบาล', en: 'Hospital', icon: '🏥',
    w: 6, d: 5, cost: 1500, color: 0xf4f0f0,
    stats: { health: 250, happiness: 1, demand: 8, upkeep: 10 },
  },
];

export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));

export const buildingsInCategory = (catId) => BUILDINGS.filter((b) => b.category === catId);

// Short, human-readable stat tags for tooltips (Thai).
export function statTags(def) {
  const s = def.stats || {};
  const t = [];
  if (s.pop) t.push(`👥 ประชากร +${s.pop}`);
  if (s.tax) t.push(`💰 ภาษี +${s.tax}`);
  if (s.income) t.push(`💰 รายได้ +${s.income}`);
  if (s.economy) t.push(`📈 เศรษฐกิจ +${s.economy}`);
  if (s.happiness) t.push(`😊 สุข +${s.happiness}`);
  if (s.supply) t.push(`⚡ ผลิต +${s.supply}`);
  if (s.demand) t.push(`🔌 ใช้ไฟ ${s.demand}`);
  if (s.pollution) t.push(`☁️ มลพิษ +${s.pollution}`);
  if (s.pollutionCut) t.push(`🍃 ลดมลพิษ ${s.pollutionCut}`);
  if (s.waste) t.push(`🗑️ ขยะ +${s.waste}`);
  if (s.wasteTreat) t.push(`♻️ กำจัดขยะ ${s.wasteTreat}`);
  if (s.education) t.push(`🎓 การศึกษา ${s.education}`);
  if (s.health) t.push(`❤️ สุขภาพ ${s.health}`);
  if (s.police) t.push(`🛡️ ความปลอดภัย ${s.police}`);
  if (s.fire) t.push(`🔥 ดับเพลิง ${s.fire}`);
  if (def.tags) t.push(...def.tags);
  return t;
}
