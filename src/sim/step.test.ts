import { describe, it, expect } from 'vitest';
import { createGameState } from '../state/gameState';
import { stepSim } from './step';

describe('sim step (Phase 0 spine)', () => {
  it('advances the tick counter one per step', () => {
    const s = createGameState(123);
    for (let i = 0; i < 240; i++) stepSim(s);
    expect(s.tick).toBe(240);
  });

  it('draws no randomness in Phase 0 (rng state untouched)', () => {
    const s = createGameState(123);
    const before = s.rng.state;
    for (let i = 0; i < 1000; i++) stepSim(s);
    expect(s.rng.state).toBe(before);
  });

  it('two runs with the same seed reach identical state', () => {
    const a = createGameState(555);
    const b = createGameState(555);
    for (let i = 0; i < 1000; i++) {
      stepSim(a);
      stepSim(b);
    }
    expect(a.tick).toBe(b.tick);
    expect(a.rng.state).toBe(b.rng.state);
  });
});
