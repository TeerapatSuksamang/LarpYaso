// Pollution and waste -> visuals (GDD p.08 and p.13). Pure: no Three.js, no DOM, so it is
// unit-tested. Atmosphere.js applies the result; lighting.js stays the single day/night source
// and hazeLighting() only blends on top of its output.

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;

// GDD p.08 environment bands, by rounded pollution (0–100).
export const POLLUTION_FX_BANDS = [
  { max: 10, id: 'clear', th: 'ท้องฟ้าใส ต้นไม้สดชื่น' },
  { max: 25, id: 'haze', th: 'ส่วนใหญ่ยังเขียว มีหมอกควันบางจุด' },
  { max: 50, id: 'smoke', th: 'หญ้าเริ่มเหลือง เห็นควันที่แหล่งกำเนิด' },
  { max: 75, id: 'dull', th: 'ท้องฟ้าหม่น ผู้คนบางส่วนไม่สบาย' },
  { max: Infinity, id: 'heavy', th: 'ควันหนาแน่น ควรตรวจแหล่งมลพิษ' },
];

// GDD p.08 waste backlog bands, by the waste meter (0–100 %).
export const WASTE_FX_BANDS = [
  { max: 25, id: 'none', piles: 0 },
  { max: 50, id: 'bags', piles: 1 }, // bags and markers at accumulation points
  { max: 75, id: 'piles', piles: 2 },
  { max: Infinity, id: 'overflow', piles: 3 }, // overflow and hazy air
];

// Piecewise-linear curves: [pollution, value]. Clear air (≤10) shows nothing.
const HAZE = [[0, 0], [10, 0], [25, 0.1], [50, 0.26], [75, 0.42], [100, 0.58]];
const WILT = [[0, 0], [10, 0], [25, 0.08], [50, 0.4], [75, 0.62], [100, 0.78]];
const SMOKE = [[0, 0.35], [10, 0.35], [25, 0.55], [50, 0.85], [75, 1.05], [100, 1.4]];
const OVERFLOW_HAZE = 0.12;

function curve(points, x) {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i];
    if (x <= x1) {
      const [x0, y0] = points[i - 1];
      return lerp(y0, y1, (x - x0) / (x1 - x0));
    }
  }
  return points[points.length - 1][1];
}

export function pollutionBand(pollution) {
  const p = Math.round(pollution);
  return POLLUTION_FX_BANDS.findIndex((b) => p <= b.max);
}

export function wasteBand(meter) {
  const m = Math.round(meter);
  return WASTE_FX_BANDS.findIndex((b) => m <= b.max);
}

// Target visuals for a metrics snapshot.
//   pollution  0–100, wasteMeter 0–100 %, burnRatio = burned / burnCap (0–1)
export function pollutionVisuals(pollution = 0, wasteMeter = 0, burnRatio = 0) {
  const p = Math.max(0, Math.min(100, pollution || 0));
  const band = pollutionBand(p);
  const wBand = wasteBand(wasteMeter || 0);
  const overflow = WASTE_FX_BANDS[wBand].id === 'overflow';
  return {
    band,
    bandId: POLLUTION_FX_BANDS[band].id,
    haze: clamp01(curve(HAZE, p) + (overflow ? OVERFLOW_HAZE : 0)), // sky and fog blend
    wilt: curve(WILT, p), // grass desaturates towards straw, trees towards olive
    smoke: curve(SMOKE, p), // smoke from polluting stacks
    burnSmoke: clamp01(burnRatio || 0), // incinerator smoke scales with waste burned
    wasteBand: wBand,
    wasteBandId: WASTE_FX_BANDS[wBand].id,
    piles: WASTE_FX_BANDS[wBand].piles,
    overflow,
    inspectSources: band >= 4, // GDD p.08 76–100: prompt to inspect sources
  };
}

const luma = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
// Haze is a warm grey at the sky's own brightness, so it darkens with the night.
export function hazeColor(sky) {
  const l = luma(sky);
  return [Math.min(1, l * 1.04), Math.min(1, l * 0.99), Math.min(1, l * 0.86)];
}

// Blend haze into a lighting.js result. It never replaces the day/night values; it mixes
// the sky towards haze and dims the sun a little. haze = 0 returns identical values.
export function hazeLighting(L, haze = 0) {
  const k = clamp01(haze);
  const hz = hazeColor(L.sky);
  const sky = L.sky.map((v, i) => lerp(v, hz[i], k));
  return {
    ...L,
    sky,
    sunIntensity: L.sunIntensity * (1 - 0.35 * k),
    hemiIntensity: L.hemiIntensity * (1 - 0.08 * k),
    fogColor: sky,
    haze: k,
  };
}

// Ease a displayed value towards its target. Rising is quicker than restoring, so colour
// comes back gradually (GDD p.13 "Restore color gradually"). Rates are units per second.
export function approach(current, target, dtSec, up = 0.5, down = 0.08) {
  if (!(dtSec > 0)) return current;
  const rate = target > current ? up : down;
  const step = rate * dtSec;
  return Math.abs(target - current) <= step ? target : current + Math.sign(target - current) * step;
}
