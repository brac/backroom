/**
 * Build intent → state mutation (CLAUDE.md §5 layering: input turns intent into actions;
 * it owns no state and holds no game logic beyond resolving the action). Planting is a
 * deterministic, pixi-free mutation of GameState so it is unit-testable on its own
 * (the pointer wrapper is the only part that touches the viewport).
 */
import type { GameState, Placement, Plant, Slot } from '../state/gameState';
import { screenToGrid, applyOffset, type IsoLayout, type GridOffset } from '../lib/iso';
import { screenToLogical, type Viewport } from '../app/letterbox';
import { PLANT_STATION } from '../data/stations';
import { EQUIPMENT, type EquipmentId } from '../data/equipment';
import type { ProductId } from '../data/products';

/** Arm the plant tool with a product — the next grid click plants it. */
export function armProduct(state: GameState, productId: ProductId): void {
  state.build.selectedProductId = productId;
  state.build.tool = { kind: 'plant' };
}

/** Arm an equipment tool — the next grid click sets that piece down. */
export function armEquipment(state: GameState, equipmentId: EquipmentId): void {
  state.build.tool = { kind: 'equipment', equipmentId };
}

function slotAt(state: GameState, col: number, row: number): Slot | undefined {
  return state.space.slots.find((s) => s.col === col && s.row === row);
}

/** True iff every cell `footprint` would occupy (anchored at col,row) is on-grid and empty. */
function footprintFree(state: GameState, col: number, row: number, footprint: GridOffset[]): boolean {
  for (const off of footprint) {
    const cell = applyOffset({ col, row }, off);
    const slot = slotAt(state, cell.col, cell.row);
    if (!slot || slot.placementId !== null) return false;
  }
  return true;
}

/** True iff a plant station fits on an empty slot at (col,row) AND the coins are there. */
export function canPlant(state: GameState, col: number, row: number): boolean {
  return state.coins >= PLANT_STATION.cost && footprintFree(state, col, row, PLANT_STATION.footprint);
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
    needsWater: false,
  };

  state.placements.push(placement);
  state.plants.push(plant);
  state.coins -= PLANT_STATION.cost; // pay for the station (slice 1.8)
  return placement;
}

/** True iff the equipment fits at (col,row) AND the player can afford it. */
export function canPlaceEquipment(state: GameState, equipmentId: EquipmentId, col: number, row: number): boolean {
  const def = EQUIPMENT[equipmentId];
  return state.coins >= def.cost && footprintFree(state, col, row, def.footprint);
}

/**
 * Place a piece of equipment at (col,row): create the placement and mark its footprint
 * occupied. No plant is created. Returns the placement, or null if it doesn't fit. The AoE
 * shape/effect is read from data by defId, so nothing AoE-specific is stored here.
 */
export function placeEquipment(
  state: GameState,
  equipmentId: EquipmentId,
  col: number,
  row: number,
): Placement | null {
  if (!canPlaceEquipment(state, equipmentId, col, row)) return null;

  const def = EQUIPMENT[equipmentId];
  const n = state.nextEntityId++;
  const placement: Placement = {
    id: `place-${n}`,
    kind: 'equipment',
    defId: def.id,
    col,
    row,
    footprint: def.footprint.map((off) => applyOffset({ col, row }, off)),
  };
  for (const cell of placement.footprint) {
    slotAt(state, cell.col, cell.row)!.placementId = placement.id;
  }
  state.placements.push(placement);
  state.coins -= def.cost; // pay for the equipment (slice 1.8)
  return placement;
}

/** Apply the armed build tool at (col,row): plant the product or set down equipment. */
export function buildAt(state: GameState, col: number, row: number): Placement | null {
  const tool = state.build.tool;
  return tool.kind === 'plant'
    ? plantAt(state, col, row)
    : placeEquipment(state, tool.equipmentId, col, row);
}

/** Pointer → grid, then apply the armed tool. Returns the placement, or null if nothing fit. */
export function buildAtPointer(
  state: GameState,
  canvasX: number,
  canvasY: number,
  vp: Viewport,
  layout: IsoLayout,
): Placement | null {
  const logical = screenToLogical(canvasX, canvasY, vp);
  const cell = screenToGrid(logical.x, logical.y, layout);
  return buildAt(state, cell.col, cell.row);
}
