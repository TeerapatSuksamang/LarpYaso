// Building demand and gradual growth (GDD p.06, P1 trial). Pure functions: no state, no events.
import {
  POPULATION_CAP, GROWTH_FAST_MIN_POP, GROWTH_FAST_SCORE, GROWTH_LOW_SCORE, GROWTH_SLOW_COVERAGE_POP,
  GROWTH_TICK_XP_BASE, GROWTH_TICK_XP_CAP, GROWTH_TICK_XP_STEP,
} from '../config/constants.js';

const clamp100 = (v) => Math.max(0, Math.min(100, v));

// Residents fill the oldest active home first (lowest ID). Returns {id: occupants}.
export function occupancy(homes, residents) {
  const out = {};
  let left = residents;
  for (const h of [...homes].sort((a, b) => a.id - b.id)) {
    const n = Math.min(h.capacity, left);
    out[h.id] = n;
    left -= n;
  }
  return out;
}

// Citywide arrival rate per tick. Rules are checked in GDD order; the first match wins.
// Scores are the previous completed health and happiness; power is the current forecast.
export function arrivalRate({ population: P, capacity: H, supply, powerRatio, health, happiness, customers: C, jobs: J }) {
  if (P >= POPULATION_CAP) return { rate: 0, reason: 'cap' };
  if (H - P <= 0) return { rate: 0, reason: 'beds' };
  if (supply <= 0) return { rate: 0, reason: 'power' };
  const hp = Math.round(health);
  const hap = Math.round(happiness);
  if (powerRatio < 1) return { rate: 1 / 3, reason: 'partialPower' };
  if (hp < GROWTH_LOW_SCORE) return { rate: 1 / 3, reason: 'health' };
  if (hap < GROWTH_LOW_SCORE) return { rate: 1 / 3, reason: 'happiness' };
  if (P >= GROWTH_SLOW_COVERAGE_POP && (C < P / 2 || J < P / 2)) return { rate: 1 / 2, reason: 'coverage' };
  if (P >= GROWTH_FAST_MIN_POP && hp >= GROWTH_FAST_SCORE && hap >= GROWTH_FAST_SCORE && C >= P && J >= P) {
    return { rate: 2, reason: 'thriving' };
  }
  return { rate: 1, reason: 'normal' };
}

// One tick of arrivals. Fractions accumulate only while eligible, unused whole arrivals are
// never banked, and the fraction clears at full occupancy or when arrivals stop.
export function admit(progress, rate, vacancies) {
  if (rate <= 0 || vacancies <= 0) return { arrived: 0, progress: 0 };
  const total = progress + rate;
  const whole = Math.floor(total + 1e-9);
  const arrived = Math.min(whole, vacancies);
  const full = arrived === vacancies;
  return { arrived, progress: full ? 0 : Math.max(0, total - whole) };
}

// "What should I build next?" bars, each 0–100.
export function demandScores({ population: P, capacity: H, customers: C, jobs: J }) {
  const V = H - P;
  const B = Math.max(5, Math.ceil(0.2 * P));
  return {
    homes: P >= POPULATION_CAP ? 0 : H === 0 ? 100 : clamp100(100 * (1 - V / B)),
    shops: clamp100(10 * (P - C)),
    industry: clamp100(10 * (P - J)),
  };
}

// Trial tick XP: none without residents, else 4 + 1 per full $17 of gross operating income, at most 8.
export function growthTickXp(population, grossIncome) {
  if (population <= 0) return 0;
  return Math.min(GROWTH_TICK_XP_CAP, GROWTH_TICK_XP_BASE + Math.floor(grossIncome / GROWTH_TICK_XP_STEP));
}
