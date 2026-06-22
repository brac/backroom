/**
 * Equipment defs (CLAUDE.md §5: tunables in data/, no magic numbers in logic). Equipment
 * is the support gear whose **area-of-effect** drives plant outcomes — the heart of the
 * space-building toy (CLAUDE.md §4). Each piece has a footprint (floor-space cost) and an
 * AoE shape + effect that the grow system aggregates over each plant's slot (slice 1.4).
 *
 * Phase 1 ships exactly two, on the locked axis (PHASE_1_PLAN §1.4):
 *   Light — a cone that MULTIPLIES grow-rate (faster maturity) for tiles in the beam.
 *   Fan   — a radius that REDUCES stress accrual for tiles in range.
 *
 * Pre-tuning placeholders; the floor-space-vs-buff trade is a GATE 1 question.
 */
import type { GridOffset } from '../lib/iso';
import type { AoeShape } from '../lib/aoe';

export type EquipmentId = 'light' | 'fan' | 'water';

export interface EquipmentEffect {
  /** Light: multiply the plant's grow-rate while covered (>1 = faster). */
  maturityMult?: number;
  /** Fan: fraction of stress accrual removed while covered (0..1). */
  stressReduction?: number;
  /**
   * Water source: covered plants never accrue dryness stress and never ping for the
   * watering minigame (DATA_MODEL: "if env.autoWater, stress doesn't accumulate"). This
   * is the skip-by-building proof — build the water in and the minigame disappears.
   */
  autoWater?: boolean;
}

export interface EquipmentDef {
  id: EquipmentId;
  name: string;
  /** Tiles occupied, anchor-relative (the floor-space cost). */
  footprint: GridOffset[];
  /** Coverage shape projected from the anchor. */
  aoe: AoeShape;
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
  // A 2-deep beam facing +row; place it so the cone falls across your plants.
  aoe: { kind: 'cone', facing: { dcol: 0, drow: 1 }, length: 2 },
  effect: { maturityMult: 1.8 },
  cost: 40,
  color: 0xffe08a,
};

export const FAN: EquipmentDef = {
  id: 'fan',
  name: 'Fan',
  footprint: SINGLE_TILE,
  aoe: { kind: 'radius', radius: 1 },
  effect: { stressReduction: 0.7 },
  cost: 30,
  color: 0x8fd3ff,
};

export const WATER: EquipmentDef = {
  id: 'water',
  name: 'Water',
  footprint: SINGLE_TILE,
  aoe: { kind: 'radius', radius: 1 },
  effect: { autoWater: true },
  cost: 50,
  color: 0x4aa3ff,
};

export const EQUIPMENT: Record<EquipmentId, EquipmentDef> = {
  light: LIGHT,
  fan: FAN,
  water: WATER,
};
