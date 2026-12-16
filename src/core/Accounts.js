import { DAY_HOURS } from '../config/constants.js';

// Daily accounts and report (GDD p.06 "What the report counts", p.12 "Daily report").
// Pure state helpers: no DOM, no Three.js, no timers. Full precision is kept; round only for display.
//
// state.accounts = {
//   today:     open period for the current day (day, ticks completed out of 24)
//   yesterday: the last closed day, or null until the first midnight
//   lifetime:  "All time", updated with every transaction as it happens (never re-added at midnight)
//   lastTick:  the latest settlement on its own, never a period total
// }

// Other cash movements. Outflows are recorded as negative amounts, inflows as positive.
export const CASH_KINDS = ['construction', 'land', 'trees', 'refunds', 'grants', 'levels', 'sandbox', 'adjustments'];
const SUM_KEYS = ['tax', 'commerce', 'industry', 'recycling', 'gross', 'upkeep', 'operating', 'adjustment'];
const WASTE_SUMS = ['generated', 'recycled', 'burned'];
const CONDITION_KEYS = ['population', 'health', 'happiness', 'pollution'];

function conditionsOf(metrics) {
  return Object.fromEntries(CONDITION_KEYS.map((k) => [k, metrics[k]]));
}

export function openPeriod(day, cash, backlog, conditions = null, ticks = 0) {
  return {
    day, ticks, openingCash: cash, closingCash: cash,
    ...Object.fromEntries(SUM_KEYS.map((k) => [k, 0])),
    other: Object.fromEntries(CASH_KINDS.map((k) => [k, 0])),
    waste: { generated: 0, recycled: 0, burned: 0, openingBacklog: backlog, closingBacklog: backlog },
    conditions: { opening: conditions, latest: conditions },
  };
}

export function createAccounts(cash, backlog = 0) {
  return { today: openPeriod(1, cash, backlog), yesterday: null, lifetime: openPeriod(null, cash, backlog), lastTick: null };
}

export const otherNet = (p) => CASH_KINDS.reduce((t, k) => t + p.other[k], 0);
// Change in cash = operating profit + other net cash movements + cash adjustment (GDD p.06).
export const cashChange = (p) => p.operating + otherNet(p) + p.adjustment;

const periods = (acc) => [acc.today, acc.lifetime];

// Every cash movement outside a settlement goes through here, including while paused.
export function addCash(state, kind, amount) {
  state.money += amount;
  const acc = state.accounts;
  if (!acc || !amount) return;
  for (const p of periods(acc)) {
    p.other[kind] += amount;
    p.closingCash = state.money;
  }
}

// Fill the opening snapshot once metrics exist; never sum snapshots.
export function noteConditions(state) {
  const acc = state.accounts;
  if (!acc) return;
  for (const p of periods(acc)) {
    p.conditions.opening ??= conditionsOf(state.metrics);
    p.conditions.latest ??= conditionsOf(state.metrics);
  }
}

// Record one settlement from Simulation's tick results, after cash, backlog, metrics and tick moved.
// r: { tax, commerce, industry, recycling, upkeep, adjustment, waste: { incoming, recycled, burned } }
export function recordTick(state, r) {
  const acc = state.accounts;
  if (!acc) return null;
  const gross = r.tax + r.commerce + r.industry + r.recycling;
  const line = {
    tax: r.tax, commerce: r.commerce, industry: r.industry, recycling: r.recycling,
    gross, upkeep: r.upkeep, operating: gross - r.upkeep, adjustment: r.adjustment,
  };
  const conditions = conditionsOf(state.metrics);
  for (const p of periods(acc)) {
    for (const k of SUM_KEYS) p[k] += line[k];
    p.ticks++;
    p.closingCash = state.money;
    p.waste.generated += r.waste.incoming;
    p.waste.recycled += r.waste.recycled;
    p.waste.burned += r.waste.burned;
    p.waste.closingBacklog = state.wasteBacklog;
    p.conditions.opening ??= conditions;
    p.conditions.latest = conditions;
  }
  acc.lastTick = {
    ...line, day: acc.today.day, hour: acc.today.ticks % DAY_HOURS, // 1..23, 0 = midnight
    tick: state.tick, population: state.metrics.population, waste: { ...r.waste },
  };
  return acc.lastTick;
}

// The 24th settlement belongs to the day that just ended: close it, then open the next day with
// the previous closing cash. Closing never collects taxes or pays expenses again.
export function closeDayIfDone(state) {
  const acc = state.accounts;
  if (!acc || acc.today.ticks < DAY_HOURS) return null;
  const report = acc.today;
  report.closingCash = state.money;
  acc.yesterday = report;
  acc.today = openPeriod(report.day + 1, report.closingCash, report.waste.closingBacklog, report.conditions.latest);
  return report;
}

// ---------- save / load ----------
const num = (v) => Number.isFinite(v);
const tickCount = (v, max = Infinity) => Number.isSafeInteger(v) && v >= 0 && v <= max;

function validPeriod(p, { daily }) {
  if (!p || typeof p !== 'object') return false;
  if (daily ? !(Number.isSafeInteger(p.day) && p.day >= 1) : p.day !== null) return false;
  if (!tickCount(p.ticks, daily ? DAY_HOURS - 1 : Infinity) && !(daily === 'closed' && p.ticks === DAY_HOURS)) return false;
  if (!num(p.openingCash) || !num(p.closingCash) || !SUM_KEYS.every((k) => num(p[k]))) return false;
  if (!p.other || !CASH_KINDS.every((k) => num(p.other[k]))) return false;
  const w = p.waste;
  if (!w || ![...WASTE_SUMS, 'openingBacklog', 'closingBacklog'].every((k) => num(w[k]) && w[k] >= 0)) return false;
  const c = p.conditions;
  const snap = (s) => s === null || (s && CONDITION_KEYS.every((k) => num(s[k])));
  return !!c && snap(c.opening) && snap(c.latest);
}

const clonePeriod = (p) => ({
  ...p, other: { ...p.other }, waste: { ...p.waste },
  conditions: {
    opening: p.conditions.opening && { ...p.conditions.opening },
    latest: p.conditions.latest && { ...p.conditions.latest },
  },
});

export function saveAccounts(acc) {
  return {
    today: clonePeriod(acc.today),
    yesterday: acc.yesterday && clonePeriod(acc.yesterday),
    lifetime: clonePeriod(acc.lifetime),
    lastTick: acc.lastTick && { ...acc.lastTick, waste: { ...acc.lastTick.waste } },
  };
}

// Returns restored accounts, or null when missing or inconsistent with the clock (the caller migrates).
// clock: { day, hour } from the restored city clock; today's ticks must match the completed hours.
export function loadAccounts(data, clock) {
  if (!data || typeof data !== 'object') return null;
  const { today, yesterday = null, lifetime, lastTick = null } = data;
  if (!validPeriod(today, { daily: true }) || !validPeriod(lifetime, { daily: false })) return null;
  if (yesterday !== null && !(validPeriod(yesterday, { daily: 'closed' }) && yesterday.day === today.day - 1)) return null;
  if (today.day !== clock.day || today.ticks !== clock.hour) return null;
  if (lastTick !== null && !(lastTick && SUM_KEYS.every((k) => num(lastTick[k])))) return null;
  return saveAccounts({ today, yesterday, lifetime, lastTick });
}
