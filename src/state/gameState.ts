/**
 * The single authoritative GameState (CLAUDE.md §5). Systems in sim/ read and mutate
 * THIS object on the fixed tick; views are dumb projections of it and never own state.
 *
 * Phase 0 fills only the spine: seed/rng/tick, the motel grid, and transient
 * interaction. placements/plants/storage/etc. are seams kept empty until Phase 1
 * (see docs/DATA_MODEL.md for the full target shape).
 */
import { Mulberry32 } from '../lib/mulberry32';
import { MOTEL, type SpaceId } from '../data/space';
import type { GridCell } from '../lib/iso';
import type { ProductId } from '../data/products';

export interface Slot {
  col: number;
  row: number;
  placementId: string | null;
}

/** Something placed on the grid. Phase 1 only places plant stations (kind grows later). */
export interface Placement {
  id: string;
  kind: 'plantStation';
  /** Def key into data/stations.ts (later: data/equipment.ts for kind 'equipment'). */
  defId: string;
  /** Anchor cell. */
  col: number;
  row: number;
  /** Absolute cells occupied — the station footprint resolved against the anchor. */
  footprint: GridCell[];
}

/** An active grow tied to a plant-station slot. Maturity/stress/quality advance in sim/. */
export interface Plant {
  id: string;
  productId: ProductId;
  slot: GridCell;
  maturity: number; // 0..1, advances per tick * effective grow-rate (slice 1.3)
  health: number; // 0..1
  stress: number; // 0..1
  quality: number; // 0..1 accumulating meter -> harvest FLOOR (slice 1.6)
  tendingStreak: number; // -> harvest CEILING (slice 1.6)
}

/** The armed build choice — which product the next click plants. */
export interface BuildState {
  selectedProductId: ProductId;
}

export interface SpaceState {
  id: SpaceId;
  cols: number;
  rows: number;
  slots: Slot[];
}

/** Transient pointer-driven interaction. Part of state so views stay pure projections. */
export interface Interaction {
  hoverTile: GridCell | null;
  selectedTile: GridCell | null;
}

export interface GameState {
  seed: number;
  rng: Mulberry32;
  /** Fixed-step counter; the single source of truth for time (CLAUDE.md §5). */
  tick: number;

  space: SpaceState;

  /** Monotonic id source for placements/plants. Counter, not RNG — identity, not chance. */
  nextEntityId: number;
  placements: Placement[];
  plants: Plant[];

  build: BuildState;

  // --- Seams for later phases, intentionally empty ---
  storage: never[]; // -> StorageStack[] in slice 1.6

  interaction: Interaction;
}

function buildSlots(cols: number, rows: number): Slot[] {
  const slots: Slot[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      slots.push({ col, row, placementId: null });
    }
  }
  return slots;
}

export function createGameState(seed: number): GameState {
  const space: SpaceState = {
    id: MOTEL.id,
    cols: MOTEL.cols,
    rows: MOTEL.rows,
    slots: buildSlots(MOTEL.cols, MOTEL.rows),
  };

  return {
    seed,
    rng: new Mulberry32(seed),
    tick: 0,
    space,
    nextEntityId: 1,
    placements: [],
    plants: [],
    build: { selectedProductId: 'green' },
    storage: [],
    interaction: {
      hoverTile: null,
      // Start with the center tile selected so the iso projection is visible at boot.
      selectedTile: { col: Math.floor(space.cols / 2), row: Math.floor(space.rows / 2) },
    },
  };
}
