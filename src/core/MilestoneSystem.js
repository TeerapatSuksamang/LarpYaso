import {
  MILESTONES, MILESTONE_SCORE, MILESTONE_SUSTAINABLE_POLLUTION, MILESTONE_SUSTAINABLE_POP,
} from '../config/constants.js';

// Pure sandbox milestones (GDD p.03). No Three.js, DOM or bus: callers pass metrics and state.
const MILESTONE_IDS = new Set(MILESTONES.map((m) => m.id));
export const isMilestoneId = (id) => MILESTONE_IDS.has(id);

// One progress row per requirement. Scores are rounded before thresholds, as elsewhere in the GDD.
export function milestoneChecks(id, m) {
  const pop = m.population;
  const health = Math.round(m.health);
  const happy = Math.round(m.happiness);
  const pollution = Math.round(m.pollution);
  const enoughPower = m.supply >= m.demand;
  const people = { th: 'ประชากร', text: `${pop}`, ok: pop > 0 };
  const scores = [
    { th: 'สุขภาพ', text: `${health}/${MILESTONE_SCORE}%`, ok: health >= MILESTONE_SCORE },
    { th: 'ความสุข', text: `${happy}/${MILESTONE_SCORE}%`, ok: happy >= MILESTONE_SCORE },
  ];
  const power = { th: 'ไฟฟ้า ใช้/ผลิต', text: `${Math.round(m.demand)}/${Math.round(m.supply)}` };
  switch (id) {
    case 'firstHome':
      return [people];
    case 'powered':
      return [{ ...power, ok: m.demand > 0 && enoughPower }];
    case 'healthy':
      return [people, ...scores];
    case 'sustainable':
      return [
        { th: 'ประชากร', text: `${pop}/${MILESTONE_SUSTAINABLE_POP}`, ok: pop >= MILESTONE_SUSTAINABLE_POP },
        { ...power, ok: enoughPower },
        ...scores,
        { th: 'มลพิษ', text: `${pollution}/${MILESTONE_SUSTAINABLE_POLLUTION}%`, ok: pollution <= MILESTONE_SUSTAINABLE_POLLUTION },
      ];
    default:
      return [];
  }
}

export const milestoneMet = (id, metrics) => {
  const checks = milestoneChecks(id, metrics);
  return checks.length > 0 && checks.every((c) => c.ok);
};

// Records newly met milestones in state.milestones ({ id: tick }) and returns their ids.
// Reached milestones are never revoked when conditions later drop.
export function evaluateMilestones(state, metrics = state.metrics) {
  const reached = [];
  for (const { id } of MILESTONES) {
    if (state.milestones[id] !== undefined || !milestoneMet(id, metrics)) continue;
    state.milestones[id] = state.tick;
    reached.push(id);
  }
  return reached;
}
