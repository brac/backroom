/**
 * The harvest system — the payoff roll (CLAUDE.md §4, PHASE_1_PLAN §1.6). This is the
 * ONE place the sim draws randomness in Phase 1, and it draws from state.rng so a run is
 * reproducible from its seed (CLAUDE.md §5). Harvesting a mature plant rolls a variable
 * yield between a quality floor and a tending-streak ceiling, banks a StorageStack in the
 * back room, and clears the plant + its station (freeing the slot to replant — the
 * reinvest loop). Returns the outcome so the UI can fire the loud reveal.
 */
import type { GameState, Plant, StorageStack } from '../state/gameState';
import type { ProductId } from '../data/products';
import { GROW } from '../data/grow';
import {
  harvestFloor,
  harvestCeiling,
  yieldForResult,
  tierForResult,
  type HarvestTier,
} from '../data/harvest';

export interface HarvestOutcome {
  productId: ProductId;
  quantity: number;
  tier: HarvestTier;
  /** The normalized 0..1 roll result. */
  result: number;
}

/** A plant is harvestable once it reaches harvest-ready maturity. */
export function canHarvest(plant: Plant): boolean {
  return plant.maturity >= GROW.harvestReady;
}

/** Remove the plant-station placement anchored at (col,row) and free its slots. */
function clearStationAt(state: GameState, col: number, row: number): void {
  const idx = state.placements.findIndex(
    (p) => p.kind === 'plantStation' && p.col === col && p.row === row,
  );
  if (idx < 0) return;
  for (const cell of state.placements[idx].footprint) {
    const slot = state.space.slots.find((s) => s.col === cell.col && s.row === cell.row);
    if (slot) slot.placementId = null;
  }
  state.placements.splice(idx, 1);
}

/**
 * Harvest the plant: roll floor→ceiling once from state.rng, bank the yield, and clear
 * the plant + station. Returns the outcome, or null if the plant is missing or unripe.
 */
export function harvestPlant(state: GameState, plantId: string): HarvestOutcome | null {
  const idx = state.plants.findIndex((p) => p.id === plantId);
  if (idx < 0) return null;
  const plant = state.plants[idx];
  if (!canHarvest(plant)) return null;

  const floor = harvestFloor(plant.quality);
  const ceiling = harvestCeiling(floor, plant.tendingStreak);
  const result = floor + (ceiling - floor) * state.rng.next(); // the single roll
  const tier = tierForResult(result);
  const quantity = yieldForResult(result);

  const stack: StorageStack = {
    id: `stack-${state.nextEntityId++}`,
    productId: plant.productId,
    quantity,
    tier: tier.id,
    quality: result,
  };
  state.storage.push(stack);

  // Clear the plant and its station; cancel any minigame that was on it.
  state.plants.splice(idx, 1);
  clearStationAt(state, plant.slot.col, plant.slot.row);
  if (state.minigame?.plantId === plantId) state.minigame = null;

  return { productId: plant.productId, quantity, tier, result };
}
