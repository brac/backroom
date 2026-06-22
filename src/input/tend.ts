/**
 * Tending input: pointer → tile → tending action. Like the rest of input/, this owns no
 * state and holds no game logic — it resolves the pointer through the iso round-trip and
 * defers to the sim system. The watering result/timing lives entirely in sim/watering.ts.
 */
import type { GameState } from '../state/gameState';
import { screenToGrid, type IsoLayout } from '../lib/iso';
import { screenToLogical, type Viewport } from '../app/letterbox';
import { startWatering } from '../sim/watering';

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
  const logical = screenToLogical(canvasX, canvasY, vp);
  const cell = screenToGrid(logical.x, logical.y, layout);
  const plant = state.plants.find((p) => p.slot.col === cell.col && p.slot.row === cell.row);
  if (!plant) return false;
  return startWatering(state, plant.id);
}
