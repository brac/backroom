/**
 * Build intent → state mutation (CLAUDE.md §5 layering: input turns intent into actions;
 * it owns no state and holds no game logic beyond resolving the action). Planting is a
 * deterministic, pixi-free mutation of GameState so it is unit-testable on its own
 * (the pointer wrapper is the only part that touches the viewport).
 */
import type { GameState, Placement, Plant, Slot } from '../state/gameState';
import { screenToGrid, applyOffset, type IsoLayout } from '../lib/iso';
import { screenToLogical, type Viewport } from '../app/letterbox';
import { PLANT_STATION } from '../data/stations';
import type { ProductId } from '../data/products';

/** Arm the product the next plant click will use. */
export function armProduct(state: GameState, productId: ProductId): void {
  state.build.selectedProductId = productId;
}

function slotAt(state: GameState, col: number, row: number): Slot | undefined {
  return state.space.slots.find((s) => s.col === col && s.row === row);
}

/** True iff every cell the station's footprint would occupy is on-grid and empty. */
export function canPlant(state: GameState, col: number, row: number): boolean {
  for (const off of PLANT_STATION.footprint) {
    const cell = applyOffset({ col, row }, off);
    const slot = slotAt(state, cell.col, cell.row);
    if (!slot || slot.placementId !== null) return false;
  }
  return true;
}

/**
 * Plant the armed product on the slot at (col,row). Creates the placement, marks its
 * footprint occupied, and seeds a fresh plant. Returns the placement, or null if the
 * slot is off-grid or taken. No randomness — ids come from the monotonic counter.
 */
export function plantAt(state: GameState, col: number, row: number): Placement | null {
  if (!canPlant(state, col, row)) return null;

  const n = state.nextEntityId++;
  const placement: Placement = {
    id: `place-${n}`,
    kind: 'plantStation',
    defId: PLANT_STATION.id,
    col,
    row,
    footprint: PLANT_STATION.footprint.map((off) => applyOffset({ col, row }, off)),
  };
  for (const cell of placement.footprint) {
    slotAt(state, cell.col, cell.row)!.placementId = placement.id;
  }

  const plant: Plant = {
    id: `plant-${n}`,
    productId: state.build.selectedProductId,
    slot: { col, row },
    maturity: 0,
    health: 1,
    stress: 0,
    quality: 0,
    tendingStreak: 0,
  };

  state.placements.push(placement);
  state.plants.push(plant);
  return placement;
}

/** Pointer → grid, then plant. Returns the placement, or null if nothing was planted. */
export function plantAtPointer(
  state: GameState,
  canvasX: number,
  canvasY: number,
  vp: Viewport,
  layout: IsoLayout,
): Placement | null {
  const logical = screenToLogical(canvasX, canvasY, vp);
  const cell = screenToGrid(logical.x, logical.y, layout);
  return plantAt(state, cell.col, cell.row);
}
