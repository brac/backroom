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
import { TIME, phaseForMinute, type DayPhase } from '../data/time';
import type { GridCell } from '../lib/iso';
import type { ProductId } from '../data/products';
import type { EquipmentId } from '../data/equipment';

/**
 * The real-time day clock (PHASE_1_PLAN §2). Derived from sim ticks in exactly one
 * place (sim/time.ts) — views/ui only read it. The clock never pauses for an action;
 * `collapsed` latches at 3am and only `sleep` clears it onto the next morning.
 */
export interface TimeState {
  day: number; // 1-based day counter
  minuteOfDay: number; // absolute minutes-since-midnight (past midnight → > 1440)
  phase: DayPhase;
  collapsed: boolean; // hit the 3am collapse; clock frozen until sleep
  /** Sub-minute tick accumulator (0..ticksPerMinute). The tick→minute bridge. */
  tickInMinute: number;
}

export interface Slot {
  col: number;
  row: number;
  placementId: string | null;
}

/** Something placed on the grid: a plant station or support equipment (cosmetics later). */
export interface Placement {
  id: string;
  kind: 'plantStation' | 'equipment';
  /** Def key into data/stations.ts ('plantStation') or data/equipment.ts ('equipment'). */
  defId: string;
  /** Anchor cell. */
  col: number;
  row: number;
  /** Absolute cells occupied — the def footprint resolved against the anchor. */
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
  /** Pings for the watering minigame: stress past threshold and not auto-watered (1.5). */
  needsWater: boolean;
}

/**
 * The active tending minigame (slice 1.5). Transient state so the view stays a dumb
 * projection. Watering: the gauge rises while the player holds; releasing commits it.
 * The clock keeps running the whole time it is open (PHASE_1_PLAN §1.5).
 */
export interface WateringGame {
  kind: 'watering';
  plantId: string;
  gauge: number; // 0..1, rises while held
}

/**
 * Harvested product sitting in back-room storage, waiting to sell (slice 1.6 fills this;
 * slice 1.7 draws from it). One stack per harvest: a quantity at a rolled quality tier.
 */
export interface StorageStack {
  id: string;
  productId: ProductId;
  quantity: number;
  /** Harvest rarity tier id (-> data/harvest.ts HARVEST_TIERS). */
  tier: string;
  /** The normalized 0..1 roll result behind the tier (kept for later pricing). */
  quality: number;
}

/** What the next grid click places: plant the armed product, or set down equipment. */
export type BuildTool = { kind: 'plant' } | { kind: 'equipment'; equipmentId: EquipmentId };

/** The armed build choice — the active tool plus the product a plant tool would use. */
export interface BuildState {
  selectedProductId: ProductId;
  tool: BuildTool;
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
  /** Debug AoE overlay toggle — the view reads this; no logic depends on it. */
  debugAoe: boolean;
}

export interface GameState {
  seed: number;
  rng: Mulberry32;
  /** Fixed-step counter; the single source of truth for time (CLAUDE.md §5). */
  tick: number;

  time: TimeState;

  space: SpaceState;

  /** Monotonic id source for placements/plants. Counter, not RNG — identity, not chance. */
  nextEntityId: number;
  placements: Placement[];
  plants: Plant[];

  build: BuildState;

  /** The active tending minigame, or null. One at a time (slice 1.5). */
  minigame: WateringGame | null;

  /** Back-room storage: harvested product waiting to sell (slice 1.6). */
  storage: StorageStack[];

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
    time: {
      day: 1,
      minuteOfDay: TIME.morningStart,
      phase: phaseForMinute(TIME.morningStart),
      collapsed: false,
      tickInMinute: 0,
    },
    space,
    nextEntityId: 1,
    placements: [],
    plants: [],
    build: { selectedProductId: 'green', tool: { kind: 'plant' } },
    minigame: null,
    storage: [],
    interaction: {
      hoverTile: null,
      // Start with the center tile selected so the iso projection is visible at boot.
      selectedTile: { col: Math.floor(space.cols / 2), row: Math.floor(space.rows / 2) },
      debugAoe: false,
    },
  };
}
