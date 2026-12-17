import { createAccounts } from './Accounts.js';
import { BASE_HAPPINESS, PLANT_COUNT, START_MONEY, START_PLANT, nextLevelXp, plantIndex } from '../config/constants.js';

export function emptyMetrics() {
  return {
    population: 0,
    happiness: BASE_HAPPINESS,
    pollution: 0,
    environment: 100,
    health: 100,
    targetHealth: 100,
    safety: 0,
    supply: 0,
    plantSupply: 0,
    burnPower: 0,
    demand: 0,
    powerRatio: 1,
    customerRatio: 1,
    workerRatio: 1,
    happinessMult: 1,
    healthMult: 1.1,
    income: 0,
    upkeep: 0,
    net: 0,
    waste: { incoming: 0, backlog: 0, recycled: 0, burned: 0, left: 0, meter: 0, level: 0, recycleCap: 0, burnCap: 0 },
    // GDD p.06 demand bars and arrivals. occupancy maps home ID -> residents.
    growth: {
      on: false, capacity: 0, vacancies: 0, customers: 0, jobs: 0, occupancy: {},
      homes: 100, shops: 0, industry: 0, rate: 0, reason: 'beds', progress: 0,
    },
    breakdown: { tax: 0, commerce: 0, industry: 0, recycling: 0 },
    buildings: 0,
    inactive: 0,
  };
}

export function createState({ growth = false } = {}) {
  const plants = new Array(PLANT_COUNT).fill(false);
  plants[plantIndex(START_PLANT.px, START_PLANT.pz)] = true;
  return {
    money: START_MONEY,
    speed: 1, // 0 pause, 1, 2
    tick: 0,
    tickMs: 0, // city clock: 1x ms inside the current tick (see CityClock.js)
    clockOriginTick: 0, // tick at which Day 1 00:00 began
    wasteBacklog: 0, // untreated waste carried between ticks (GDD p.07)
    level: 1,
    xp: 0,
    nextLevelXp: nextLevelXp(1),
    smallItemXp: 0,
    deforestationPollution: 0,
    bonusPowerSupply: 0,
    growth, // GDD p.06 gradual growth trial; false keeps the baseline (homes fill at once)
    peakPopulation: 0,
    completed: false,
    residents: 0, // trial population, saved
    arrivalProgress: 0, // fractional arrivals carried while eligible
    xpMilestones: { firstHome: false, firstSales: false }, // growth-trial one-time XP flags
    grantReadyTick: 0,
    accounts: createAccounts(START_MONEY), // daily report (GDD p.06/p.12), see Accounts.js
    milestones: {}, // reached milestone id -> tick (GDD p.03), never revoked
    plants,
    tool: { type: 'select', buildingId: null }, // select | pan | bulldoze | build | move
    rotation: 0, // pre-placement rotation 0..3
    selected: null, // {kind:'building', id} | {kind:'road', bx, bz}
    metrics: emptyMetrics(),
  };
}

export function resetState(state) {
  const fresh = createState({ growth: state.growth });
  Object.assign(state, fresh);
}
