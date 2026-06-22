/**
 * The sim spine: one fixed step mutates GameState. Deterministic given seed + input
 * (CLAUDE.md §5): it reads no wall-clock and, in Phase 0, draws no randomness.
 *
 * Phase 1 grows this into the real systems (time → grow → heat → buyers → harvest),
 * each a function that advances state by one fixed dt.
 */
import type { GameState } from '../state/gameState';
import { advanceTime } from './time';
import { stepGrow } from './grow';
import { stepWatering } from './watering';
import { stepBuyers } from './buyers';

export function stepSim(state: GameState): void {
  state.tick += 1;
  advanceTime(state);
  stepGrow(state);
  stepWatering(state);
  stepBuyers(state);
}
