/**
 * Tending input: pointer → tile → tending action. Like the rest of input/, this owns no
 * state and holds no game logic — it resolves the pointer through the iso round-trip and
 * defers to the sim system. The watering result/timing lives entirely in sim/watering.ts.
 */
import type { GameState } from '../state/gameState';
import { screenToGrid, type IsoLayout } from '../lib/iso';
import { screenToLogical, type Viewport } from '../app/letterbox';
import { startWatering } from '../sim/watering';
import { harvestPlant, type HarvestOutcome } from '../sim/harvest';

/** Resolve a canvas point to the plant on that tile, if any. */
function plantAtPointer(
  state: GameState,
  canvasX: number,
  canvasY: number,
  vp: Viewport,
  layout: IsoLayout,
) {
  const logical = screenToLogical(canvasX, canvasY, vp);
  const cell = screenToGrid(logical.x, logical.y, layout);
  return state.plants.find((p) => p.slot.col === cell.col && p.slot.row === cell.row) ?? null;
}

/**
 * If the pointer is over a harvest-ready plant, harvest it and return the outcome (so the
 * caller can fire the reveal). Returns null otherwise.
 */
export function harvestAtPointer(
  state: GameState,
  canvasX: number,
  canvasY: number,
  vp: Viewport,
  layout: IsoLayout,
): HarvestOutcome | null {
  const plant = plantAtPointer(state, canvasX, canvasY, vp, layout);
  if (!plant) return null;
  return harvestPlant(state, plant.id);
}

/**
 * If the pointer is over a plant that's pinging for water, open the watering gauge on it.
 * Returns true iff a minigame was started (so the caller can skip build/select).
 */
export function startWateringAtPointer(
  state: GameState,
  canvasX: number,
  canvasY: number,
  vp: Viewport,
  layout: IsoLayout,
): boolean {
  const plant = plantAtPointer(state, canvasX, canvasY, vp, layout);
  if (!plant) return false;
  return startWatering(state, plant.id);
}
