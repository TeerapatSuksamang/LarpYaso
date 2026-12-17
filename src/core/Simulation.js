import {
  LEVEL_BONUS, MAX_LEVEL_BONUS, POPULATION_CAP, BASE_HAPPINESS, HAPPINESS_BLACKOUT_PENALTY, HAPPINESS_HEALTH_WEIGHT, HAPPINESS_SAFETY_WEIGHT,
  HEALTH_BANDS, HEALTH_STEP, SCORE_MULTIPLIERS, SMALL_ITEM_XP_CAP, TAX_PER_CITIZEN,
  WASTE_BANDS, WASTE_METER_UNITS, GROWTH_MILESTONE_XP, nextLevelXp,
} from '../config/constants.js';
import { BUILDINGS, BUILDING_BY_ID } from '../data/buildings.js';
import { addCash, closeDayIfDone, noteConditions, recordTick } from './Accounts.js';
import { admit, arrivalRate, demandScores, growthTickXp, occupancy } from './Growth.js';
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
      if (state.growth) return; // the trial replaces placement XP with two milestones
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
      const bonus = Math.min(MAX_LEVEL_BONUS, s.level * LEVEL_BONUS);
      addCash(s, 'levels', bonus);
      this.bus.emit('level:up', { level: s.level, bonus });
    }
  }

  // GDD p.06 tick order: snapshot → waste → quality of life → accounts → display.
  // Layout changes update the forecast immediately. Only a tick moves health, the backlog and cash.
  recalc(advance = false) {
    const s = this.state;
    const all = this.world.list();
    const activeRecords = all.filter((b) => b.active);
    const active = activeRecords.map((b) => BUILDING_BY_ID[b.defId]);
    const sum = (key, category) => active.reduce((total, def) => {
      if (category && def.category !== category) return total;
      return total + (def.stats[key] ?? 0);
    }, 0);

    // 0 Arrivals (GDD p.06 trial): before the snapshot, from the last scores and power forecast.
    const homes = activeRecords
      .filter((b) => BUILDING_BY_ID[b.defId].category === 'residential')
      .map((b) => ({ id: b.id, capacity: BUILDING_BY_ID[b.defId].stats.pop, waste: BUILDING_BY_ID[b.defId].stats.waste ?? 0 }));
    const capacity = Math.min(POPULATION_CAP, homes.reduce((t, h) => t + h.capacity, 0));
    const customers = sum('customers');
    const jobs = sum('workers');
    const prev = s.metrics;
    if (s.growth) {
      s.residents = Math.min(s.residents, capacity); // residents without a bed leave
      const arrival = arrivalRate({
        population: s.residents, capacity, supply: prev.supply, powerRatio: prev.powerRatio,
        health: prev.health, happiness: prev.happiness, customers, jobs,
      });
      if (advance) {
        const a = admit(s.arrivalProgress, arrival.rate, capacity - s.residents);
        s.residents += a.arrived;
        s.arrivalProgress = a.progress;
      }
    } else {
      s.residents = capacity; // baseline: every active bed is occupied
      s.arrivalProgress = 0;
    }
    const occupied = occupancy(homes, s.residents);

    // 1 Snapshot
    const population = s.residents;
    const demand = sum('demand');
    const plantSupply = sum('supply') + s.bonusPowerSupply;

    // 2 Waste and power. Homes make waste in proportion to occupied beds.
    const totals = Object.fromEntries(WASTE_KEYS.map((k) => [k, sum(k)]));
    totals.waste = sum('waste') - homes.reduce((t, h) => t + h.waste * (1 - occupied[h.id] / h.capacity), 0);
    const w = processWaste(s.wasteBacklog, totals, plantSupply, demand);
    const { supply, powerRatio } = w;
    const meter = Math.min(100, Math.round((w.left / WASTE_METER_UNITS) * 100));
    const band = WASTE_BANDS.find((b) => meter <= b.max);

    // 3 Quality of life. Chopped trees add lasting deforestation pollution on top of the GDD sources.
    const pollution = clamp(sum('pollution') + s.deforestationPollution + w.pollution + band.pollution);
    const targetHealth = clamp(baseHealth(pollution) + sum('health') - band.health);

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
      growth: {
        on: s.growth, capacity, vacancies: capacity - population, customers, jobs, occupancy: occupied,
        ...demandScores({ population, capacity, customers, jobs }),
        // the rate the next tick will use, from this forecast
        ...(s.growth
          ? arrivalRate({ population, capacity, supply, powerRatio, health, happiness, customers, jobs })
          : { rate: 0, reason: 'baseline' }),
        progress: s.arrivalProgress,
      },
    };
    if (advance) {
      s.wasteBacklog = w.left;
      // Cash never goes below zero; the amount prevented is a separate cash adjustment (GDD p.06).
      const unclamped = s.money + net;
      s.money = Math.max(0, unclamped);
      s.tick++;
      recordTick(s, {
        tax, commerce, industry, recycling, upkeep, adjustment: s.money - unclamped,
        waste: { incoming: w.incoming, recycled: w.recycled, burned: w.burned },
      });
      s.smallItemXp = 0;
      let xp = s.growth ? growthTickXp(population, income) : Math.max(5, Math.floor(income * 0.15));
      const reached = [];
      if (s.growth) {
        // One-time city milestones replace placement XP in the trial.
        if (!s.xpMilestones.firstHome && population > 0) reached.push('firstHome');
        if (!s.xpMilestones.firstSales && commerce + industry > 0) reached.push('firstSales');
        for (const key of reached) s.xpMilestones[key] = true;
        xp += reached.length * GROWTH_MILESTONE_XP;
      }
      this.gainXp(xp);
      for (const key of reached) this.bus.emit('growth:milestone', { key, xp: GROWTH_MILESTONE_XP });
      this.bus.emit('economy:tick', { income, net, xp });
      // The 24th settlement closes the day after its own results (and any level reward) are recorded.
      const report = closeDayIfDone(s);
      if (report) this.bus.emit('day:closed', { report });
    } else noteConditions(s);
    const previousPeak = s.peakPopulation;
    s.peakPopulation = Math.max(previousPeak, population);
    if (population > previousPeak) {
      const newItems = BUILDINGS.filter(b => b.unlockPopulation > previousPeak && b.unlockPopulation <= population);
      if (newItems.length) this.bus.emit('toast', {
        text: 'ปลดล็อก ' + newItems.map(b => b.th).join(' · '), kind: 'ok',
      });
    }
    if (!s.completed && population === POPULATION_CAP) {
      s.completed = true;
      this.bus.emit('city:won', { population });
    }
    // 5 Display
    this.bus.emit('metrics:changed', s.metrics);
    this.bus.emit('state:changed');
  }

  tick() {
    this.recalc(true);
  }
}
