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
