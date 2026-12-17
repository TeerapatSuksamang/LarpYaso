import { addCash } from './Accounts.js';
import {
  PLANTS_X,
  PLANTS_Z,
  PLANT_COUNT,
  PLANT_SIZE,
  PLANT_UNLOCK_STEP,
  START_PLANT,
  plantIndex,
} from '../config/constants.js';

// Owns which of the 9 Plants (3x3, P1..P9) are unlocked. State lives in state.plants.
export class PlantManager {
  constructor(state) {
    this.state = state;
  }

  coords(idx) {
    return { px: idx % PLANTS_X, pz: Math.floor(idx / PLANTS_X) };
  }

  centerCell(idx) {
    const { px, pz } = this.coords(idx);
    return { x: px * PLANT_SIZE + PLANT_SIZE / 2, z: pz * PLANT_SIZE + PLANT_SIZE / 2 };
  }

  plantOfCell(gx, gz) {
    const px = Math.floor(gx / PLANT_SIZE);
    const pz = Math.floor(gz / PLANT_SIZE);
    if (px < 0 || pz < 0 || px >= PLANTS_X || pz >= PLANTS_Z) return -1;
    return plantIndex(px, pz);
  }

  isUnlocked(idx) {
    return !!this.state.plants[idx];
  }

  isCellUnlocked(gx, gz) {
    const idx = this.plantOfCell(gx, gz);
    return idx >= 0 && this.isUnlocked(idx);
  }

  unlockedCount() {
    return this.state.plants.filter(Boolean).length;
  }

  // orthogonally adjacent to at least one unlocked plant
  isAdjacentToUnlocked(idx) {
    const { px, pz } = this.coords(idx);
    const n = [
      [px + 1, pz],
      [px - 1, pz],
      [px, pz + 1],
      [px, pz - 1],
    ];
    return n.some(([x, z]) => x >= 0 && z >= 0 && x < PLANTS_X && z < PLANTS_Z && this.isUnlocked(plantIndex(x, z)));
  }

  isPurchasable(idx) {
    return !this.isUnlocked(idx) && this.isAdjacentToUnlocked(idx);
  }

  purchasable() {
    const out = [];
    for (let i = 0; i < PLANT_COUNT; i++) if (this.isPurchasable(i)) out.push(i);
    return out;
  }

  unlockCost() {
    const count = this.unlockedCount();
    return count < PLANT_COUNT ? count * PLANT_UNLOCK_STEP : null;
  }

  canUnlock(idx) {
    if (!Number.isInteger(idx) || idx < 0 || idx >= PLANT_COUNT) return { ok: false, reason: 'ไม่พบ Plant นี้' };
    if (this.isUnlocked(idx)) return { ok: false, reason: 'Plant นี้ปลดล็อกแล้ว' };
    if (!this.isAdjacentToUnlocked(idx)) return { ok: false, reason: 'ต้องติดกับ Plant ที่ปลดล็อกแล้ว (เหนือ/ใต้/ซ้าย/ขวา)' };
    const cost = this.unlockCost();
    if (this.state.money < cost) return { ok: false, reason: `เงินไม่พอ (ต้องใช้ $${cost.toLocaleString('en-US')})` };
    return { ok: true, cost };
  }

  unlock(idx) {
    const check = this.canUnlock(idx);
    if (!check.ok) return check;
    addCash(this.state, 'land', -check.cost);
    this.state.plants[idx] = true;
    return { ok: true };
  }

  reset() {
    this.state.plants.fill(false);
    this.state.plants[plantIndex(START_PLANT.px, START_PLANT.pz)] = true;
  }
}
