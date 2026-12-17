import { BUILDINGS, CATEGORIES } from '../data/buildings.js';

// Thai/English switch. Thai stays the source language everywhere in the code; English mode rewrites
// visible text (text nodes plus title/aria-label/placeholder) from a phrase dictionary, longest phrase
// first, so dynamic strings such as "ค่าบำรุง $5/รอบ" translate too. Untranslated text stays Thai.
// Switching back restores the original Thai. No DOM access happens until installI18n() is called.
const PHRASES = {
  // HUD, speed, report
  'เมืองยั่งยืน': 'Sustainable city', 'ประสบการณ์เมือง': 'City XP', 'ความเร็ว': 'Speed', 'หยุดชั่วคราว': 'Pause',
  'รายงานบัญชีเมือง': 'City ledger', 'รายงานบัญชี': 'Ledger', 'ดูรายงาน': 'View report', 'สถิติเมือง': 'City stats',
  'เป้าหมายเมือง': 'City goals', 'เมนูเกม': 'Game menu', 'สรุปวันที่': 'Summary of day', 'วันที่': 'Day',
  'ครบ 24 รอบ': '24 ticks done', 'ปิดบัญชีแล้ว': 'closed', 'ยังไม่มีการปิดบัญชี': 'No ledger closed yet',
  'ยังไม่มีวันที่ปิดบัญชี': 'No closed day yet', 'รอบล่าสุด': 'Latest tick', 'ตัวอย่าง 1 รอบ ไม่ใช่ยอดรวม': 'one sample tick, not a total',
  'ตั้งแต่เริ่มบันทึก': 'Since recording began', 'ต้นงวด': 'Opening', 'ปลายงวด': 'Closing', 'ล่าสุด': 'latest',
  'เงินและรายได้สุทธิต่อรอบ': 'Cash and net income per tick', 'เงินสดเปลี่ยนแปลง': 'Cash change', 'เงินต้นงวด': 'Opening cash',
  'กำไรจากการดำเนินงาน': 'Operating profit', 'รายได้รวม': 'Total income', 'รายได้ฐาน': 'Base income', 'รายได้': 'Income',
  'ภาษีที่เก็บได้': 'Taxes collected', 'ภาษี': 'Tax', 'การค้า': 'Commerce', 'อุตสาหกรรม': 'Industry',
  'ค่าบำรุงรักษา': 'Upkeep', 'ค่าบำรุง': 'Upkeep', 'รวมอาคารที่ไม่ได้ใช้งาน': 'Incl. inactive buildings',
  'รายการเงินสดอื่นสุทธิ': 'Other cash items, net', 'เงินคืนจากรื้อถอน': 'Demolition refunds', 'ซื้อที่ดิน': 'Buy land',
  'เงินช่วยเหลือฉุกเฉิน': 'Emergency grant', 'เงินช่วยเหลือ': 'Grant', 'ปรับยอดจาก URL': 'URL adjustment', 'ปรับยอด (กันเงินติดลบ)': 'Adjustment (no negative cash)',
  'รางวัลเลเวล': 'Level reward', 'รับเงินรางวัล': 'Reward', 'ก่อสร้าง': 'Construction', 'สุทธิ': 'Net', 'วันนี้': 'Today', 'เมื่อวาน': 'Yesterday',
  'ปัจจัยบวก': 'Positives', 'ปัจจัยลบ': 'Negatives', 'ยังไม่มีปัจจัยที่กระทบ': 'No factors yet', 'ตัวคูณรายได้': 'Income multiplier',
  'ตัวคูณร้านค้า': 'Store multiplier', 'โรงงาน': 'Factory', 'ร้านค้า': 'Shops', 'สภาพเมือง': 'City status',
  // metrics
  'ผู้อยู่อาศัย / เตียงทั้งหมด': 'Residents / total beds', 'ผู้อยู่อาศัย': 'Residents', 'ประชากร': 'Population', 'สิ่งแวดล้อม': 'Environment',
  'สุขภาพของประชาชน': 'Citizen health', 'ความสุขของประชาชน': 'Citizen happiness', 'สุขภาพ': 'Health', 'ความสุข': 'Happiness',
  'ความปลอดภัย': 'Safety', 'มลพิษ': 'Pollution', 'แหล่งมลพิษ': 'Pollution sources', 'ดูดซับมลพิษ': 'Pollution absorbed',
  'พลังงานไฟฟ้า': 'Electricity', 'ไฟฟ้าที่ใช้และที่ผลิต': 'Power used and produced', 'ไฟฟ้าที่จ่ายได้': 'Power supplied', 'ไฟฟ้า': 'Power',
  'ผลิต': 'supply', 'ใช้ไฟ': 'power use', 'ใช้': 'use', 'ขยะค้าง (เต็มที่ 100)': 'Waste backlog (max 100)', 'ขยะค้าง': 'Waste backlog',
  'ขยะเข้า': 'Waste in', 'ขยะ': 'Waste', 'การจัดการขยะ': 'Waste management', 'รีไซเคิล': 'Recycle', 'เผา': 'Burn', 'เหลือ': 'left',
  'จากการเผาขยะ': 'From burning waste', 'จ่ายไฟได้': 'power supplied', 'เข้า': 'in', 'หน่วย': 'units', 'งาน': 'jobs', 'คนงาน': 'workers', 'ลูกค้า': 'customers',
  // demand / growth
  'ควรสร้างอะไรต่อ? (ความต้องการของเมือง)': 'What to build next? (city demand)', 'ควรสร้างอะไรต่อ?': 'What to build next?', 'ความต้องการ': 'Demand',
  'ต้องการมาก': 'High demand', 'ปานกลาง': 'Medium', 'ต่ำ': 'Low', 'บ้าน': 'Homes', 'ไม่มีปัญหาเร่งด่วน': 'No urgent problems',
  'ไม่มีเตียงว่าง — สร้างบ้านเพิ่มเพื่อรับคนใหม่': 'No free beds — build more homes for newcomers',
  'ยังไม่มีไฟฟ้า — ไม่มีใครย้ายเข้า': 'No power — nobody moves in', 'ไฟไม่พอ — ย้ายเข้าช้าลง': 'Not enough power — slower arrivals',
  'ไฟไม่พอ — รายได้ลดลง': 'Not enough power — lower income', 'ไฟไม่พอ — รีไซเคิลได้น้อยลง': 'Not enough power — less recycling',
  'ความสุขต่ำกว่า 60 — ย้ายเข้าช้าลง': 'Happiness below 60 — slower arrivals', 'สุขภาพต่ำกว่า 60 — ย้ายเข้าช้าลง': 'Health below 60 — slower arrivals',
  'ร้านค้าหรืองานไม่พอสำหรับครึ่งเมือง — ย้ายเข้าช้าลง': 'Shops or jobs cover under half the city — slower arrivals',
  'เมืองน่าอยู่มาก — ย้ายเข้าเร็วขึ้น': 'Lovely city — faster arrivals', 'ย้ายเข้าตามปกติ': 'Normal arrivals', 'ไม่มีคนย้ายเข้า': 'No arrivals',
  'อัตราย้ายเข้า': 'Arrival rate', 'คน/รอบ': 'people/tick', 'มีคนอยู่': 'Residents', 'เตียงว่าง': 'free beds', 'จาก': 'of',
  'คนที่ยังไม่มีที่ซื้อของ': 'People without a shop', 'ช่องลูกค้า': 'customer slots', 'งานที่ยังขาด': 'Jobs missing', 'งานโรงงาน': 'factory jobs',
  'โหมดเดิม: บ้านมีคนเต็มทันที (?growth=0)': 'Classic mode: homes fill instantly (?growth=0)', 'เปิดหมวดที่เกี่ยวข้อง': 'Open related category',
  'เปิดหมวดพาณิชย์': 'Open Commercial', 'เปิดหมวดโรงงาน': 'Open Industrial', 'ร้านถัดไป': 'Next store', 'รับลูกค้า': 'serves',
  // toasts / placement
  'ยินดีต้อนรับสู่เมืองของคุณ! เลือกอาคารจากแถบด้านล่างเพื่อเริ่มสร้าง': 'Welcome to your city! Pick a building from the bar below to start.',
  'เงินไม่พอตัดต้นไม้ ต้องใช้': 'Not enough cash to clear the tree, need', 'เงินไม่พอ (ต้องใช้': 'Not enough cash (need',
  'อาคารต้องมีด้านที่ติดถนนอย่างน้อย 1 ช่อง': 'A building needs at least 1 cell of road frontage',
  'ด้านหน้าอาคารต้องหันเข้าถนน': 'The building front must face a road', 'ด้านหน้าไม่หันเข้าถนน — กด R เพื่อหมุน': 'Front not facing a road — press R to rotate',
  'สร้างบนแม่น้ำไม่ได้': 'Cannot build on the river', 'ทับอาคารอื่น': 'Overlaps another building', 'ทับถนน': 'Overlaps a road',
  'อยู่นอกแผนที่': 'Outside the map', 'ตำแหน่งไม่ตรงช่องที่ดิน': 'Position does not match a land cell', 'ต้องตัดหรือย้ายต้นไม้ก่อน': 'Clear or move the trees first',
  'เขื่อนต้องติดถนนด้วย': 'The dam must also touch a road', 'เขื่อนต้องติดริมแม่น้ำ': 'The dam must touch the river',
  'ห้ามปิดปลายถนน — ต้องเว้นทางเข้า-ออกไว้ (ช่องสีเหลือง)': 'Do not block the road end — keep the entrance/exit free (yellow tiles)',
  'รื้อไม่ได้: จะทำให้เครือข่ายถนนขาดจากกัน': 'Cannot demolish: it would split the road network', 'รื้อถนนทางเข้าออกเมืองไม่ได้': 'Cannot demolish the city entrance/exit road',
  'รื้อไม่ได้: ด้านหน้า': 'Cannot demolish: the front of the ', 'รื้อไม่ได้:': 'Cannot demolish:', 'จะไม่ติดถนน': 'would lose its road',
  'ไม่มีถนนตรงนี้': 'No road here', 'ไม่พบอาคาร': 'Building not found', 'ไม่พบ Plant นี้': 'Plant not found',
  'Plant นี้ปลดล็อกแล้ว': 'This Plant is already unlocked', 'Plant นี้ยังล็อกอยู่ — ซื้อปลดล็อกก่อน': 'This Plant is locked — buy it first',
  'ต้องติดกับ Plant ที่ปลดล็อกแล้ว (เหนือ/ใต้/ซ้าย/ขวา)': 'Must touch an unlocked Plant (N/S/E/W)', 'ปลดล็อกพื้นที่ก่อนตัดต้นไม้': 'Unlock the area before clearing trees',
  'ปลดล็อก Plant': 'Unlocked Plant', 'แล้ว!': '!', 'วาง': 'Placed', 'แล้ว': '', 'รื้อถอนแล้ว · คืนเงิน': 'Demolished · refunded', 'ตัดต้นไม้แล้ว · จ่าย': 'Tree cleared · paid',
  'ย้ายอาคารแล้ว ฟรี $0': 'Building moved, free $0', 'หมุนอาคารแล้ว': 'Building rotated', 'หมุนอาคารนี้ไม่ได้': 'This building cannot rotate',
  'ย้ายอาคารนี้ไม่ได้': 'This building cannot move', 'กรุณาย้ายอาคารให้เสร็จก่อน': 'Finish moving the building first', 'ไม่ได้เลือกอาคารที่จะย้าย': 'No building selected to move',
  'ไม่ได้เลือกอะไร': 'Nothing selected', 'หมุนไม่ได้ — ด้านอื่นไม่มีถนนให้หันหน้าเข้า หรือมีของขวางอยู่': 'Cannot rotate — no other side faces a road, or something blocks it',
  'มุมหมุนไม่ถูกต้อง': 'Invalid rotation', 'แตะอาคารที่ต้องการย้าย · ย้ายได้ฟรี': 'Tap a building to move · moving is free', 'ย้ายฟรี $0': 'Free move $0', 'ย้ายฟรี': 'Free move',
  'ลากนิ้วเพื่อวาดถนนต่อเนื่อง': 'Drag to draw a continuous road', 'ลากเพื่อเลื่อนแผนที่ · แตะอาคารเพื่อดูข้อมูล · แตะป้าย 🔒 เพื่อขยายเมือง': 'Drag to pan · tap a building for info · tap a 🔒 sign to expand',
  'ลากเมาส์เพื่อเลื่อนจอ · Esc เพื่อกลับ': 'Drag to pan · Esc to go back', 'ตัดไม้ป่า': 'Clear wild trees', 'รื้อสิ่งปลูกสร้าง': 'Demolish structures', 'คืนเงิน': 'refund',
  'ยกเลิกการย้าย': 'Cancel move', 'เลิกใช้เครื่องมือ': 'Stop using tool', 'ยกเลิก': 'Cancel', 'ย้ายตำแหน่ง': 'Move', 'หมุนอาคาร 90°': 'Rotate building 90°', 'หมุน': 'Rotate',
  'กด R หมุน': 'Press R to rotate', 'รื้อถอนและรับเงินคืน': 'Demolish and get refund', 'รื้อถอน': 'Demolish', 'ตัดต้นไม้': 'Clear tree', 'ลากวาดถนน': 'Drag to draw road',
  'เลือก': 'Select', 'เลื่อนจอ': 'Pan', 'ซูมเข้า': 'Zoom in', 'ซูมออก': 'Zoom out', 'ซูม': 'Zoom', 'ปิด': 'Close', 'เปิด': 'On', 'ไป': 'Go', 'ฟรี': 'Free',
  'ต้นไม้ป่า · ตัดแล้วมลพิษ': 'Wild tree · clearing adds pollution', 'ลดมลพิษ': 'Reduces pollution', 'ปลดล็อกที่': 'Unlocks at', 'คน': 'people', 'รอบ': 'tick',
  'ถาวร — รื้อไม่ได้': 'Permanent — cannot demolish', 'ทางเข้าเมือง': 'City entrance', 'ทางออกเมือง': 'City exit', 'สะพานข้ามแม่น้ำ': 'River bridge',
  'เชื่อมต่อถนนแล้ว — ทำงานปกติ': 'Road connected — working normally', 'ไม่ติดถนน — ไม่ทำงาน': 'No road — not working', 'ไม่ติดแม่น้ำ — ไม่ทำงาน': 'Not by the river — not working',
  'ไม่มีขยะให้เผา — ไม่ได้ไฟฟ้า แต่ยังเสียค่าบำรุง': 'No waste to burn — no power, but upkeep still paid', 'เชื่อมต่อเครือข่ายถนน': 'Connected to road network',
  'ทางม้าลาย': 'Crosswalk', 'สามแยก': 'T-junction', 'สี่แยก': 'Intersection', 'มีไฟจราจร': 'Has traffic light', 'ไม่มีไฟจราจร': 'No traffic light',
  'ไฟจราจร: ปิด': 'Traffic light: off', 'ไฟจราจร: เปิด': 'Traffic light: on', 'เปิดไฟจราจรแล้ว': 'Traffic light on', 'ปิดไฟจราจรแล้ว': 'Traffic light off',
  'วางทางม้าลายแล้ว': 'Crosswalk placed', 'ลบทางม้าลายแล้ว': 'Crosswalk removed', 'วางหรือลบทางม้าลาย (ฟรี)': 'Place or remove crosswalk (free)',
  'เปิดหรือปิดไฟจราจรของสามแยกนี้ (ฟรี)': 'Toggle this junction\'s traffic light (free)', 'สี่แยกต้องเปิดไฟจราจรตลอดเวลา ปิดหรือรื้อไม่ได้': 'Four-way junctions always keep their lights on',
  // progress / goals
  'เป้าหมายเมือง 1,000 คน': 'City goal: 1,000 people', 'เป้าหมายหลัก': 'Main goal', 'ถึงเป้าหมายแล้ว!': 'Goal reached!', 'ประชากรเต็ม 1,000 คนแล้ว': 'Population reached 1,000',
  'เมืองครบ 1,000 คนแล้ว': 'City reached 1,000 people', 'เมืองครบ': 'City complete', 'สร้างเมืองต่อ': 'Keep building', 'พอแค่นี้ · กลับเมนู': 'That\'s enough · back to menu',
  'คุณสร้างเมืองสำเร็จแล้ว เล่นต่อได้โดยประชากรจะไม่เกิน 1,000 คน': 'You built the city! Keep playing — population stays capped at 1,000.',
  'เล่นได้อิสระ ไม่มีเวลาจำกัด': 'Free play, no time limit', 'สำเร็จเมื่อรอบที่': 'Reached at tick', 'สำเร็จแล้ว': 'Done', 'ยังไม่สำเร็จ': 'Not yet', 'สำเร็จ': 'Done',
  'ผู้อยู่อาศัยคนแรกย้ายเข้าบ้านแล้ว!': 'The first resident moved in!', 'ร้านหรือโรงงานแห่งแรกเริ่มขายได้แล้ว!': 'The first store or factory made a sale!',
  'บ้านหลังแรก': 'First home', 'วางบ้านและเห็นประชากรเพิ่มขึ้น': 'Place a home and watch the population grow', 'เมืองมีไฟฟ้า': 'City has power',
  'สร้างบ้านริมถนน แล้วผลิตไฟฟ้าให้คนย้ายเข้าเมือง': 'Build homes by the road and generate power so people move in',
  'มีความต้องการไฟฟ้า และผลิตไฟได้พอใช้': 'Has power demand and enough supply', 'ชุมชนสุขภาพดี': 'Healthy community', 'มีประชากร สุขภาพและความสุขอย่างน้อย 80%': 'Has residents, health and happiness at least 80%',
  'ประชากร 100 คนขึ้นไป ไฟพอ สุขภาพและความสุข 80%+ มลพิษไม่เกิน 20%': '100+ people, enough power, health and happiness 80%+, pollution at most 20%',
  'ปลดล็อกยานพาหนะ': 'Unlocks vehicles', 'เมืองเติบโตถึง': 'City grew to', 'โครงสร้างพื้นฐานที่ต้องดูก่อน': 'Infrastructure to check first',
  'มี': 'Has', 'อาคารที่ยังไม่ทำงาน': 'inactive buildings', 'ไม่ติดถนน/แม่น้ำ': 'no road/river', 'เกิดใหม่': 'Respawn',
  'สรุปวัน': 'Day summary', 'เวลาในเมือง': 'City time', '1 ชั่วโมงในเมือง = 1 รอบเศรษฐกิจ': '1 city hour = 1 economy tick',
  'รุ่งเช้า': 'Dawn', 'กลางวัน': 'Day', 'พลบค่ำ': 'Dusk', 'กลางคืน': 'Night', 'ชั่วโมง': 'h',
  // menu / settings
  'เริ่มสร้างเมือง': 'Start building', 'เล่นต่อ': 'Continue', 'เริ่มเมืองใหม่และลบเมืองที่บันทึกไว้หรือไม่?': 'Start a new city and delete the saved one?',
  'เริ่มเมืองใหม่แล้ว': 'New city started', 'เริ่มเมืองใหม่': 'New city', 'เสียงทั้งหมด': 'All sound', 'เพลงประกอบ': 'Music', 'เสียง': 'Sound',
  'ตั้งค่าเสียงและการเคลื่อนไหว': 'Sound and motion settings', 'ลดการเคลื่อนไหว: เปิด (ไม่มีการเด้งและอนุภาคตกแต่ง)': 'Reduced motion: on (no bounce or decorative particles)',
  'ลดการเคลื่อนไหว: ปิด': 'Reduced motion: off', 'ลดการเคลื่อนไหว': 'Reduced motion', 'ปิดเสียง': 'Mute', 'เปิดเสียง': 'Unmute', 'ทั้งหมด': 'All',
  // tips
  'ทางเข้า': 'Entrance', 'ทางออก': 'Exit', 'ต้นไม้': 'Trees', 'ทิศ': 'Direction',
  'อาคาร': 'Building', 'ถนน': 'Road', 'แม่น้ำ': 'River',
};
for (const c of CATEGORIES) { PHRASES[c.th] = c.en; PHRASES[c.short] = c.en; }
for (const b of BUILDINGS) PHRASES[b.th] = b.en;

const THAI = /[฀-๿]/;
const entries = Object.entries(PHRASES).sort((a, b) => b[0].length - a[0].length);
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const matcher = new RegExp(entries.map(([k]) => escapeRe(k)).join('|'), 'g');
let state = { lang: 'th' };

export function translate(text, lang = state.lang) {
  if (lang !== 'en' || !text || !THAI.test(text)) return text;
  const out = text.replace(matcher, (m) => ` ${PHRASES[m]} `);
  return out.replace(/ {2,}/g, ' ').replace(/ ([/,!)·—:])/g, '$1').replace(/([(/]) /g, '$1').replace(/(\S)([·—]) /g, '$1 $2 ').trim();
}
export const tr = (text) => translate(text);
export const getLang = () => state.lang;

// DOM binding ------------------------------------------------------------------------------
const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];
const textOrig = new WeakMap(); // Text -> { src, out }
const attrOrig = new WeakMap(); // Element -> { attr: { src, out } }

function syncText(node) {
  const rec = textOrig.get(node);
  if (rec && node.data === rec.out) {
    if (state.lang === 'th') { node.data = rec.src; textOrig.delete(node); }
    return;
  }
  if (state.lang !== 'en' || !THAI.test(node.data)) return;
  const out = translate(node.data);
  if (out !== node.data) { textOrig.set(node, { src: node.data, out }); node.data = out; }
}
function syncAttrs(el) {
  const recs = attrOrig.get(el) ?? {};
  for (const a of ATTRS) {
    if (!el.hasAttribute?.(a)) continue;
    const val = el.getAttribute(a);
    const rec = recs[a];
    if (rec && val === rec.out) {
      if (state.lang === 'th') { el.setAttribute(a, rec.src); delete recs[a]; }
      continue;
    }
    if (state.lang !== 'en' || !THAI.test(val)) continue;
    const out = translate(val);
    if (out !== val) { recs[a] = { src: val, out }; el.setAttribute(a, out); }
  }
  attrOrig.set(el, recs);
}
function walk(root) {
  if (root.nodeType === 3) return syncText(root);
  if (root.nodeType !== 1) return;
  syncAttrs(root);
  for (const child of root.childNodes) walk(child);
}

let observer = null;
export function installI18n(root = document.body) {
  if (observer) return;
  observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') syncText(r.target);
      else if (r.type === 'attributes') syncAttrs(r.target);
      else for (const n of r.addedNodes) walk(n);
    }
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
export function setLang(lang) {
  state = { lang: lang === 'en' ? 'en' : 'th' };
  if (typeof document === 'undefined') return;
  document.documentElement.lang = state.lang;
  if (document.body) walk(document.body);
}
