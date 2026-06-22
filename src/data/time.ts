/**
 * Day-clock tunables (CLAUDE.md §5: tunables in data/, no magic numbers in logic).
 *
 * The clock is real-time and never pauses for an action (PHASE_1_PLAN §1–2). It runs
 * continuously from MORNING_START through the evening and late phases until it hits the
 * 3am COLLAPSE minute. **Day length is the single pressure dial** — to add or relieve
 * pressure you change these numbers, never add per-click time costs (PHASE_1_PLAN §2).
 *
 * Minutes are absolute minutes-since-midnight of the active day, so the past-midnight
 * collapse reads naturally (27:00 = 3am the next morning = 1620). Numbers here are
 * pre-tuning placeholders; the grow-rate-vs-day-length balance is a GATE 1 question.
 */

/** Minutes since midnight for a given hour (readability helper; not used in logic). */
const H = (hour: number): number => hour * 60;

/** A full calendar day. The overnight skip crosses into the next day's morning. */
export const MINUTES_PER_DAY = H(24);

export interface TimeDef {
  /**
   * Sim ticks per in-world minute. The loop runs at SIM_HZ (240) ticks/real-second, so
   * 120 ticks/min ⇒ 0.5 real-second per in-world minute ⇒ 1 real-second = 2 in-world min.
   * The full ~21h day below then takes ~10.5 real minutes — a playable prototype length.
   */
  ticksPerMinute: number;
  /** Clock start each morning (06:00). Sleeping returns here on the next day. */
  morningStart: number;
  /** day → evening boundary (18:00). */
  eveningStart: number;
  /** evening → late boundary (22:00). */
  lateStart: number;
  /** Hard stop: reaching 3am (27:00) collapses the day (forfeit unfinished work). */
  collapse: number;
}

export const TIME: TimeDef = {
  ticksPerMinute: 120,
  morningStart: H(6),
  eveningStart: H(18),
  lateStart: H(22),
  collapse: H(27),
};

export type DayPhase = 'day' | 'evening' | 'late';

/** The ONE place a minute-of-day maps to a phase (sim/time.ts is the only caller). */
export function phaseForMinute(minute: number, time: TimeDef = TIME): DayPhase {
  if (minute < time.eveningStart) return 'day';
  if (minute < time.lateStart) return 'evening';
  return 'late';
}
