/**
 * Pointer → grid intent. Input writes interaction onto GameState; it owns no state of
 * its own and contains no game logic. The screen→logical→grid pipeline proves the iso
 * round-trip (the Phase 0 gate).
 */
import type { GameState } from '../state/gameState';
import { screenToGrid, type IsoLayout, type GridCell } from '../lib/iso';
import { screenToLogical, type Viewport } from '../app/letterbox';

function inBounds(state: GameState, cell: GridCell): boolean {
  return cell.col >= 0 && cell.col < state.space.cols && cell.row >= 0 && cell.row < state.space.rows;
}

function pointerToCell(
  canvasX: number,
  canvasY: number,
  vp: Viewport,
  layout: IsoLayout,
): GridCell {
  const logical = screenToLogical(canvasX, canvasY, vp);
  return screenToGrid(logical.x, logical.y, layout);
}

/** Hover follows the pointer; cleared when off the grid. */
export function updateHover(
  state: GameState,
  canvasX: number,
  canvasY: number,
  vp: Viewport,
  layout: IsoLayout,
): void {
  const cell = pointerToCell(canvasX, canvasY, vp, layout);
  state.interaction.hoverTile = inBounds(state, cell) ? cell : null;
}

/** Click selects (and persists) a tile. Logs the round-trip result for the gate check. */
export function selectAtPointer(
  state: GameState,
  canvasX: number,
  canvasY: number,
  vp: Viewport,
  layout: IsoLayout,
): void {
  const cell = pointerToCell(canvasX, canvasY, vp, layout);
  if (!inBounds(state, cell)) return;
  state.interaction.selectedTile = cell;
  console.info(`[backroom] selected tile col=${cell.col} row=${cell.row}`);
}
