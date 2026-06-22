import { describe, it, expect } from 'vitest';
import { createGameState } from '../state/gameState';
import { plantAt, placeEquipment } from '../input/build';
import { canHarvest, harvestPlant } from './harvest';
import { NUTRIENTS } from '../data/equipment';
import {
  harvestFloor,
  harvestCeiling,
  yieldForResult,
  tierForResult,
  HARVEST_TIERS,
} from '../data/harvest';
import { GROW } from '../data/grow';

/** A fresh state with one ripe Green plant (given quality/streak) at the center. */
function withRipePlant(quality = 0.5, tendingStreak = 0) {
  const s = createGameState(42);
  plantAt(s, 2, 2);
  const plant = s.plants[0];
  plant.maturity = GROW.harvestReady;
  plant.quality = quality;
  plant.tendingStreak = tendingStreak;
  return s;
}

describe('data/harvest — curves', () => {
  it('floor scales with quality; ceiling widens with tending streak', () => {
    expect(harvestFloor(0)).toBe(0);
    expect(harvestFloor(1)).toBeGreaterThan(harvestFloor(0.5));

    const floor = harvestFloor(0.5);
    expect(harvestCeiling(floor, 3)).toBeGreaterThan(harvestCeiling(floor, 0));
    expect(harvestCeiling(floor, 0)).toBeGreaterThanOrEqual(floor); // ceiling never below floor
  });

  it('tierForResult climbs the rarity ladder', () => {
    expect(tierForResult(0).id).toBe('common');
    expect(tierForResult(1).id).toBe(HARVEST_TIERS[HARVEST_TIERS.length - 1].id); // exotic
    expect(tierForResult(0.5).id).toBe('fine');
  });

  it('yieldForResult is monotonic in the result', () => {
    expect(yieldForResult(1)).toBeGreaterThan(yieldForResult(0));
  });
});

describe('sim/harvest — the payoff roll (slice 1.6)', () => {
  it('only harvests a ready plant', () => {
    const s = createGameState(1);
    plantAt(s, 2, 2); // maturity 0
    expect(canHarvest(s.plants[0])).toBe(false);
    expect(harvestPlant(s, s.plants[0].id)).toBeNull();
    expect(s.storage).toHaveLength(0);
  });

  it('rolls within [floor, ceiling] and banks a storage stack', () => {
    const s = withRipePlant(0.5, 2);
    const floor = harvestFloor(0.5);
    const ceiling = harvestCeiling(floor, 2);

    const out = harvestPlant(s, s.plants[0].id)!;
    expect(out).not.toBeNull();
    expect(out.result).toBeGreaterThanOrEqual(floor);
    expect(out.result).toBeLessThanOrEqual(ceiling);
    expect(out.quantity).toBeGreaterThan(0);

    expect(s.storage).toHaveLength(1);
    expect(s.storage[0].productId).toBe('green');
    expect(s.storage[0].quantity).toBe(out.quantity);
    expect(s.storage[0].tier).toBe(out.tier.id);
    expect(s.storage[0].packed).toBe(false); // harvest banks RAW (slice 2.2)
  });

  it('clears the plant and frees the slot to replant (the reinvest loop)', () => {
    const s = withRipePlant();
    harvestPlant(s, s.plants[0].id);

    expect(s.plants).toHaveLength(0);
    expect(s.placements).toHaveLength(0); // station removed
    const slot = s.space.slots.find((sl) => sl.col === 2 && sl.row === 2)!;
    expect(slot.placementIds).toHaveLength(0); // free again
  });

  it('same seed → same roll (deterministic); the draw advances rng', () => {
    const a = withRipePlant(0.6, 1);
    const b = withRipePlant(0.6, 1);
    const rngBefore = a.rng.state;

    const ra = harvestPlant(a, a.plants[0].id)!;
    const rb = harvestPlant(b, b.plants[0].id)!;
    expect(ra.result).toBe(rb.result);
    expect(ra.quantity).toBe(rb.quantity);
    expect(a.rng.state).not.toBe(rngBefore); // harvest is the Phase-1 rng draw
  });

  it('nutrients stacked on the tile multiply the harvested yield', () => {
    // Same seed → same roll; nutrients should scale the banked quantity by yieldMult.
    const plain = withRipePlant(0.5, 1);
    const plainOut = harvestPlant(plain, plain.plants[0].id)!;

    const fed = withRipePlant(0.5, 1);
    placeEquipment(fed, 'nutrients', 2, 2); // stacked on the ripe plant's tile
    const fedOut = harvestPlant(fed, fed.plants[0].id)!;

    expect(fedOut.result).toBe(plainOut.result); // same roll (deterministic)
    expect(fedOut.quantity).toBe(Math.round(plainOut.quantity * (NUTRIENTS.effect.yieldMult ?? 1)));
    expect(fedOut.quantity).toBeGreaterThan(plainOut.quantity);
  });

  it('a higher tending streak widens the ceiling and stays within it', () => {
    const floor = harvestFloor(0.3);
    expect(harvestCeiling(floor, 4)).toBeGreaterThan(harvestCeiling(floor, 0));

    const tended = withRipePlant(0.3, 4);
    const out = harvestPlant(tended, tended.plants[0].id)!;
    expect(out.result).toBeLessThanOrEqual(harvestCeiling(floor, 4));
    expect(out.result).toBeGreaterThanOrEqual(floor);
  });
});
