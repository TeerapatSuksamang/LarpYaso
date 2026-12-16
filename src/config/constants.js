// Global tunables. Game-balance numbers live in src/data/, not here.

export const CELL_UNIT = 1; // world units per sub-cell
export const PLANT_SIZE = 80; // sub-cells per Plant edge
export const PLANTS_X = 3;
export const PLANTS_Z = 3;
export const PLANT_COUNT = PLANTS_X * PLANTS_Z; // 9
export const WORLD_CELLS_X = PLANT_SIZE * PLANTS_X; // 240
export const WORLD_CELLS_Z = PLANT_SIZE * PLANTS_Z; // 240
export const START_PLANT = { px: 1, pz: 1 }; // P5 (center)

export const PLANT_UNLOCK_COST = 1; // $1 for testing

export const ROAD_SIZE = 4; // roads are 4x4 and snap to a 4-cell lattice
export const ROAD_BLOCKS_X = WORLD_CELLS_X / ROAD_SIZE; // 60
export const ROAD_BLOCKS_Z = WORLD_CELLS_Z / ROAD_SIZE; // 60

export const START_MONEY = 5000;
export const SANDBOX_MONEY = 9999;
export const SANDBOX_POWER = 9999;
export const REFUND_RATE = 0.75;
export const TAX_PER_CITIZEN = 2;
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

export const nextLevelXp = (level) => Math.floor(100 * Math.pow(1.35, level - 1));
export const SMALL_ITEM_XP_CAP = 10; // total road and tree XP per economy tick
export const VEHICLES = [
  { unlockLevel: 1, name: 'Classic Compact', modelPath: 'cars/classic_car.glb' },
  { unlockLevel: 1, name: 'Retro Scooter', modelPath: 'cars/old_scooter.glb' },
  { unlockLevel: 2, name: 'Vintage Pickup', modelPath: 'cars/old_pickup_truck.glb' },
  { unlockLevel: 3, name: 'Delivery Rider', modelPath: 'cars/delivery_rider.glb' },
  { unlockLevel: 4, name: 'Family Wagon', modelPath: 'cars/old_wagon.glb' },
  { unlockLevel: 5, name: 'Modern SUV', modelPath: 'cars/modern_suv.glb' },
  { unlockLevel: 6, name: 'Electric Mini Bike', modelPath: 'cars/electric_scooter.glb' },
  { unlockLevel: 6, name: 'Electric Sedan', modelPath: 'cars/modern_electric_car.glb' },
];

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
