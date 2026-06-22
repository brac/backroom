/**
 * Grow-system tunables (CLAUDE.md §5: tunables in data/, no magic numbers in logic).
 *
 * Per-product speed/burden live in data/products.ts (`baseGrowRate`, `baseStress`).
 * This module holds the cross-product grow curves: how the quality meter accrues and
 * what counts as harvest-ready. The quality meter sets the harvest FLOOR (slice 1.6).
 *
 * Pre-tuning placeholders — the grow-rate-vs-day-length balance is a GATE 1 question
 * (PHASE_1_PLAN §8).
 */

export interface GrowDef {
  /** Quality gained per sim-minute for a healthy, unstressed plant. */
  qualityGainPerMinute: number;
  /**
   * How strongly stress suppresses quality gain: at full stress, this fraction of the
   * gain is removed (1 ⇒ a maxed-stress plant accrues no quality). The skip-by-building
   * lever — a calm, well-placed slot banks quality; a stressed one stalls.
   */
  stressQualityPenalty: number;
  /** Maturity (0..1) at/above which a plant is harvest-ready. */
  harvestReady: number;
}

export const GROW: GrowDef = {
  qualityGainPerMinute: 0.008,
  stressQualityPenalty: 0.9,
  harvestReady: 1.0,
};
