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

export interface Slot {
  col: number;
  row: number;
  placementId: string | null;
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

  // --- Seams for later phases, intentionally empty in Phase 0 ---
  placements: never[]; // -> Placement[] in Phase 1
  plants: never[]; // -> Plant[] in Phase 1
  storage: never[]; // -> StorageStack[] in Phase 1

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
    placements: [],
    plants: [],
    storage: [],
    interaction: {
      hoverTile: null,
      // Start with the center tile selected so the iso projection is visible at boot.
      selectedTile: { col: Math.floor(space.cols / 2), row: Math.floor(space.rows / 2) },
    },
  };
}
