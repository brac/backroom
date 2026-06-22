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
import { BUYER_GEN, type Archetype } from '../data/buyers';
import { STARTING_COINS } from '../data/run';
import type { GridCell } from '../lib/iso';
import type { ProductId } from '../data/products';
import type { EquipmentId } from '../data/equipment';
import type { StashId } from '../data/stash';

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
  /**
   * Ids of everything stacked on this tile. Boosters are per-square and layer on top of
   * a plant station (BACKLOG / per-square model): a tile can hold one plant station plus
   * one of each booster type. At most one placement of a given kind/defId per tile.
   */
  placementIds: string[];
}

/** Something placed on the grid: a plant station, support equipment, a pack table, or a stash. */
export interface Placement {
  id: string;
  kind: 'plantStation' | 'equipment' | 'packStation' | 'stash';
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
 * The active packing session (slice 2.3): opened by clicking a pack table. The player
 * drags raw units into the box; each drop packs one (raw → packed). Transient so the view
 * stays a dumb projection. The day clock keeps running the whole time it is open — packing
 * a big harvest costs real day-time (PHASE_2_PLAN, the throughput pressure).
 */
export interface PackSession {
  stationId: string;
  /** True while a grabbed raw unit is mid-drag (set on grab, cleared on drop/release). */
  holding: boolean;
  /** Units packed since this session opened — drives the count-up feedback. */
  packedThisSession: number;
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
  /**
   * Packed yet? Harvest banks RAW (`false`); the pack station flips units to `true`
   * (slice 2.3). From slice 2.4 only packed stock is sellable — packing gates selling.
   */
  packed: boolean;
}

/**
 * Selling state (slice 1.7). Firms up the DATA_MODEL sketch for Phase 1: the buyer's
 * archetype is embedded in the text, and the text's `slotIndex` *is* the schedule (no
 * separate Buyer[]/ScheduledVisit[] yet). The selling cycle stays a lean interstitial.
 */
export interface BuyerText {
  id: string;
  archetype: Archetype;
  /** Rolled clarity of the archetype tell (0..1) shown on the phone. */
  tell: number;
  productId: ProductId;
  quantity: number;
  arrivedMinute: number;
  /**
   * Staged-but-not-yet-sent slot pick (-> data/buyers VISIT_SLOTS), or null. The player
   * taps a slot to stage it; tapping Send commits it to `slotIndex` (the lock-in).
   */
  draftSlotIndex: number | null;
  /** Committed visit-slot index (-> data/buyers VISIT_SLOTS), or null if unscheduled. */
  slotIndex: number | null;
  /** Sale closed or lost — done with this text. */
  resolved: boolean;
}

/** The live counter transaction for the buyer currently at the counter. */
export type CounterPhase = 'counter' | 'fetched' | 'noStock';

export interface ActiveBuyer {
  textId: string;
  phase: CounterPhase;
  /** Avg 0..1 quality of the pulled units (set at fetch). */
  fetchedQuality: number | null;
  /** Per-unit price at the fetched quality (set at fetch). */
  unitPrice: number | null;
}

export interface SellingState {
  texts: BuyerText[];
  activeBuyer: ActiveBuyer | null;
  /** In-world minute the next text may arrive. */
  nextTextMinute: number;
  /** Texts generated so far today (against the daily cap). */
  generatedToday: number;
}

/** The morning-after record of an overnight raid (slice H.1), shown until the next sleep. */
export interface RaidReport {
  /** In-world day the report belongs to (the morning the player wakes to). */
  day: number;
  /** Units the raid seized (0 if it fired but found nothing). */
  seizedUnits: number;
  /** Units sheltered by hidden stashes (slice H.2). */
  protectedUnits: number;
}

/** What the next grid click places: plant the armed product, set down equipment, or a pack table. */
export type BuildTool =
  | { kind: 'plant' }
  | { kind: 'equipment'; equipmentId: EquipmentId }
  | { kind: 'packStation' }
  | { kind: 'stash'; stashId: StashId };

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
  /** Last pointer position in logical space, or null — lets dumb views draw a dragged item. */
  pointer: { x: number; y: number } | null;
  /** Phone panel shown? Toggled by the [P] hotkey; the view reads this. */
  phoneOpen: boolean;
  /**
   * Debug grid overlay: per-tile (col,row) labels for confirming screenToGrid round-trips
   * (GATE 0). Toggled by [G]; the view reads this. No logic depends on it.
   */
  debugGrid: boolean;
  /**
   * AoE overlay: outline each booster's covered tiles (own tile + NSEW; nutrients self).
   * Toggled by [A] so the player can see coverage when placing. The view reads this.
   */
  debugAoe: boolean;
  /**
   * DEV ONLY: wall-time multiplier the app loop feeds the fixed-step sim (1 = normal).
   * More fixed steps per frame, same deterministic step — just fast-forward, not a
   * different sim rate. No shipping logic reads this.
   */
  devTimeScale: number;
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

  /** The active packing session, or null. Opened by clicking a pack table (slice 2.3). */
  packing: PackSession | null;

  /** Back-room storage: harvested product waiting to sell (slice 1.6). */
  storage: StorageStack[];

  coins: number;
  /** Soft cap on selling intensity; cools overnight and can trigger a raid (slice H.1). */
  heat: number;
  /** Last night's raid outcome, or null if no raid fired. Shown in the morning HUD. */
  lastRaid: RaidReport | null;
  selling: SellingState;

  interaction: Interaction;
}

function buildSlots(cols: number, rows: number): Slot[] {
  const slots: Slot[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      slots.push({ col, row, placementIds: [] });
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
    packing: null,
    storage: [],
    coins: STARTING_COINS,
    heat: 0,
    lastRaid: null,
    selling: {
      texts: [],
      activeBuyer: null,
      nextTextMinute: BUYER_GEN.firstTextMinute,
      generatedToday: 0,
    },
    interaction: {
      hoverTile: null,
      // Start with the center tile selected so the iso projection is visible at boot.
      selectedTile: { col: Math.floor(space.cols / 2), row: Math.floor(space.rows / 2) },
      pointer: null,
      phoneOpen: true,
      debugGrid: false,
      debugAoe: false,
      devTimeScale: 1,
    },
  };
}
