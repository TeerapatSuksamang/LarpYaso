// Pure helpers for the Eco atmosphere (no Three.js, no DOM) so they can be unit tested.
// eco = 100 - pollution (0..100). Three tiers, blended continuously between keyframes.

export const ECO_CLEAN_MIN = 75;
export const ECO_HAZY_MIN = 40;
export const MAX_SMOG_CLOUDS = 14;
export const MAX_WISPS = 6;
export const SMOG_POOL = 20; // clouds + wisps share one sprite pool

export const ecoTier = (eco) => (eco >= ECO_CLEAN_MIN ? 'clean' : eco >= ECO_HAZY_MIN ? 'hazy' : 'smog');

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));

// Colours are 0xRRGGBB ints. `water` multiplies the river's vertex colours.
const KEYS = [
  { eco: 100, sun: 0xfff6e5, sunI: 1.45, sky: 0xdff4ff, ground: 0xb8e994, hemiI: 0.95, bg: 0xcdeefa, fog: 0, water: 0xffffff },
  { eco: 75, sun: 0xfff1da, sunI: 1.38, sky: 0xdcf0f6, ground: 0xb4e08c, hemiI: 0.93, bg: 0xcbe8f0, fog: 0, water: 0xf4fbfb },
  { eco: 40, sun: 0xe8dcc6, sunI: 1.15, sky: 0xd4dcdc, ground: 0xa6c488, hemiI: 0.88, bg: 0xc4d3d2, fog: 0.0016, water: 0xc9d8cf },
  { eco: 0, sun: 0xd2c89a, sunI: 0.9, sky: 0xc4c2a2, ground: 0x969c6a, hemiI: 0.8, bg: 0xb4b498, fog: 0.0034, water: 0x9caa80 },
];
const COLOR_KEYS = ['sun', 'sky', 'ground', 'bg', 'water'];
const NUM_KEYS = ['sunI', 'hemiI', 'fog'];

export function lerpColor(a, b, t) {
  const ch = (shift) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

// Target scene look for an eco score. Wisps: smoke above polluters from the hazy tier down.
export function ecoProfile(eco) {
  const e = clamp(Number.isFinite(eco) ? eco : 100, 0, 100);
  let i = 0;
  while (i < KEYS.length - 2 && e < KEYS[i + 1].eco) i++;
  const hi = KEYS[i];
  const lo = KEYS[i + 1];
  const t = clamp((hi.eco - e) / (hi.eco - lo.eco));
  const out = { eco: e, tier: ecoTier(e) };
  for (const k of COLOR_KEYS) out[k] = lerpColor(hi[k], lo[k], t);
  for (const k of NUM_KEYS) out[k] = hi[k] + (lo[k] - hi[k]) * t;
  out.smog = clamp((ECO_HAZY_MIN - e) / ECO_HAZY_MIN); // cloud intensity 0..1
  out.wisp = clamp((ECO_CLEAN_MIN - e) / 35); // smoke wisp intensity 0..1
  return out;
}

// One step of per-frame smoothing (frame-rate independent exponential approach).
export function stepProfile(cur, target, dt, rate = 1.6) {
  const k = 1 - Math.exp(-rate * Math.max(0, dt));
  const out = { ...target };
  for (const key of COLOR_KEYS) out[key] = lerpColor(cur[key], target[key], k);
  for (const key of [...NUM_KEYS, 'smog', 'wisp', 'eco']) out[key] = cur[key] + (target[key] - cur[key]) * k;
  out.tier = ecoTier(out.eco);
  return out;
}

// How the shared sprite pool is split: wisps (above polluters) first, clouds with the rest.
export function spriteBudget(profile, polluterCount) {
  const wisps = Math.min(MAX_WISPS, polluterCount, Math.round(MAX_WISPS * profile.wisp));
  const clouds = Math.min(MAX_SMOG_CLOUDS, SMOG_POOL - wisps, Math.round(MAX_SMOG_CLOUDS * profile.smog));
  return { wisps, clouds };
}
