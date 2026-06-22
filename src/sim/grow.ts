/**
 * The grow system (PHASE_1_PLAN §1.3, DATA_MODEL "Effective grow-rate"). Advances every
 * plant's maturity, stress, and quality meter as in-world time passes. Pure and rng-free,
 * so a grow is fully determined by elapsed minutes + the plant's state.
 *
 * Driven two ways by the same core (`growPlants`):
 *   - per fixed tick during the active day (`stepGrow`), and
 *   - in one big jump across the overnight sleep skip (sim/time.ts `sleep`),
 * so "you wake to riper plants" is the same math as real-time growth.
 *
 * Phase 1.3 uses a NEUTRAL environment (no equipment yet). Slice 1.4 multiplies the
 * grow-rate / divides the stress by the AoE of lights and fans covering each slot.
 */
import type { GameState } from '../state/gameState';
import { PRODUCTS } from '../data/products';
import { GROW } from '../data/grow';
import { TIME } from '../data/time';

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Quality accrued per sim-minute (the DATA_MODEL qualityCurve): suppressed by stress. */
function qualityGainPerMinute(health: number, stress: number): number {
  return GROW.qualityGainPerMinute * health * (1 - GROW.stressQualityPenalty * stress);
}

/** Advance every plant by `minutes` in-world minutes. The single grow core. */
export function growPlants(state: GameState, minutes: number): void {
  if (minutes <= 0) return;
  for (const plant of state.plants) {
    const product = PRODUCTS[plant.productId];
    plant.maturity = clamp01(plant.maturity + product.baseGrowRate * minutes);
    plant.stress = clamp01(plant.stress + product.baseStress * minutes);
    plant.quality = clamp01(
      plant.quality + qualityGainPerMinute(plant.health, plant.stress) * minutes,
    );
  }
}

/** In-world minutes elapsed per fixed sim tick (the tick→grow bridge). */
export const MINUTES_PER_TICK = 1 / TIME.ticksPerMinute;

/**
 * One fixed tick of growth. Frozen while the clock is collapsed — no in-world time
 * passes at 3am until the player sleeps (the overnight jump then resumes growth).
 */
export function stepGrow(state: GameState): void {
  if (state.time.collapsed) return;
  growPlants(state, MINUTES_PER_TICK);
}
