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
 * Placement is fused in here (HYBRID model): a booster's AoE reaches its own tile plus
 * the 4 orthogonal neighbors (nutrients are self-only), so every booster whose AoE covers
 * a plant's tile drives its grow-rate, stress, watering, and yield. A well-covered tile
 * grows itself; an uncovered one stays slow and stressed — the whole trick (DATA_MODEL).
 */
import type { GameState, Placement } from '../state/gameState';
import { PRODUCTS } from '../data/products';
import { GROW } from '../data/grow';
import { TIME } from '../data/time';
import { WATERING } from '../data/minigames';
import { EQUIPMENT, AOE_FALLOFF } from '../data/equipment';
import type { GridCell } from '../lib/iso';

/**
 * How strongly an equipment placement affects `cell`: 1 directly under the booster (the
 * anchor tile), AOE_FALLOFF on an orthogonal AoE tile, 0 if uncovered. The falloff is the
 * "directly under = full, AoE = 40%" rule.
 */
function aoeStrength(p: Placement, cell: GridCell): number {
  const def = EQUIPMENT[p.defId as keyof typeof EQUIPMENT];
  for (const off of def.aoe) {
    if (p.col + off.dcol === cell.col && p.row + off.drow === cell.row) {
      return off.dcol === 0 && off.drow === 0 ? 1 : AOE_FALLOFF;
    }
  }
  return 0;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** The aggregated environment a tile provides, from every booster stacked on that tile. */
export interface SlotEnv {
  /** Product of every stacked light's maturityMult (1 = no light). */
  maturityMult: number;
  /** Combined stress reduction in [0,1) — fans stack multiplicatively on remaining stress. */
  stressReduction: number;
  /** A water source on the tile → no dryness stress, never pings for watering. */
  autoWater: boolean;
  /** Product of every stacked nutrients' yieldMult (1 = none); applied at harvest. */
  yieldMult: number;
}

/**
 * Aggregate every booster whose AoE covers `cell`, each scaled by its position strength
 * (HYBRID model: full directly under, AOE_FALLOFF on AoE tiles). Numeric effects lerp
 * toward neutral by strength; autoWater is binary, so it only fully waters directly under
 * the source — an AoE tile instead gets a partial (strength-scaled) dryness reduction.
 */
export function envForSlot(state: GameState, cell: GridCell): SlotEnv {
  let maturityMult = 1;
  let stressKept = 1; // fraction of stress accrual that survives the fans/water
  let autoWater = false;
  let yieldMult = 1;
  for (const p of state.placements) {
    if (p.kind !== 'equipment') continue;
    const strength = aoeStrength(p, cell);
    if (strength === 0) continue; // own tile + NSEW (nutrients: own tile only)
    const def = EQUIPMENT[p.defId as keyof typeof EQUIPMENT];
    if (def.effect.maturityMult) maturityMult *= 1 + (def.effect.maturityMult - 1) * strength;
    if (def.effect.stressReduction) stressKept *= 1 - def.effect.stressReduction * strength;
    if (def.effect.autoWater) {
      if (strength >= 1) autoWater = true; // full water only directly under the source
      else stressKept *= 1 - strength; // AoE tile: partial dryness relief, can still ping
    }
    if (def.effect.yieldMult) yieldMult *= 1 + (def.effect.yieldMult - 1) * strength;
  }
  return { maturityMult, stressReduction: 1 - stressKept, autoWater, yieldMult };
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

/**
 * DEV ONLY (not a player verb): ripen every plant to harvest-ready instantly so the
 * harvest → sell → reinvest spiral can be exercised without waiting out the clock.
 * Touches only maturity (and clears the watering ping) — quality stays the earned
 * floor, so a fast-forwarded plant still rewards good placement/tending.
 */
export function completeAllGrowth(state: GameState): void {
  for (const plant of state.plants) {
    plant.maturity = GROW.harvestReady;
    plant.needsWater = false;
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
