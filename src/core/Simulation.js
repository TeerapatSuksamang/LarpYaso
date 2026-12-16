import { BASE_HAPPINESS, TAX_PER_CITIZEN, nextLevelXp, SMALL_ITEM_XP_CAP } from '../config/constants.js';
import { BUILDING_BY_ID } from '../data/buildings.js';

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
const ratio = (available, needed) => needed === 0 ? 1 : clamp(available / needed, 0, 1);

function baseHealth(pollution) {
  if (pollution <= 10) return 100;
  if (pollution <= 25) return 90;
  if (pollution <= 50) return 75;
  if (pollution <= 75) return 55;
  return 35;
}

function multiplier(score) {
  if (score >= 90) return 1.10;
  if (score >= 75) return 1;
  if (score >= 50) return 0.85;
  if (score >= 25) return 0.65;
  return 0.50;
}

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

  // Layout changes update the forecast immediately. Only a tick advances health and pays out.
  recalc(advance = false) {
    const s = this.state;
    const all = this.world.list();
    const active = all.filter((b) => b.active).map((b) => BUILDING_BY_ID[b.defId]);
    const sum = (key, category) => active.reduce((total, def) => {
      if (category && def.category !== category) return total;
      return total + (def.stats[key] ?? 0);
    }, 0);

    const population = sum('pop');
    const supply = sum('supply') + s.bonusPowerSupply;
    const demand = sum('demand');
    const powerRatio = ratio(supply, demand);
    const customerRatio = ratio(population, sum('customers'));
    const workerRatio = ratio(population, sum('workers'));

    const pollution = clamp(sum('pollution') + s.deforestationPollution);
    const targetHealth = clamp(baseHealth(pollution) + sum('health'));
    const current = s.metrics.health;
    const health = advance ? current + clamp(targetHealth - current, -10, 10) : current;
    const happiness = clamp(BASE_HAPPINESS + sum('happiness'));
    const healthMult = multiplier(health);
    const happinessMult = multiplier(happiness);

    const tax = population * TAX_PER_CITIZEN;
    const commerce = sum('income', 'commercial') * customerRatio * happinessMult * powerRatio;
    const industry = sum('income', 'industrial') * workerRatio * healthMult * powerRatio;
    const income = tax + commerce + industry;
    const upkeep = sum('upkeep');
    const net = income - upkeep;

    s.metrics = {
      population, happiness, pollution, environment: 100 - pollution,
      health, targetHealth, education: clamp(sum('education')), safety: clamp(sum('safety')),
      supply, demand, powerRatio, customerRatio, workerRatio, happinessMult, healthMult,
      income, upkeep, net, breakdown: { tax, commerce, industry },
      buildings: all.length, inactive: all.length - active.length,
    };
    if (advance) {
      s.money = Math.max(0, s.money + net);
      s.tick++;
      s.smallItemXp = 0;
      const schools = active.filter((def) => def.id === 'school').length;
      const xp = Math.max(5, Math.floor(income * 0.15 * (1 + 0.15 * schools)));
      this.gainXp(xp);
      this.bus.emit('economy:tick', { income, net, xp });
    }
    this.bus.emit('metrics:changed', s.metrics);
    this.bus.emit('state:changed');
  }

  tick() {
    this.recalc(true);
  }
}
