import { describe, it, expect } from 'vitest';
import { createGameState } from '../state/gameState';
import { plantAt, placeEquipment } from '../input/build';
import { stepSim } from './step';
import { growPlants, envForSlot } from './grow';
import { sleep } from './time';
import { GREEN } from '../data/products';
import { GROW } from '../data/grow';
import { LIGHT, FAN, NUTRIENTS, AOE_FALLOFF } from '../data/equipment';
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

  it('is deterministic and draws no randomness (with boosters in play)', () => {
    const a = withGreenPlant();
    const b = withGreenPlant();
    const rngBefore = a.rng.state;
    for (let i = 0; i < 3000; i++) {
      stepSim(a);
      stepSim(b);
    }
    placeEquipment(a, 'light', 2, 2);
    placeEquipment(b, 'light', 2, 2);
    expect(a.plants[0].maturity).toBe(b.plants[0].maturity);
    expect(a.plants[0].quality).toBe(b.plants[0].quality);
    expect(a.rng.state).toBe(rngBefore);
  });
});

describe('sim/grow — placement matters (hybrid AoE)', () => {
  it('envForSlot is neutral with no boosters', () => {
    const s = createGameState(1);
    expect(envForSlot(s, { col: 2, row: 2 })).toEqual({
      maturityMult: 1,
      stressReduction: 0,
      autoWater: false,
      yieldMult: 1,
    });
  });

  it('a light gives full benefit directly under and 40% on the NSEW tiles, none on diagonals', () => {
    const s = createGameState(1);
    placeEquipment(s, 'light', 2, 2);
    const full = LIGHT.effect.maturityMult!; // 1.8 directly under
    const aoe = 1 + (full - 1) * AOE_FALLOFF; // 40% of the bonus on AoE tiles
    // self = full
    expect(envForSlot(s, { col: 2, row: 2 }).maturityMult).toBeCloseTo(full, 10);
    // NSEW = 40%
    expect(envForSlot(s, { col: 2, row: 1 }).maturityMult).toBeCloseTo(aoe, 10); // N
    expect(envForSlot(s, { col: 2, row: 3 }).maturityMult).toBeCloseTo(aoe, 10); // S
    expect(envForSlot(s, { col: 3, row: 2 }).maturityMult).toBeCloseTo(aoe, 10); // E
    expect(envForSlot(s, { col: 1, row: 2 }).maturityMult).toBeCloseTo(aoe, 10); // W
    // diagonal + far tiles are NOT covered
    expect(envForSlot(s, { col: 3, row: 3 }).maturityMult).toBe(1); // diagonal
    expect(envForSlot(s, { col: 2, row: 4 }).maturityMult).toBe(1); // two away
  });

  it('a plant under a light beats one adjacent to it, which beats a diagonal one', () => {
    const under = createGameState(1);
    placeEquipment(under, 'light', 2, 2);
    plantAt(under, 2, 2); // directly under — full benefit

    const adj = createGameState(1);
    placeEquipment(adj, 'light', 2, 2);
    plantAt(adj, 2, 3); // orthogonal neighbor — 40%

    const diag = createGameState(1);
    placeEquipment(diag, 'light', 2, 2);
    plantAt(diag, 3, 3); // diagonal — none

    growPlants(under, 20);
    growPlants(adj, 20);
    growPlants(diag, 20);

    const full = LIGHT.effect.maturityMult!;
    expect(under.plants[0].maturity).toBeCloseTo(GREEN.baseGrowRate * full * 20, 10);
    expect(adj.plants[0].maturity).toBeCloseTo(
      GREEN.baseGrowRate * (1 + (full - 1) * AOE_FALLOFF) * 20,
      10,
    );
    expect(diag.plants[0].maturity).toBeCloseTo(GREEN.baseGrowRate * 20, 10); // unboosted
    expect(under.plants[0].maturity).toBeGreaterThan(adj.plants[0].maturity);
    expect(adj.plants[0].maturity).toBeGreaterThan(diag.plants[0].maturity);
  });

  it('a fan covering the plant tile reduces its stress accrual', () => {
    const calm = createGameState(1);
    plantAt(calm, 2, 3);
    placeEquipment(calm, 'fan', 2, 3); // stacked on the plant (also covers neighbors)

    const exposed = createGameState(1);
    plantAt(exposed, 2, 3);

    growPlants(calm, 20);
    growPlants(exposed, 20);
    expect(calm.plants[0].stress).toBeLessThan(exposed.plants[0].stress);
    expect(calm.plants[0].stress).toBeCloseTo(
      GREEN.baseStress * (1 - (FAN.effect.stressReduction ?? 0)) * 20,
      10,
    );
  });

  it('a fan reduces stress fully under it and 40% on its AoE tiles', () => {
    const s = createGameState(1);
    placeEquipment(s, 'fan', 2, 2);
    const r = FAN.effect.stressReduction!;
    expect(envForSlot(s, { col: 2, row: 2 }).stressReduction).toBeCloseTo(r, 10); // full
    expect(envForSlot(s, { col: 2, row: 3 }).stressReduction).toBeCloseTo(r * AOE_FALLOFF, 10); // 40%
  });

  it('nutrients are self-only (no AoE) and multiply the slot yieldMult', () => {
    const s = createGameState(1);
    placeEquipment(s, 'nutrients', 2, 2);
    expect(envForSlot(s, { col: 2, row: 2 }).yieldMult).toBe(NUTRIENTS.effect.yieldMult);
    // A neighbor gets no yield boost — nutrients do not project.
    expect(envForSlot(s, { col: 2, row: 3 }).yieldMult).toBe(1);
  });
});
