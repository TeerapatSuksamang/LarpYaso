// Waste processing for one tick (GDD p.07). Pure function: no state, DOM or Three.js.
// Reserving recycling before the power ratio breaks the power ↔ waste circular dependency.
//
// totals: summed stats of active buildings { waste, burnCap, burnPower, burnPollution,
//         recycleCap, recycleSales, recyclePollution }
// baseSupply / demand: power from plants (+ bonus) and total demand, which already
//         includes the recycling centers' own draw.
const ratio = (available, needed) => needed === 0 ? 1 : Math.max(0, Math.min(1, available / needed));
const per = (value, cap) => cap > 0 ? value / cap : 0;

export function processWaste(backlog, totals, baseSupply, demand) {
  const incoming = totals.waste;
  const available = backlog + incoming; // 1 pool
  const reserved = Math.min(available, totals.recycleCap); // 2 reserve recycling
  const burned = Math.min(totals.burnCap, available - reserved); // 3 burn the unreserved remainder
  const burnPower = burned * per(totals.burnPower, totals.burnCap);
  const supply = baseSupply + burnPower;
  const powerRatio = ratio(supply, demand); // 4 power ratio, incinerator output included
  const recycled = reserved * powerRatio; // 5 recycle what the power allows
  const sales = recycled * per(totals.recycleSales, totals.recycleCap);
  const left = available - burned - recycled; // 6 close
  const pollution = burned * per(totals.burnPollution, totals.burnCap)
    + recycled * per(totals.recyclePollution, totals.recycleCap);
  return { incoming, available, reserved, burned, recycled, left, burnPower, supply, powerRatio, sales, pollution };
}
