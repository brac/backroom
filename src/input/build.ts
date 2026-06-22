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
import { PACK_STATION } from '../data/packing';
import { STASHES, type StashId } from '../data/stash';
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

/** Arm the pack-table tool — the next grid click sets the 2-tile table down. */
export function armPackStation(state: GameState): void {
  state.build.tool = { kind: 'packStation' };
}

/** Arm a stash tool — the next grid click sets that stash down. */
export function armStash(state: GameState, stashId: StashId): void {
  state.build.tool = { kind: 'stash', stashId };
}

function slotAt(state: GameState, col: number, row: number): Slot | undefined {
  return state.space.slots.find((s) => s.col === col && s.row === row);
}

/** The placements currently stacked on a tile (resolved from the slot's id list). */
function placementsOnCell(state: GameState, col: number, row: number) {
  const slot = slotAt(state, col, row);
  if (!slot) return [];
  return slot.placementIds
    .map((id) => state.placements.find((p) => p.id === id))
    .filter((p): p is Placement => p !== undefined);
}

/** True iff every footprint cell (anchored at col,row) is on-grid. */
function footprintOnGrid(state: GameState, col: number, row: number, footprint: GridOffset[]): boolean {
  return footprint.every((off) => {
    const cell = applyOffset({ col, row }, off);
    return slotAt(state, cell.col, cell.row) !== undefined;
  });
}

/**
 * True iff the footprint is on-grid and `conflict` is false on every covered cell. Boosters
 * stack per-square (BACKLOG), so occupancy is per kind, not "tile is taken": a plant blocks
 * only another plant on its tile; a booster blocks only the same booster on its tile.
 */
function footprintFitsFor(
  state: GameState,
  col: number,
  row: number,
  footprint: GridOffset[],
  conflict: (cellPlacements: Placement[]) => boolean,
): boolean {
  if (!footprintOnGrid(state, col, row, footprint)) return false;
  return footprint.every((off) => {
    const cell = applyOffset({ col, row }, off);
    return !conflict(placementsOnCell(state, cell.col, cell.row));
  });
}

/** A solid object (pack table or stash) on a cell blocks everything else — plants and boosters alike. */
function hasSolid(cellPlacements: Placement[]): boolean {
  return cellPlacements.some((p) => p.kind === 'packStation' || p.kind === 'stash');
}

/** True iff a plant station fits on (col,row) — no other plant station or table there — AND coins suffice. */
export function canPlant(state: GameState, col: number, row: number): boolean {
  return (
    state.coins >= PLANT_STATION.cost &&
    footprintFitsFor(state, col, row, PLANT_STATION.footprint, (ps) =>
      ps.some((p) => p.kind === 'plantStation') || hasSolid(ps),
    )
  );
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
    slotAt(state, cell.col, cell.row)!.placementIds.push(placement.id);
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

/**
 * True iff this equipment fits at (col,row) AND the player can afford it. Boosters stack
 * on plants and other boosters; the only conflict is the SAME booster already on the tile.
 */
export function canPlaceEquipment(state: GameState, equipmentId: EquipmentId, col: number, row: number): boolean {
  const def = EQUIPMENT[equipmentId];
  return (
    state.coins >= def.cost &&
    footprintFitsFor(state, col, row, def.footprint, (ps) =>
      ps.some((p) => p.kind === 'equipment' && p.defId === def.id) || hasSolid(ps),
    )
  );
}

/**
 * Place a piece of equipment at (col,row): create the placement and stack it on its
 * footprint cells. No plant is created. Returns the placement, or null if it doesn't fit
 * (off-grid, broke, or that booster is already on the tile). Per-square model — the effect
 * is read from data by defId at grow/harvest time, so nothing effect-specific is stored here.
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
    slotAt(state, cell.col, cell.row)!.placementIds.push(placement.id);
  }
  state.placements.push(placement);
  state.coins -= def.cost; // pay for the equipment (slice 1.8)
  return placement;
}

/**
 * True iff the pack table fits at (col,row) AND coins suffice. The table is SOLID: both of
 * its tiles must be completely empty (no plant, booster, or other table) — it carries floor cost.
 */
export function canPlacePackStation(state: GameState, col: number, row: number): boolean {
  return (
    state.coins >= PACK_STATION.cost &&
    footprintFitsFor(state, col, row, PACK_STATION.footprint, (ps) => ps.length > 0)
  );
}

/**
 * Place the pack table at (col,row): create the placement and occupy both footprint tiles.
 * Returns the placement, or null if it doesn't fit (off-grid, broke, or any cell occupied).
 */
export function placePackStation(state: GameState, col: number, row: number): Placement | null {
  if (!canPlacePackStation(state, col, row)) return null;

  const n = state.nextEntityId++;
  const placement: Placement = {
    id: `place-${n}`,
    kind: 'packStation',
    defId: PACK_STATION.id,
    col,
    row,
    footprint: PACK_STATION.footprint.map((off) => applyOffset({ col, row }, off)),
  };
  for (const cell of placement.footprint) {
    slotAt(state, cell.col, cell.row)!.placementIds.push(placement.id);
  }
  state.placements.push(placement);
  state.coins -= PACK_STATION.cost; // pay for the table (reinvest economy)
  return placement;
}

/**
 * True iff this stash fits at (col,row) AND coins suffice. Like the table, a stash is SOLID:
 * its tile must be empty, and it blocks anything else there — the floor-space cost (BL-02).
 */
export function canPlaceStash(state: GameState, stashId: StashId, col: number, row: number): boolean {
  const def = STASHES[stashId];
  return (
    state.coins >= def.cost &&
    footprintFitsFor(state, col, row, def.footprint, (ps) => ps.length > 0)
  );
}

/** Place a stash at (col,row): create the placement and occupy its tile. Null if it doesn't fit. */
export function placeStash(state: GameState, stashId: StashId, col: number, row: number): Placement | null {
  if (!canPlaceStash(state, stashId, col, row)) return null;

  const def = STASHES[stashId];
  const n = state.nextEntityId++;
  const placement: Placement = {
    id: `place-${n}`,
    kind: 'stash',
    defId: def.id,
    col,
    row,
    footprint: def.footprint.map((off) => applyOffset({ col, row }, off)),
  };
  for (const cell of placement.footprint) {
    slotAt(state, cell.col, cell.row)!.placementIds.push(placement.id);
  }
  state.placements.push(placement);
  state.coins -= def.cost; // pay for the stash (reinvest economy)
  return placement;
}

/** Apply the armed build tool at (col,row): plant, equipment, pack table, or stash. */
export function buildAt(state: GameState, col: number, row: number): Placement | null {
  const tool = state.build.tool;
  switch (tool.kind) {
    case 'plant':
      return plantAt(state, col, row);
    case 'equipment':
      return placeEquipment(state, tool.equipmentId, col, row);
    case 'packStation':
      return placePackStation(state, col, row);
    case 'stash':
      return placeStash(state, tool.stashId, col, row);
  }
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
