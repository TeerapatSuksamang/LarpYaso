import {
  BASE_HAPPINESS, HAPPINESS_BLACKOUT_PENALTY, HAPPINESS_HEALTH_WEIGHT, HAPPINESS_SAFETY_WEIGHT,
  HEALTH_BANDS, WASTE_BANDS,
} from '../config/constants.js';
import { BUILDING_BY_ID } from '../data/buildings.js';

// Read-only explanation of why Eco, Happiness and Health look the way they do (Phase 2B tooltips).
// Pure: it mirrors the Simulation terms from the same state and never feeds back into the economy.
// buildings: world records { defId, active }.

const r1 = (n) => Math.round(n * 10) / 10;
const per = (value, cap) => (cap > 0 ? value / cap : 0);
const wasteBand = (m) => WASTE_BANDS.find((b) => b.level === m.waste.level) ?? WASTE_BANDS[0];
const healthBand = (pollution) => HEALTH_BANDS.find((b) => Math.round(pollution) <= b.max).health;

// Sum one stat per building type so the list reads "สวนสาธารณะ ×2".
function bySource(active, key, sign = 1) {
  const groups = new Map();
  for (const b of active) {
    const def = BUILDING_BY_ID[b.defId];
    const v = def.stats[key] ?? 0;
    if (!v || Math.sign(v) !== sign) continue;
    const g = groups.get(def.id) ?? { label: def.th, count: 0, value: 0, id: def.id };
    g.count++;
    g.value += v;
    groups.set(def.id, g);
  }
  return [...groups.values()].sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
}

const line = (label, value, count = 1) => ({ label: count > 1 ? `${label} ×${count}` : label, value: r1(value) });

export function computeBreakdown(state, buildings) {
  const m = state.metrics;
  const active = buildings.filter((b) => b.active);
  const sum = (key) => active.reduce((t, b) => t + (BUILDING_BY_ID[b.defId].stats[key] ?? 0), 0);
  const band = wasteBand(m);
  const ids = new Set(active.map((b) => b.defId));

  // ---- pollution / eco ----
  const emit = bySource(active, 'pollution', 1).map((g) => line(g.label, g.value, g.count));
  const absorb = bySource(active, 'pollution', -1).map((g) => line(g.label, g.value, g.count));
  const burnCap = sum('burnCap');
  const recycleCap = sum('recycleCap');
  const processing = m.waste.burned * per(sum('burnPollution'), burnCap)
    + m.waste.recycled * per(sum('recyclePollution'), recycleCap);
  const ecoMinus = [
    ...emit,
    state.deforestationPollution > 0 && line('ตัดต้นไม้ป่า (ถาวร)', state.deforestationPollution),
    processing > 0.05 && line('เผา/รีไซเคิลขยะ', processing),
    band.pollution > 0 && line('ขยะล้นเมือง', band.pollution),
  ].filter(Boolean);
  const ecoPlus = absorb.map((l) => ({ ...l, value: -l.value }));

  // ---- happiness ----
  const happyBuildings = bySource(active, 'happiness', 1).map((g) => line(g.label, g.value, g.count));
  const healthTerm = HAPPINESS_HEALTH_WEIGHT * (m.health - 100);
  const blackout = HAPPINESS_BLACKOUT_PENALTY * (1 - m.powerRatio);
  const happyPlus = [
    line('ฐานความสุข', BASE_HAPPINESS),
    ...happyBuildings,
    m.safety > 0 && line('ความปลอดภัย (ตำรวจ/ดับเพลิง)', HAPPINESS_SAFETY_WEIGHT * m.safety),
  ].filter(Boolean);
  const happyMinus = [
    healthTerm < -0.05 && line('สุขภาพประชาชนต่ำกว่า 100', healthTerm),
    blackout > 0.05 && line('ไฟไม่พอ', -blackout),
    band.happiness > 0 && line('ขยะกองสูง', -band.happiness),
  ].filter(Boolean);

  // ---- health ----
  const hospitals = active.filter((b) => b.defId === 'hospital').length;
  const hBase = healthBand(m.pollution);
  const healthPlus = [
    line('ฐานตามระดับมลพิษ', hBase),
    hospitals > 0 && line('โรงพยาบาล', sum('health'), hospitals),
  ].filter(Boolean);
  const healthMinus = [band.health > 0 && line('ขยะกองสูง', -band.health)].filter(Boolean);

  // ---- tips (Thai, one line each) ----
  const polluted = Math.round(m.pollution) >= 26;
  const tips = {
    eco: band.level >= 2 ? 'ขยะล้น! สร้างเตาเผาขยะ (5 คน) หรือศูนย์รีไซเคิล (200 คน)'
      : polluted && absorb.length === 0 ? 'ปลูกต้นไม้หรือสร้างสวนสาธารณะเพื่อดูดซับมลพิษ'
        : polluted ? 'ปลูกต้นไม้เพิ่ม หรือย้ายโรงงานและโรงไฟฟ้าถ่านหินออก'
          : 'อากาศดีมาก รักษาไว้ด้วยการปลูกต้นไม้คู่กับโรงงาน',
    happiness: m.powerRatio < 1 ? 'ไฟฟ้าไม่พอ สร้างโรงไฟฟ้าหรือกังหันลมเพิ่ม'
      : band.level >= 2 ? 'ขยะกองสูง สร้างเตาเผาขยะหรือศูนย์รีไซเคิล'
        : m.health < 90 ? 'สุขภาพต่ำ ลดมลพิษหรือสร้างโรงพยาบาล'
          : !ids.has('park') ? 'สร้างสวนสาธารณะเพื่อเพิ่มความสุข +5 ต่อแห่ง'
            : m.safety < 15 ? 'สร้างสถานีตำรวจหรือดับเพลิงเพื่อเพิ่มความปลอดภัย' : 'ความสุขดี ขยายเมืองต่อได้เลย',
    health: !ids.has('hospital') && m.health < 100 ? 'สร้างโรงพยาบาล +15 สุขภาพ'
      : polluted ? 'ลดมลพิษเพื่อดันสุขภาพกลับขึ้น' : band.level >= 2 ? 'จัดการขยะให้ลดลงต่ำกว่า 50%' : 'สุขภาพดี รักษาระดับมลพิษไว้',
  };

  return {
    eco: { kind: 'eco', score: Math.round(m.environment), mult: null, plus: ecoPlus, minus: ecoMinus, tip: tips.eco,
      note: `มลพิษรวม ${r1(m.pollution)}% (ต่ำสุด 0, สูงสุด 100)` },
    happiness: { kind: 'happiness', score: m.happiness, mult: m.happinessMult, plus: happyPlus, minus: happyMinus, tip: tips.happiness,
      note: 'ตัวคูณนี้ใช้กับรายได้ร้านค้า' },
    health: { kind: 'health', score: Math.round(m.health), mult: m.healthMult, plus: healthPlus, minus: healthMinus, tip: tips.health,
      note: `เป้าหมาย ${Math.round(m.targetHealth)}% (เปลี่ยนทีละ 5 ต่อรอบ) · ตัวคูณใช้กับรายได้โรงงาน` },
  };
}
