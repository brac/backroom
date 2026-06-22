/**
 * Packing input: pointer → tile → open the pack session. Like the rest of input/, it owns
 * no state and holds no logic beyond the iso round-trip; the session rules live in
 * sim/packing.ts. (The in-session drag/drop is routed by the app loop against ui/packing.ts.)
 */
import type { GameState } from '../state/gameState';
import { screenToGrid, type IsoLayout } from '../lib/iso';
import { screenToLogical, type Viewport } from '../app/letterbox';
import { openPacking } from '../sim/packing';

/**
 * If the pointer is over a pack table, open a packing session on it and return true (so the
 * caller can skip build/select). Returns false otherwise.
 */
export function openPackingAtPointer(
  state: GameState,
  canvasX: number,
  canvasY: number,
  vp: Viewport,
  layout: IsoLayout,
): boolean {
  const logical = screenToLogical(canvasX, canvasY, vp);
  const cell = screenToGrid(logical.x, logical.y, layout);
  const table = state.placements.find(
    (p) =>
      p.kind === 'packStation' &&
      p.footprint.some((c) => c.col === cell.col && c.row === cell.row),
  );
  if (!table) return false;
  openPacking(state, table.id);
  return true;
}
