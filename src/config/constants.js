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

export const START_MONEY = 10000;
export const SANDBOX_MONEY = 9999;
export const SANDBOX_POWER = 9999;
export const REFUND_RATE = 0.5;

// Simulation
export const TICK_MS = 1000; // base tick at 1x speed
export const SPEEDS = { pause: 0, x1: 1, x2: 2 };

// Camera
export const CAMERA_ELEVATION_DEG = 36; // COC-style pitch (true isometric = 35.26)
export const CAMERA_BASE_VIEW_HEIGHT = 52; // world units visible vertically at zoom 1
export const CAMERA_MIN_ZOOM = 0.25; // far enough to see all 9 Plants
export const CAMERA_MAX_ZOOM = 4; // close enough to admire models
export const CAMERA_PAN_DAMPING = 4.5; // inertia glide after releasing a drag (higher = stops sooner)
export const CAMERA_EDGE_MARGIN = 22; // elastic overscroll allowed past the world edge (cells)

// Asset pipeline
export const PAD_HEIGHT = 0.2; // top of the building lot pad (models sit exactly here)
export const MODEL_FIT = 0.86; // models fill this fraction of the lot
export const MODEL_URL = (id) => `/assets/models/${id}.glb`;

// Main road (P5): row of road blocks, in lattice coordinates
export const MAIN_ROAD_BZ = 24; // gz = 96
export const MAIN_ROAD_BX_START = 20; // gx = 80  (entrance arch)
export const MAIN_ROAD_BX_END = 39; // gx = 156 (exit arch)

// Helper: plant index (0..8, 'P1'..'P9') from plant coords
export const plantIndex = (px, pz) => pz * PLANTS_X + px;
export const plantLabel = (idx) => `P${idx + 1}`;
