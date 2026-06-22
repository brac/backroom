/**
 * The day-clock system: the ONE place sim ticks convert to in-world time
 * (CLAUDE.md §5, PHASE_1_PLAN §1.2). Called once per fixed step. It reads no
 * wall-clock and draws no randomness, so the clock is deterministic given the
 * step count.
 *
 * Real-time invariant (PHASE_1_PLAN §1): the clock advances every step and never
 * pauses for an action or minigame. The only halts are (a) tab-out / pause menu,
 * which simply stops the loop calling us, and (b) the 3am collapse, which latches
 * `collapsed` and freezes the minute until the player sleeps.
 */
import type { GameState } from '../state/gameState';
import { TIME, phaseForMinute } from '../data/time';

/** Advance the clock by one fixed tick. */
export function advanceTime(state: GameState): void {
  const t = state.time;
  if (t.collapsed) return; // frozen at 3am until sleep clears it

  t.tickInMinute += 1;
  while (t.tickInMinute >= TIME.ticksPerMinute) {
    t.tickInMinute -= TIME.ticksPerMinute;
    t.minuteOfDay += 1;

    if (t.minuteOfDay >= TIME.collapse) {
      // Hit 3am: clamp, latch collapse, and stop accumulating. Late phase holds.
      t.minuteOfDay = TIME.collapse;
      t.collapsed = true;
      t.phase = phaseForMinute(t.minuteOfDay);
      t.tickInMinute = 0;
      return;
    }
  }

  t.phase = phaseForMinute(t.minuteOfDay);
}

/**
 * Sleep: the player's one chosen time jump (PHASE_1_PLAN §2). Ends the current day
 * and resets the clock to next morning, clearing a collapse. Growth across the
 * skipped hours is the grow system's job (slice 1.3), not the clock's.
 */
export function sleep(state: GameState): void {
  const t = state.time;
  t.day += 1;
  t.minuteOfDay = TIME.morningStart;
  t.phase = phaseForMinute(TIME.morningStart);
  t.collapsed = false;
  t.tickInMinute = 0;
}
