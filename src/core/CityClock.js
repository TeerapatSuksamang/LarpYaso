import { DAY_HOURS, DAY_PHASES, TICK_MS } from '../config/constants.js';

// The one city clock. It has no timer of its own: time is derived from completed economy ticks
// (one city hour each) plus the scaled milliseconds accumulated inside the current tick.
//   state.tick            completed ticks (also used by the economy)
//   state.tickMs          progress inside the current tick, in 1x milliseconds [0, TICK_MS)
//   state.clockOriginTick tick at which Day 1 00:00 began (older saves restart the clock here)

// Advance the accumulator by real elapsed time. Each tick boundary runs onTick in order.
export function advanceClock(state, dtMs, onTick) {
  if (!(state.speed > 0) || !(dtMs > 0)) return 0;
  state.tickMs += dtMs * state.speed;
  let ticks = 0;
  while (state.tickMs >= TICK_MS) {
    state.tickMs -= TICK_MS;
    onTick();
    ticks++;
  }
  return ticks;
}

// Fractional city hours since Day 1 00:00.
export function cityHours(state) {
  return Math.max(0, state.tick - (state.clockOriginTick ?? 0)) + (state.tickMs ?? 0) / TICK_MS;
}

export function phaseAt(hourOfDay) {
  const h = hourOfDay;
  if (h >= DAY_PHASES.sunrise && h < DAY_PHASES.day) return 'sunrise';
  if (h >= DAY_PHASES.day && h < DAY_PHASES.sunset) return 'day';
  if (h >= DAY_PHASES.sunset && h < DAY_PHASES.night) return 'sunset';
  return 'night';
}

export function cityTime(state) {
  const hours = cityHours(state);
  const dayIndex = Math.floor(hours / DAY_HOURS);
  const hourOfDay = hours - dayIndex * DAY_HOURS;
  const minutes = Math.floor(hourOfDay * 60 + 1e-9);
  return {
    day: dayIndex + 1,
    hourOfDay,
    hour: Math.floor(minutes / 60),
    minute: minutes % 60,
    phase: phaseAt(hourOfDay),
  };
}

export const PHASE_TH = { sunrise: 'รุ่งเช้า', day: 'กลางวัน', sunset: 'พลบค่ำ', night: 'กลางคืน' };
