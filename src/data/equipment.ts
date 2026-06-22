/**
 * Equipment defs (CLAUDE.md §5: tunables in data/, no magic numbers in logic). Equipment
 * is the support gear that drives plant outcomes — the heart of the space-building toy.
 *
 * HYBRID model (2026-06-22): boosters stack on a plant station — one tile can hold a
 * plant + light + fan + water + nutrients together — AND a booster's effect reaches its
 * own tile plus the 4 ORTHOGONAL neighbors (N/S/E/W, no diagonals). The exception is
 * Nutrients, which is self-only (no AoE). The grow system aggregates every booster whose
 * AoE covers a plant's tile (sim/grow.ts envForSlot). Scarcity is coin cost + the spatial
 * choice of where a shared light/fan/water lands.
 *
 * Phase 1 ships four boosters:
 *   Light     — MULTIPLIES grow-rate (faster maturity). AoE: self + NSEW.
 *   Fan       — REDUCES stress accrual. AoE: self + NSEW.
 *   Water     — auto-waters (no dryness stress, never pings the minigame). AoE: self + NSEW.
 *   Nutrients — MULTIPLIES harvest yield (more units). Self-only (no AoE).
 *
 * Pre-tuning placeholders; the cost-vs-buff balance is a GATE 1 question.
 */
import type { GridOffset } from '../lib/iso';

export type EquipmentId = 'light' | 'fan' | 'water' | 'nutrients';

/** Effect coverage, anchor-relative. SELF = own tile only; PLUS = own tile + NSEW. */
export const AOE_SELF: GridOffset[] = [{ dcol: 0, drow: 0 }];
export const AOE_PLUS: GridOffset[] = [
  { dcol: 0, drow: 0 },
  { dcol: 1, drow: 0 },
  { dcol: -1, drow: 0 },
  { dcol: 0, drow: 1 },
  { dcol: 0, drow: -1 },
];

/**
 * Effect falloff by position: the tile directly under a booster gets FULL benefit; the
 * orthogonal AoE tiles get this fraction of it. (Self-only boosters never see falloff.)
 */
export const AOE_FALLOFF = 0.4;

export interface EquipmentEffect {
  /** Light: multiply the plant's grow-rate on this tile (>1 = faster). */
  maturityMult?: number;
  /** Fan: fraction of stress accrual removed on this tile (0..1). */
  stressReduction?: number;
  /**
   * Water source: a plant on this tile never accrues dryness stress and never pings for
   * the watering minigame. The skip-by-building proof — build the water in and the
   * minigame disappears.
   */
  autoWater?: boolean;
  /** Nutrients: multiply the harvest yield (units) of a plant on this tile (>1 = more). */
  yieldMult?: number;
}

export interface EquipmentDef {
  id: EquipmentId;
  name: string;
  /** Tiles occupied, anchor-relative. Boosters stack with plants, so this is not floor cost. */
  footprint: GridOffset[];
  /** Effect coverage, anchor-relative (AOE_SELF or AOE_PLUS). The grow system reads this. */
  aoe: GridOffset[];
  effect: EquipmentEffect;
  /** Coin cost to place (slice 1.8 reinvest). */
  cost: number;
  /** View tint so equipment reads distinctly on the grid (the dumb view reads this). */
  color: number;
}

const SINGLE_TILE: GridOffset[] = [{ dcol: 0, drow: 0 }];

export const LIGHT: EquipmentDef = {
  id: 'light',
  name: 'Light',
  footprint: SINGLE_TILE,
  aoe: AOE_PLUS,
  effect: { maturityMult: 1.8 },
  cost: 40,
  color: 0xffe08a,
};

export const FAN: EquipmentDef = {
  id: 'fan',
  name: 'Fan',
  footprint: SINGLE_TILE,
  aoe: AOE_PLUS,
  effect: { stressReduction: 0.7 },
  cost: 30,
  color: 0x8fd3ff,
};

export const WATER: EquipmentDef = {
  id: 'water',
  name: 'Water',
  footprint: SINGLE_TILE,
  aoe: AOE_PLUS,
  effect: { autoWater: true },
  cost: 50,
  color: 0x4aa3ff,
};

export const NUTRIENTS: EquipmentDef = {
  id: 'nutrients',
  name: 'Nutrients',
  footprint: SINGLE_TILE,
  aoe: AOE_SELF, // self-only — no AoE
  effect: { yieldMult: 1.5 },
  cost: 45,
  color: 0xa3e635,
};

export const EQUIPMENT: Record<EquipmentId, EquipmentDef> = {
  light: LIGHT,
  fan: FAN,
  water: WATER,
  nutrients: NUTRIENTS,
};
