/**
 * Harvest tunables — the dopamine roll (CLAUDE.md §4 "PAYOFF ROLL", DATA_MODEL). On
 * harvest, a seeded roll lands between a FLOOR and a CEILING:
 *   floor   = f(quality)        — the quality meter sets the guaranteed minimum.
 *   ceiling = g(tendingStreak)  — good tending widens the upside (raises the max).
 *   result  = lerp(floor, ceiling, rng())  — drawn once from state.rng (sim/harvest.ts).
 * The result maps to a yield quantity and a rarity tier whose color drives the loud
 * reveal flash. All constants live here (no magic numbers in logic). Pre-tuning
 * placeholders — "how loud must the reveal be to trigger plant-again" is a GATE 1 question.
 */

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export interface HarvestDef {
  /** floor = quality × floorScale (a high-quality plant guarantees more). */
  floorScale: number;
  /** Base headroom above the floor before any tending streak. */
  headroomBase: number;
  /** Extra headroom per point of tending streak (the ceiling lever). */
  headroomPerStreak: number;
  /** Yield (units) at result 0 and result 1; the roll lerps between them. */
  minYield: number;
  maxYield: number;
}

export const HARVEST: HarvestDef = {
  floorScale: 0.6,
  headroomBase: 0.25,
  headroomPerStreak: 0.12,
  minYield: 1,
  maxYield: 12,
};

/** Rarity tiers, ascending. A result picks the highest tier whose threshold it clears. */
export interface HarvestTier {
  id: string;
  name: string;
  /** result ≥ threshold qualifies for this tier. */
  threshold: number;
  /** Reveal flash color for this rarity. */
  color: number;
}

export const HARVEST_TIERS: HarvestTier[] = [
  { id: 'common', name: 'Common', threshold: 0.0, color: 0x9aa0a6 },
  { id: 'fine', name: 'Fine', threshold: 0.35, color: 0x4b7bec },
  { id: 'rare', name: 'Rare', threshold: 0.65, color: 0xb15cff },
  { id: 'exotic', name: 'Exotic', threshold: 0.88, color: 0xffd166 },
];

/** The guaranteed floor of the roll, from the plant's accumulated quality. */
export function harvestFloor(quality: number): number {
  return clamp01(quality * HARVEST.floorScale);
}

/** The ceiling of the roll: floor + headroom that widens with the tending streak. */
export function harvestCeiling(floor: number, tendingStreak: number): number {
  return Math.min(1, floor + HARVEST.headroomBase + tendingStreak * HARVEST.headroomPerStreak);
}

/** Map a 0..1 roll result to a yield quantity (whole units). */
export function yieldForResult(result: number): number {
  return Math.round(HARVEST.minYield + (HARVEST.maxYield - HARVEST.minYield) * clamp01(result));
}

/** The rarity tier for a 0..1 roll result. */
export function tierForResult(result: number): HarvestTier {
  let tier = HARVEST_TIERS[0];
  for (const t of HARVEST_TIERS) {
    if (result >= t.threshold) tier = t;
  }
  return tier;
}
