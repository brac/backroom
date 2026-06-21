/**
 * Fixed-timestep sim loop (CLAUDE.md §5): a 240Hz accumulator decoupled from render.
 * Wall-time deltas feed `advance`; whole sim steps are drained from the accumulator.
 * The fractional remainder carries to the next frame, so the sim rate is independent
 * of frame rate. Pause = simply stop calling `advance`.
 */
import type { GameState } from '../state/gameState';
import { stepSim } from '../sim/step';

export const SIM_HZ = 240;
export const SIM_STEP_MS = 1000 / SIM_HZ;

/** Clamp a single frame's elapsed time to avoid a spiral of death after a tab stall. */
const MAX_FRAME_MS = 250;

export interface SimLoop {
  /** Feed elapsed wall-time (ms); runs as many fixed steps as fit. Returns step count. */
  advance(deltaMs: number): number;
}

export function createSimLoop(state: GameState): SimLoop {
  let accumulator = 0;
  return {
    advance(deltaMs: number): number {
      accumulator += Math.min(deltaMs, MAX_FRAME_MS);
      let steps = 0;
      while (accumulator >= SIM_STEP_MS) {
        stepSim(state);
        accumulator -= SIM_STEP_MS;
        steps += 1;
      }
      return steps;
    },
  };
}
