
import {
  BASE_HAPPINESS, HAPPINESS_BLACKOUT_PENALTY, HAPPINESS_HEALTH_WEIGHT, HAPPINESS_SAFETY_WEIGHT,
  HEALTH_BANDS, HEALTH_STEP, SCORE_MULTIPLIERS, TAX_PER_CITIZEN, WASTE_BANDS, WASTE_METER_UNITS,
} from '../config/constants.js';
=======
import { BASE_HAPPINESS, TAX_PER_CITIZEN, nextLevelXp, SMALL_ITEM_XP_CAP } from '../config/constants.js';

import { BUILDING_BY_ID } from '../data/buildings.js';
import { processWaste } from './WasteSystem.js';

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
const ratio = (available, needed) => needed === 0 ? 1 : clamp(available / needed, 0, 1);
const baseHealth = (pollution) => HEALTH_BANDS.find((b) => Math.round(pollution) <= b.max).health;
const multiplier = (score) => SCORE_MULTIPLIERS.find((b) => Math.round(score) >= b.min).mult;
const WASTE_KEYS = ['waste', 'burnCap', 'burnPower', 'burnPollution', 'recycleCap', 'recycleSales', 'recyclePollution'];

export class Simulation {
  constructor(state, world, bus) {
    this.state = state;
    this.world = world;
    this.bus = bus;
    bus.on('world:placed', (def) => {
      let xp = Math.max(2, Math.floor(def.cost * 0.03));
      if (def.isRoad || def.isTree) {
        xp = Math.min(xp, SMALL_ITEM_XP_CAP - state.smallItemXp);
        state.smallItemXp += xp;
      }
      this.gainXp(xp);
    });
  }

  gainXp(amount) {
    const s = this.state;
    s.xp += amount;
    while (s.xp >= s.nextLevelXp) {
      s.xp -= s.nextLevelXp;
      s.level++;
      s.nextLevelXp = nextLevelXp(s.level);
      const bonus = s.level * 250;
      s.money += bonus;
      this.bus.emit('level:up', { level: s.level, bonus });
    }
  }

  // GDD p.06 tick order: snapshot → waste → quality of life → accounts → display.
  // Layout changes update the forecast immediately. Only a tick moves health, the backlog and cash.
  recalc(advance = false) {
    const s = this.state;
    const all = this.world.list();
    const active = all.filter((b) => b.active).map((b) => BUILDING_BY_ID[b.defId]);
    const sum = (key, category) => active.reduce((total, def) => {
      if (category && def.category !== category) return total;
      return total + (def.stats[key] ?? 0);
    }, 0);

    // 1 Snapshot
    const population = sum('pop');
=======
    const supply = sum('supply') + s.bonusPowerSupply;
    const demand = sum('demand');
    const plantSupply = sum('supply') + s.bonusPower;

    // 2 Waste and power
    const totals = Object.fromEntries(WASTE_KEYS.map((k) => [k, sum(k)]));
    const w = processWaste(s.wasteBacklog, totals, plantSupply, demand);
    const { supply, powerRatio } = w;
    const meter = Math.min(100, Math.round((w.left / WASTE_METER_UNITS) * 100));
    const band = WASTE_BANDS.find((b) => meter <= b.max);


    // 3 Quality of life
    const pollution = clamp(sum('pollution') + w.pollution + band.pollution);
    const targetHealth = clamp(baseHealth(pollution) + sum('health') - band.health);
=======
    const pollution = clamp(sum('pollution') + s.deforestationPollution);
    const targetHealth = clamp(baseHealth(pollution) + sum('health'));

    const current = s.metrics.health;
    const health = advance ? current + clamp(targetHealth - current, -HEALTH_STEP, HEALTH_STEP) : current;
    const safety = clamp(sum('safety'));
    const happiness = clamp(Math.round(BASE_HAPPINESS
      + HAPPINESS_HEALTH_WEIGHT * (health - 100)
      + sum('happiness')
      + HAPPINESS_SAFETY_WEIGHT * safety
      - HAPPINESS_BLACKOUT_PENALTY * (1 - powerRatio)
      - band.happiness));
    const healthMult = multiplier(health);
    const happinessMult = multiplier(happiness);

    // 4 Accounts
    const customerRatio = ratio(population, sum('customers'));
    const workerRatio = ratio(population, sum('workers'));
    const tax = population * TAX_PER_CITIZEN;
    const commerce = sum('income', 'commercial') * customerRatio * happinessMult * powerRatio;
    const industry = sum('income', 'industrial') * workerRatio * healthMult * powerRatio;
    const recycling = w.sales;
    const income = tax + commerce + industry + recycling;
    const upkeep = sum('upkeep');
    const net = income - upkeep;

    s.metrics = {
      population, happiness, pollution, environment: 100 - pollution,
      health, targetHealth, safety,
      supply, plantSupply, burnPower: w.burnPower, demand, powerRatio,
      customerRatio, workerRatio, happinessMult, healthMult,
      waste: {
        incoming: w.incoming, backlog: s.wasteBacklog, recycled: w.recycled, burned: w.burned,
        left: w.left, meter, level: band.level, recycleCap: totals.recycleCap, burnCap: totals.burnCap,
      },
      income, upkeep, net, breakdown: { tax, commerce, industry, recycling },
      buildings: all.length, inactive: all.length - active.length,
    };
    if (advance) {
      s.wasteBacklog = w.left;
      s.money = Math.max(0, s.money + net);
      s.tick++;
      s.smallItemXp = 0;
      const schools = active.filter((def) => def.id === 'school').length;
      const xp = Math.max(5, Math.floor(income * 0.15 * (1 + 0.15 * schools)));
      this.gainXp(xp);
      this.bus.emit('economy:tick', { income, net, xp });
    }
    // 5 Display
    this.bus.emit('metrics:changed', s.metrics);
    this.bus.emit('state:changed');
  }

  tick() {
    this.recalc(true);
  }
}
