import { DAY_HOURS, DAY_PHASES } from '../config/constants.js';

// Pure day/night lighting: city hour of day (0..24) -> sky, sun, fill and lamp levels.
// No Three.js here so it can be unit-tested. Values are blended between keyframes, so there
// are no snaps at phase boundaries or at midnight (24:00 equals 00:00). Visual only.
//
// sunAz is measured from +Z towards +X (the camera sits at +X/+Z), sunEl above the horizon.
// At night the key light is a soft moon on the same continuous arc.

const NIGHT = {
  sky: 0x1d2b52, sun: 0x8fa8ff, sunI: 0.38, hemiSky: 0x5d74b8, hemiGround: 0x2c4a52, hemiI: 0.9,
  exposure: 1.0, lamps: 1,
};
const SUNRISE = {
  sky: 0xf8c49a, sun: 0xffa45e, sunI: 1.0, hemiSky: 0xffd9bd, hemiGround: 0xb8c98a, hemiI: 0.88,
  exposure: 1.06, lamps: 0.45,
};
const DAY = {
  sky: 0xcdeefa, sun: 0xfff6e5, sunI: 1.45, hemiSky: 0xdff4ff, hemiGround: 0xb8e994, hemiI: 0.95,
  exposure: 1.05, lamps: 0,
};
const SUNSET = {
  sky: 0xf7b9b4, sun: 0xff9478, sunI: 1.0, hemiSky: 0xffcfd2, hemiGround: 0xaebf8c, hemiI: 0.88,
  exposure: 1.06, lamps: 0.55,
};

const P = DAY_PHASES;
const mid = (a, b) => (a + b) / 2;
// [hour, palette, sun azimuth°, sun elevation°]
export const LIGHT_KEYS = [
  [0, NIGHT, 55, 55],
  [P.sunrise, NIGHT, -30, 30],
  [mid(P.sunrise, P.day), SUNRISE, -20, 12],
  [P.day, DAY, 0, 26],
  [mid(P.day, P.sunset), DAY, 55, 62], // noon: shortest shadows
  [P.sunset, DAY, 110, 26],
  [mid(P.sunset, P.night), SUNSET, 130, 12],
  [P.night, NIGHT, 140, 30],
  [DAY_HOURS, NIGHT, 55, 55],
];

const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const rgb = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
const mixRgb = (a, b, t) => rgb(a).map((v, i) => lerp(v, rgb(b)[i], t));

export function lightingAt(hourOfDay) {
  let h = hourOfDay % DAY_HOURS;
  if (h < 0) h += DAY_HOURS;
  let i = 0;
  while (i < LIGHT_KEYS.length - 2 && h >= LIGHT_KEYS[i + 1][0]) i++;
  const [h0, a, az0, el0] = LIGHT_KEYS[i];
  const [h1, b, az1, el1] = LIGHT_KEYS[i + 1];
  const u = h1 > h0 ? Math.min(1, Math.max(0, (h - h0) / (h1 - h0))) : 0;
  const t = smooth(u); // colours and intensities ease in and out of every key
  const az = (lerp(az0, az1, u) * Math.PI) / 180; // the sun moves at a steady pace
  const el = (lerp(el0, el1, u) * Math.PI) / 180;
  return {
    sky: mixRgb(a.sky, b.sky, t),
    sunColor: mixRgb(a.sun, b.sun, t),
    sunIntensity: lerp(a.sunI, b.sunI, t),
    sunDir: { x: Math.sin(az) * Math.cos(el), y: Math.sin(el), z: Math.cos(az) * Math.cos(el) },
    hemiSky: mixRgb(a.hemiSky, b.hemiSky, t),
    hemiGround: mixRgb(a.hemiGround, b.hemiGround, t),
    hemiIntensity: lerp(a.hemiI, b.hemiI, t),
    exposure: lerp(a.exposure, b.exposure, t),
    lamps: lerp(a.lamps, b.lamps, t), // streetlights, windows and other night emissives (0..1)
  };
}
