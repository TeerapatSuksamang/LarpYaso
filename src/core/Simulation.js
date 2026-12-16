import { BUILDING_BY_ID } from '../data/buildings.js';

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

// Pure city simulation. Reads the world, writes state.metrics / state.money / state.pop.
export class Simulation {
  constructor(state, world, bus) {
    this.state = state;
    this.world = world;
    this.bus = bus;
  }

  // Recompute all metrics from the current layout without advancing time.
  recalc() {
    const s = this.state;
    const all = this.world.list();
    const act = all.filter((b) => b.active);
    const sum = (list, key) => list.reduce((a, b) => a + (BUILDING_BY_ID[b.defId].stats[key] || 0), 0);
    const industrial = act.filter((b) => BUILDING_BY_ID[b.defId].category === 'industrial');
    const commercial = act.filter((b) => BUILDING_BY_ID[b.defId].category === 'commercial');
    const pop = s.pop;

    const popCapacity = sum(act, 'pop');
    const supply = sum(act, 'supply') + s.bonusPower;
    const demand = sum(act, 'demand');
    const powerRatio = demand <= 0 ? 1 : Math.min(1, supply / demand);

    const cov = (cap) => (pop <= 0 ? (cap > 0 ? 100 : 0) : Math.min(100, (cap / pop) * 100));
    const education = cov(sum(act, 'education'));
    const health = cov(sum(act, 'health'));
    const safety = (cov(sum(act, 'police')) + cov(sum(act, 'fire'))) / 2;

    const pollution = clamp((sum(act, 'pollution') - sum(act, 'pollutionCut')) * 2);
    const untreated = Math.max(0, sum(act, 'waste') - sum(act, 'wasteTreat'));
    const waste = clamp(untreated * 4);

    let happiness = 50 + sum(act, 'happiness');
    if (pop > 0) happiness += (education - 50) * 0.08 + (health - 50) * 0.08 + (safety - 50) * 0.08;
    happiness -= pollution * 0.3 + waste * 0.2 + (1 - powerRatio) * 35;
    happiness = clamp(happiness);

    const taxMul = 0.5 + happiness / 100;
    const occupancy = popCapacity > 0 ? Math.min(1, pop / popCapacity) : 0;
    const commerceNeed = sum(commercial, 'need');
    const industryNeed = sum(industrial, 'need');
    const commerceFactor = commerceNeed > 0 ? Math.min(1, pop / commerceNeed) : 0;
    const industryFactor = industryNeed > 0 ? Math.min(1, (pop * 0.5) / industryNeed) : 0;

    const tax = sum(act, 'tax') * taxMul * powerRatio * occupancy;
    const commerce = sum(commercial, 'income') * commerceFactor * powerRatio;
    const industry = sum(industrial, 'income') * industryFactor * powerRatio;
    const economy = (sum(commercial, 'economy') * commerceFactor + sum(industrial, 'economy') * industryFactor) * powerRatio;
    const income = tax + commerce + industry;
    const upkeep = sum(all, 'upkeep');

    s.metrics = {
      population: Math.round(pop),
      popCapacity,
      economy: Math.round(economy),
      happiness: Math.round(happiness),
      pollution: Math.round(pollution),
      environment: Math.round(100 - pollution),
      waste: Math.round(waste),
      education: Math.round(education),
      health: Math.round(health),
      safety: Math.round(safety),
      supply: Math.round(supply),
      demand: Math.round(demand),
      powerRatio,
      income: Math.round(income),
      upkeep: Math.round(upkeep),
      net: Math.round(income - upkeep),
      breakdown: { tax: Math.round(tax), commerce: Math.round(commerce), industry: Math.round(industry) },
      buildings: all.length,
      inactive: all.length - act.length,
      _incomeExact: income - upkeep,
    };
    this.bus.emit('metrics:changed', s.metrics);
    this.bus.emit('state:changed');
  }

  // Advance the city by one tick.
  tick() {
    const s = this.state;
    const m = s.metrics;
    // population drifts toward housing capacity
    const target = m.popCapacity;
    if (s.pop < target) s.pop = Math.min(target, s.pop + Math.max(1, Math.ceil((target - s.pop) * 0.15)));
    else if (s.pop > target) s.pop = Math.max(target, s.pop - Math.max(1, Math.ceil((s.pop - target) * 0.3)));
    this.recalc();
    s.money = Math.max(0, s.money + s.metrics._incomeExact);
    s.tick++;
    this.bus.emit('state:changed');
  }
}
