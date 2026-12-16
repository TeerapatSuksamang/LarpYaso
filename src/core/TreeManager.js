import { MAIN_ROAD_BX_END, MAIN_ROAD_BX_START, MAIN_ROAD_BZ, PLANT_COUNT, PLANT_SIZE, ROAD_SIZE, START_PLANT, plantIndex } from '../config/constants.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { addCash } from './Accounts.js';

// Share IDs and occupancy with placed objects so every editor tool sees trees.
export class TreeManager {
  constructor(world) {
    this.world = world;
  }

  scatter() {
    const { grid, plants } = this.world;
    const starter = plantIndex(START_PLANT.px, START_PLANT.pz);
    const randomInt = (n) => Math.floor(Math.random() * n);
    for (let i = 0; i < PLANT_COUNT; i++) {
      const { px, pz } = plants.coords(i);
      const count = i === starter ? 8 + randomInt(3) : 16 + randomInt(7);
      for (let n = 0; n < count; n++) {
        const def = BUILDING_BY_ID[Math.random() < 0.38 ? 'tree_grove' : 'single_tree'];
        for (let attempt = 0; attempt < 100; attempt++) {
          const x = px * PLANT_SIZE + 1 + randomInt(PLANT_SIZE - def.w - 1);
          const z = pz * PLANT_SIZE + 1 + randomInt(PLANT_SIZE - def.d - 1);
          if (x + def.w > MAIN_ROAD_BX_START * ROAD_SIZE - 10 && x < (MAIN_ROAD_BX_END + 1) * ROAD_SIZE + 10 &&
              z + def.d > MAIN_ROAD_BZ * ROAD_SIZE - 10 && z < (MAIN_ROAD_BZ + 1) * ROAD_SIZE + 10) continue;
          if (!grid.rectEvery(x - 1, z - 1, def.w + 2, def.d + 2, (j) => !grid.occ[j] && !grid.river[j])) continue;
          this.world.insert(def, x, z, 0, { wild: true });
          break;
        }
      }
    }
  }

  canChop(b) {
    const cost = BUILDING_BY_ID[b.defId].chopCost;
    if (!this.world.plants.isCellUnlocked(b.x0, b.z0)) return { ok: false, reason: 'ปลดล็อกพื้นที่ก่อนตัดต้นไม้' };
    if (this.world.state.money < cost) return { ok: false, reason: `เงินไม่พอตัดต้นไม้ ต้องใช้ $${cost}` };
    return { ok: true };
  }

  chop(b) {
    const def = BUILDING_BY_ID[b.defId];
    addCash(this.world.state, 'trees', -def.chopCost);
    this.world.state.deforestationPollution += def.chopPollution;
    return def.chopCost;
  }
}
