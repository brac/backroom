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
 * Placement is fused in here (slice 1.4): the AoE of every light/fan covering a plant's
 * slot multiplies its grow-rate and reduces its stress accrual. A well-placed corner
 * grows itself; a bad slot stays slow and stressed — the whole trick (DATA_MODEL).
 */
import type { GameState } from '../state/gameState';
import { PRODUCTS } from '../data/products';
import { GROW } from '../data/grow';
import { TIME } from '../data/time';
import { WATERING } from '../data/minigames';
import { EQUIPMENT } from '../data/equipment';
import { aoeCovers, type AoeShape } from '../lib/aoe';
import type { GridCell } from '../lib/iso';

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** The aggregated environment a slot sits in, from all equipment AoE covering it. */
interface SlotEnv {
  /** Product of every covering light's maturityMult (1 = no light). */
  maturityMult: number;
  /** Combined stress reduction in [0,1) — fans stack multiplicatively on remaining stress. */
  stressReduction: number;
  /** Covered by a water source → no dryness stress, never pings for watering. */
  autoWater: boolean;
}

/** Aggregate equipment AoE over `cell` (PHASE_1_PLAN §1.4, DATA_MODEL "Effective grow-rate"). */
export function envForSlot(state: GameState, cell: GridCell): SlotEnv {
  let maturityMult = 1;
  let stressKept = 1; // fraction of stress accrual that survives the fans
  let autoWater = false;
  for (const p of state.placements) {
    if (p.kind !== 'equipment') continue;
    const def = EQUIPMENT[p.defId as keyof typeof EQUIPMENT];
    const shape: AoeShape = def.aoe;
    if (!aoeCovers({ col: p.col, row: p.row }, shape, cell)) continue;
    if (def.effect.maturityMult) maturityMult *= def.effect.maturityMult;
    if (def.effect.stressReduction) stressKept *= 1 - def.effect.stressReduction;
    if (def.effect.autoWater) autoWater = true;
  }
  return { maturityMult, stressReduction: 1 - stressKept, autoWater };
}

/** Quality accrued per sim-minute (the DATA_MODEL qualityCurve): suppressed by stress. */
function qualityGainPerMinute(health: number, stress: number): number {
  return GROW.qualityGainPerMinute * health * (1 - GROW.stressQualityPenalty * stress);
}

/** Advance every plant by `minutes` in-world minutes, fused with its slot's AoE env. */
export function growPlants(state: GameState, minutes: number): void {
  if (minutes <= 0) return;
  for (const plant of state.plants) {
    const product = PRODUCTS[plant.productId];
    const env = envForSlot(state, plant.slot);
    const growRate = product.baseGrowRate * env.maturityMult;
    // Auto-watered plants accrue no dryness stress (the only stress source in Phase 1).
    const stressGain = env.autoWater ? 0 : product.baseStress * (1 - env.stressReduction);

    plant.maturity = clamp01(plant.maturity + growRate * minutes);
    plant.stress = clamp01(plant.stress + stressGain * minutes);
    plant.quality = clamp01(
      plant.quality + qualityGainPerMinute(plant.health, plant.stress) * minutes,
    );
    // Ping for watering once stress crosses the trigger — unless built out by a water source.
    plant.needsWater = !env.autoWater && plant.stress >= WATERING.stressTrigger;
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
