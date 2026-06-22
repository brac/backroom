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
import { TIME, MINUTES_PER_DAY, phaseForMinute } from '../data/time';
import { BUYER_GEN } from '../data/buyers';
import { HEAT } from '../data/heat';
import { growPlants } from './grow';
import { resolveRaid } from './heat';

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
 * Sleep: the player's one chosen time jump (PHASE_1_PLAN §2). Ends the current day and
 * resets the clock to next morning, clearing a collapse. Plants grow across the skipped
 * hours — "you wake to riper plants" — so the earlier you sleep, the longer the night
 * and the more overnight growth. Returns the skipped in-world minutes.
 */
export function sleep(state: GameState): number {
  const t = state.time;
  // Next morning on the continuous timeline = next day's morningStart.
  const skipped = Math.max(0, MINUTES_PER_DAY + TIME.morningStart - t.minuteOfDay);
  growPlants(state, skipped);

  t.day += 1;
  t.minuteOfDay = TIME.morningStart;
  t.phase = phaseForMinute(TIME.morningStart);
  t.collapsed = false;
  t.tickInMinute = 0;
  state.minigame = null; // an in-progress water is abandoned by sleeping

  // A fresh day of selling: clear texts/schedule (ghosted buyers just vanish in Phase 1).
  state.selling.texts = [];
  state.selling.activeBuyer = null;
  state.selling.nextTextMinute = BUYER_GEN.firstTextMinute;
  state.selling.generatedToday = 0;

  // Settle the night against the day's heat (a hot day risks a raid), THEN cool it.
  resolveRaid(state);
  state.heat = Math.max(0, state.heat - HEAT.coolOvernight);
  return skipped;
}
