import { describe, it, expect } from 'vitest';
import { createGameState } from '../state/gameState';
import { plantAt } from '../input/build';
import { stepSim } from './step';
import { growPlants } from './grow';
import { sleep } from './time';
import { GREEN } from '../data/products';
import { GROW } from '../data/grow';
import { TIME, MINUTES_PER_DAY } from '../data/time';

/** Helper: a fresh state with one Green plant on the center tile. */
function withGreenPlant() {
  const s = createGameState(1);
  s.build.selectedProductId = 'green';
  plantAt(s, 2, 2);
  return s;
}

describe('sim/grow — growth over time (slice 1.3)', () => {
  it('advances maturity by baseGrowRate × minutes (neutral environment)', () => {
    const s = withGreenPlant();
    growPlants(s, 10);
    expect(s.plants[0].maturity).toBeCloseTo(GREEN.baseGrowRate * 10, 10);
  });

  it('accumulates stress by baseStress × minutes', () => {
    const s = withGreenPlant();
    growPlants(s, 10);
    expect(s.plants[0].stress).toBeCloseTo(GREEN.baseStress * 10, 10);
  });

  it('accrues quality, and stress suppresses the rate', () => {
    const calm = withGreenPlant();
    growPlants(calm, 5);
    const calmGain = calm.plants[0].quality;
    expect(calmGain).toBeGreaterThan(0);

    // A pre-stressed plant of the same product banks less quality over the same minutes.
    const stressed = withGreenPlant();
    stressed.plants[0].stress = 0.8;
    const before = stressed.plants[0].quality;
    growPlants(stressed, 5);
    expect(stressed.plants[0].quality - before).toBeLessThan(calmGain);
  });

  it('clamps maturity and stress to 1', () => {
    const s = withGreenPlant();
    growPlants(s, 100000);
    expect(s.plants[0].maturity).toBe(1);
    expect(s.plants[0].stress).toBe(1);
    expect(s.plants[0].quality).toBeLessThanOrEqual(1);
  });

  it('reaches harvest-ready over real time via fixed ticks', () => {
    const s = withGreenPlant();
    // Minutes to full maturity, plus a one-minute buffer so the clamp engages despite
    // floating-point accumulation across thousands of tiny per-tick steps.
    const minutes = GROW.harvestReady / GREEN.baseGrowRate + 1;
    const ticks = Math.ceil(minutes * TIME.ticksPerMinute);
    for (let i = 0; i < ticks; i++) stepSim(s);
    expect(s.plants[0].maturity).toBe(1);
    expect(s.plants[0].maturity).toBeGreaterThanOrEqual(GROW.harvestReady);
  });

  it('does not grow while the clock is collapsed', () => {
    const s = withGreenPlant();
    s.time.collapsed = true;
    const before = s.plants[0].maturity;
    for (let i = 0; i < 1000; i++) stepSim(s);
    expect(s.plants[0].maturity).toBe(before);
  });

  it('overnight sleep fast-forwards growth by the skipped minutes', () => {
    const s = withGreenPlant();
    s.time.minuteOfDay = TIME.eveningStart; // sleep in the evening
    const expectedSkip = MINUTES_PER_DAY + TIME.morningStart - TIME.eveningStart;

    // Control: the same plant grown by the same minutes directly (both clamp identically).
    const control = withGreenPlant();
    growPlants(control, expectedSkip);

    const skipped = sleep(s);
    expect(skipped).toBe(expectedSkip);
    expect(s.plants[0].maturity).toBe(control.plants[0].maturity);
    expect(s.plants[0].maturity).toBeGreaterThan(0);
    expect(s.time.day).toBe(2);
  });

  it('is deterministic and draws no randomness', () => {
    const a = withGreenPlant();
    const b = withGreenPlant();
    const rngBefore = a.rng.state;
    for (let i = 0; i < 3000; i++) {
      stepSim(a);
      stepSim(b);
    }
    expect(a.plants[0].maturity).toBe(b.plants[0].maturity);
    expect(a.plants[0].quality).toBe(b.plants[0].quality);
    expect(a.rng.state).toBe(rngBefore);
  });
});
