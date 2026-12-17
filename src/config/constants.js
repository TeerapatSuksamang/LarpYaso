// Global tunables. Game-balance numbers live in src/data/, not here.

export const CELL_UNIT = 1; // world units per sub-cell
export const PLANT_SIZE = 80; // sub-cells per Plant edge
export const PLANTS_X = 3;
export const PLANTS_Z = 3;
export const PLANT_COUNT = PLANTS_X * PLANTS_Z; // 9
export const WORLD_CELLS_X = PLANT_SIZE * PLANTS_X; // 240
export const WORLD_CELLS_Z = PLANT_SIZE * PLANTS_Z; // 240
export const START_PLANT = { px: 1, pz: 1 }; // P5 (center)

// P5 is free. Price depends on expansion order, never on the direction chosen.
export const PLANT_UNLOCK_STEP = 2500;

export const ROAD_SIZE = 4; // roads are 4x4 and snap to a 4-cell lattice
export const ROAD_BLOCKS_X = WORLD_CELLS_X / ROAD_SIZE; // 60
export const ROAD_BLOCKS_Z = WORLD_CELLS_Z / ROAD_SIZE; // 60

export const START_MONEY = 5000;
export const SANDBOX_MONEY = 9999;
export const SANDBOX_POWER = 9999;
export const REFUND_RATE = 0.75;
export const TAX_PER_CITIZEN = 0.5;
export const POPULATION_CAP = 1000;
export const MAX_LEVEL_BONUS = 300;
export const BASE_HAPPINESS = 80;
export const GRANT_THRESHOLD = 200;
export const GRANT_AMOUNT = 500;
export const GRANT_COOLDOWN_TICKS = 3;
export const needsGrant = (state) => state.money < GRANT_THRESHOLD && state.metrics.net <= 0;

// City health (GDD p.08). Scores are rounded before thresholds; money keeps full precision.
export const HEALTH_STEP = 5; // max change of actual health per tick
export const HAPPINESS_HEALTH_WEIGHT = 0.4; // × (health − 100)
export const HAPPINESS_SAFETY_WEIGHT = 0.1; // × safety
export const HAPPINESS_BLACKOUT_PENALTY = 20; // × (1 − power ratio)
// Health target by rounded pollution: first band whose max >= pollution.
export const HEALTH_BANDS = [
  { max: 10, health: 100 },
  { max: 25, health: 90 },
  { max: 50, health: 75 },
  { max: 75, health: 55 },
  { max: 100, health: 35 },
];
// Revenue multiplier by rounded score: first band whose min <= score.
export const SCORE_MULTIPLIERS = [
  { min: 90, mult: 1.1 },
  { min: 75, mult: 1 },
  { min: 50, mult: 0.85 },
  { min: 25, mult: 0.65 },
  { min: 0, mult: 0.5 },
];

// Waste (GDD p.07–08). The meter is full at WASTE_METER_UNITS of backlog; the backlog itself is uncapped.
export const WASTE_METER_UNITS = 100;
// Penalties by rounded meter percent after this tick's processing: first band whose max >= percent.
export const WASTE_BANDS = [
  { max: 25, level: 0, health: 0, happiness: 0, pollution: 0 },
  { max: 50, level: 1, health: 0, happiness: 0, pollution: 0 },
  { max: 75, level: 2, health: 5, happiness: 5, pollution: 0 },
  { max: Infinity, level: 3, health: 10, happiness: 10, pollution: 10 },
];

// Simulation
export const TICK_MS = 10000; // base tick at 1x speed
export const SPEEDS = { pause: 0, x1: 1, x2: 2 };
// Frame-rate independence (GDD p.14): real time feeds a fixed-step accumulator. A frame longer than
// SIM_MAX_FRAME_MS (a hidden tab, a debugger pause) is capped, so the city never fast-forwards wildly.
export const SIM_STEP_MS = 1000 / 30;
export const SIM_MAX_FRAME_MS = 2000;

// Camera
export const CAMERA_ELEVATION_DEG = 36; // COC-style pitch (true isometric = 35.26)
export const CAMERA_BASE_VIEW_HEIGHT = 52; // world units visible vertically at zoom 1
export const CAMERA_MIN_ZOOM = 0.25; // far enough to see all 9 Plants
export const CAMERA_MAX_ZOOM = 4; // close enough to admire models
export const CAMERA_PAN_DAMPING = 4.5; // inertia glide after releasing a drag (higher = stops sooner)
export const CAMERA_EDGE_MARGIN = 22; // elastic overscroll allowed past the world edge (cells)

// Asset pipeline
export const MODEL_FIT = 0.86; // models fill this fraction of the lot
// Resolve against the document so the same build works at / and /LarpYaso/.
export const MODEL_URL = (modelPath) => `./assets/models/${modelPath.replace(/^\/+/, '')}`;

// Main road (P5): row of road blocks, in lattice coordinates
export const MAIN_ROAD_BZ = 24; // gz = 96
export const MAIN_ROAD_BX_START = 20; // gx = 80  (entrance anchor)
export const MAIN_ROAD_BX_END = 39; // gx = 156 (exit anchor)

// Helper: plant index (0..8, 'P1'..'P9') from plant coords
export const plantIndex = (px, pz) => pz * PLANTS_X + px;
export const plantLabel = (idx) => `P${idx + 1}`;

export const LEVEL_BONUS = 100;
export const XP_SCALE = 2;
export const nextLevelXp = level => XP_SCALE * Math.floor(100 * Math.pow(1.35, level - 1));
export const SMALL_ITEM_XP_CAP = 10; // total road and tree XP per economy tick
export const VEHICLES = [
  { unlockLevel: 1, name: 'Classic Compact', modelPath: 'cars/classic_car.glb', kind: 'car' },
  { unlockLevel: 1, name: 'Retro Scooter', modelPath: 'cars/old_scooter.glb', kind: 'moto' },
  { unlockLevel: 2, name: 'Vintage Pickup', modelPath: 'cars/old_pickup_truck.glb', kind: 'car' },
  { unlockLevel: 3, name: 'Delivery Rider', modelPath: 'cars/delivery_rider.glb', kind: 'moto' },
  { unlockLevel: 4, name: 'Family Wagon', modelPath: 'cars/old_wagon.glb', kind: 'car' },
  { unlockLevel: 5, name: 'Modern SUV', modelPath: 'cars/modern_suv.glb', kind: 'car' },
  { unlockLevel: 6, name: 'Electric Mini Bike', modelPath: 'cars/electric_scooter.glb', kind: 'moto' },
  { unlockLevel: 6, name: 'Electric Sedan', modelPath: 'cars/modern_electric_car.glb', kind: 'car' },
];

// Independent representative fleet. One active round per type, times in city seconds.
export const FLEET_LIMIT = 7;
export const FLEET = {
  police:    { base: 'police',           ticks: 2, dwell: 1.2, speed: 4.8 },
  fire:      { base: 'fire',             ticks: 4, dwell: 3,   speed: 3.9 },
  recycling: { base: 'recycling_center', ticks: 1, dwell: 2.5, speed: 3.4 },
  refuse:    { base: 'incinerator',      ticks: 1, dwell: 2.5, speed: 3.4 },
  delivery:  { base: 'industrial',       ticks: 2, dwell: 3,   speed: 4 },
  visitor:   { base: 'entrance',         ticks: 3, dwell: 5,   speed: 4.5 },
  ambulance: { base: 'hospital',                    dwell: 2,   speed: 5.5 },
};

// Residents on screen (GDD p.10–11). Visible people are representatives: they never change the economy.
// Draw limits by population; interpolate between rows.
export const NPC_LIMITS = [
  { population: 0, walkers: 0, cars: 0, motos: 0 },
  { population: 10, walkers: 3, cars: 1, motos: 1 },
  { population: 50, walkers: 10, cars: 3, motos: 2 },
  { population: 100, walkers: 20, cars: 5, motos: 4 },
  { population: 250, walkers: 30, cars: 8, motos: 6 },
  { population: 500, walkers: 50, cars: 12, motos: 8 },
];
// Road blocks travelled: walk up to WALK_MAX, motorcycle up to MOTO_MAX, car beyond.
export const NPC_WALK_MAX_BLOCKS = 3;
export const NPC_MOTO_MAX_BLOCKS = 7;
export const NPC_SPEED = { walk: 1.4, moto: 4.5, car: 5.5 }; // world units per game second
export const NPC_MAX_BUBBLES = 3;

// Building demand and gradual growth (GDD p.06 P1 trial). `state.growth` switches it on;
// `?growth=0` keeps the baseline that fills every active home at once.
export const GROWTH_LOW_SCORE = 60; // health or happiness below this: one arrival every three ticks
export const GROWTH_SLOW_COVERAGE_POP = 10; // from here, shops or jobs under half of residents halve arrivals
export const GROWTH_FAST_MIN_POP = 30; // thriving cities admit two per tick from here
export const GROWTH_FAST_SCORE = 80;
export const GROWTH_TICK_XP_BASE = 4;
export const GROWTH_TICK_XP_STEP = 17; // +1 XP per full $17 of gross operating income
export const GROWTH_TICK_XP_CAP = 8;
export const GROWTH_MILESTONE_XP = 10; // first occupied home, first store or factory sale
export const DEMAND_BANDS = { low: 30, high: 70 }; // <30 low, 30–69 moderate, ≥70 highlighted

// City clock and day/night cycle (GDD). One city hour = one economy tick (TICK_MS). Day 1 starts at 00:00.
// Lighting is visual only: it never changes power, solar output, demand, taxes or upkeep.
export const DAY_HOURS = 24;
export const DAY_PHASES = { sunrise: 5, day: 7, sunset: 17, night: 19 }; // phase start hours

// Sandbox milestones (GDD p.03). Scores are rounded before thresholds. No money, XP or deadlines.
export const MILESTONE_SCORE = 80; // health and happiness for the healthy and sustainable milestones
export const MILESTONE_SUSTAINABLE_POP = 100;
export const MILESTONE_SUSTAINABLE_POLLUTION = 20; // at most, rounded
export const MILESTONES = [
  { id: 'firstHome', icon: '🏠', th: 'บ้านหลังแรก', desc: 'วางบ้านและเห็นประชากรเพิ่มขึ้น' },
  { id: 'powered', icon: '⚡', th: 'เมืองมีไฟฟ้า', desc: 'มีความต้องการไฟฟ้า และผลิตไฟได้พอใช้' },
  { id: 'healthy', icon: '💚', th: 'ชุมชนสุขภาพดี', desc: 'มีประชากร สุขภาพและความสุขอย่างน้อย 80%' },
  { id: 'sustainable', icon: '🌏', th: 'เมืองยั่งยืน', desc: 'ประชากร 100 คนขึ้นไป ไฟพอ สุขภาพและความสุข 80%+ มลพิษไม่เกิน 20%' },
];

// Crosswalks and traffic lights (GDD p.04 and p.11). Signal times are game seconds at 1x.
export const SIGNAL_TIMING = { green: 5, amber: 1, clearance: 1, pedStart: 3, pedFinish: 4 };
