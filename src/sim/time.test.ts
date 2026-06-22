import { describe, it, expect } from 'vitest';
import { createGameState } from '../state/gameState';
import { stepSim } from './step';
import { advanceTime, sleep } from './time';
import { TIME, phaseForMinute } from '../data/time';

/** Drive the clock forward by N in-world minutes via whole sim ticks. */
function tickMinutes(state: ReturnType<typeof createGameState>, minutes: number): void {
  for (let i = 0; i < minutes * TIME.ticksPerMinute; i++) advanceTime(state);
}

describe('sim/time — the day clock (slice 1.2)', () => {
  it('starts at morning with the matching phase', () => {
    const s = createGameState(1);
    expect(s.time.day).toBe(1);
    expect(s.time.minuteOfDay).toBe(TIME.morningStart);
    expect(s.time.phase).toBe('day');
    expect(s.time.collapsed).toBe(false);
  });

  it('converts exactly ticksPerMinute ticks into one in-world minute', () => {
    const s = createGameState(1);
    for (let i = 0; i < TIME.ticksPerMinute - 1; i++) advanceTime(s);
    expect(s.time.minuteOfDay).toBe(TIME.morningStart); // not yet ticked over
    advanceTime(s);
    expect(s.time.minuteOfDay).toBe(TIME.morningStart + 1);
  });

  it('crosses day → evening → late phase boundaries', () => {
    const s = createGameState(1);
    tickMinutes(s, TIME.eveningStart - TIME.morningStart);
    expect(s.time.minuteOfDay).toBe(TIME.eveningStart);
    expect(s.time.phase).toBe('evening');

    tickMinutes(s, TIME.lateStart - TIME.eveningStart);
    expect(s.time.minuteOfDay).toBe(TIME.lateStart);
    expect(s.time.phase).toBe('late');
  });

  it('collapses at 3am: clamps the minute and freezes the clock', () => {
    const s = createGameState(1);
    tickMinutes(s, TIME.collapse - TIME.morningStart);
    expect(s.time.minuteOfDay).toBe(TIME.collapse);
    expect(s.time.collapsed).toBe(true);

    // Frozen: further ticks do not advance the minute.
    tickMinutes(s, 100);
    expect(s.time.minuteOfDay).toBe(TIME.collapse);
    expect(s.time.collapsed).toBe(true);
  });

  it('sleep advances the day and resets to morning, clearing a collapse', () => {
    const s = createGameState(1);
    tickMinutes(s, TIME.collapse - TIME.morningStart); // force a collapse
    expect(s.time.collapsed).toBe(true);

    sleep(s);
    expect(s.time.day).toBe(2);
    expect(s.time.minuteOfDay).toBe(TIME.morningStart);
    expect(s.time.phase).toBe('day');
    expect(s.time.collapsed).toBe(false);
    expect(s.time.tickInMinute).toBe(0);
  });

  it('is deterministic and draws no randomness (clock is pure)', () => {
    const a = createGameState(777);
    const b = createGameState(777);
    const rngBefore = a.rng.state;
    for (let i = 0; i < 5000; i++) {
      stepSim(a);
      stepSim(b);
    }
    expect(a.time.minuteOfDay).toBe(b.time.minuteOfDay);
    expect(a.time.tickInMinute).toBe(b.time.tickInMinute);
    expect(a.rng.state).toBe(rngBefore); // time system touches no rng
  });
});

describe('data/time — phaseForMinute boundaries', () => {
  it('maps minutes to phases at the boundaries', () => {
    expect(phaseForMinute(TIME.morningStart)).toBe('day');
    expect(phaseForMinute(TIME.eveningStart - 1)).toBe('day');
    expect(phaseForMinute(TIME.eveningStart)).toBe('evening');
    expect(phaseForMinute(TIME.lateStart - 1)).toBe('evening');
    expect(phaseForMinute(TIME.lateStart)).toBe('late');
    expect(phaseForMinute(TIME.collapse)).toBe('late');
  });
});
