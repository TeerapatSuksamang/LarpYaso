import { PLANT_COUNT, START_MONEY, START_PLANT, plantIndex } from '../config/constants.js';

export function emptyMetrics() {
  return {
    population: 0,
    popCapacity: 0,
    economy: 0,
    happiness: 50,
    pollution: 0,
    environment: 100,
    waste: 0,
    education: 0,
    health: 0,
    safety: 0,
    supply: 0,
    demand: 0,
    powerRatio: 1,
    income: 0,
    upkeep: 0,
    net: 0,
    breakdown: { tax: 0, commerce: 0, industry: 0 },
    buildings: 0,
    inactive: 0,
  };
}

export function createState() {
  const plants = new Array(PLANT_COUNT).fill(false);
  plants[plantIndex(START_PLANT.px, START_PLANT.pz)] = true;
  return {
    money: START_MONEY,
    speed: 1, // 0 pause, 1, 2
    tick: 0,
    bonusPower: 0,
    pop: 0,
    plants,
    tool: { type: 'select', buildingId: null }, // select | pan | bulldoze | build
    rotation: 0, // pre-placement rotation 0..3
    selected: null, // {kind:'building', id} | {kind:'road', bx, bz}
    metrics: emptyMetrics(),
  };
}

export function resetState(state) {
  const fresh = createState();
  Object.assign(state, fresh);
}
