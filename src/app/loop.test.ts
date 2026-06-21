import { describe, it, expect } from 'vitest';
import { createGameState } from '../state/gameState';
import { createSimLoop, SIM_STEP_MS } from './loop';

describe('fixed-timestep loop', () => {
  it('runs the right number of whole steps for elapsed time', () => {
    const state = createGameState(1);
    const loop = createSimLoop(state);
    const steps = loop.advance(SIM_STEP_MS * 4 + 1);
    expect(steps).toBe(4);
    expect(state.tick).toBe(4);
  });

  it('carries the fractional remainder across frames', () => {
    const state = createGameState(1);
    const loop = createSimLoop(state);
    loop.advance(SIM_STEP_MS * 0.6);
    expect(state.tick).toBe(0);
    loop.advance(SIM_STEP_MS * 0.6); // 1.2 steps accumulated -> one fires
    expect(state.tick).toBe(1);
  });

  it('clamps a huge frame gap to avoid a spiral of death', () => {
    const state = createGameState(1);
    const loop = createSimLoop(state);
    const steps = loop.advance(10_000); // 10s stall
    expect(steps).toBeLessThanOrEqual(Math.ceil(250 / SIM_STEP_MS));
  });
});
