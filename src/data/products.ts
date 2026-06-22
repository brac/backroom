/**
 * Product tunables (CLAUDE.md §5: all tunables in data/, no magic numbers in logic).
 *
 * Phase 1 ships exactly two products on the locked axis (PHASE_1_PLAN §1):
 *   Green — fast / cheap / low-burden / low-heat — the tutorial crop.
 *   Blue  — slower / premium / higher-burden.
 *
 * Numbers here are pre-tuning placeholders: the grow-rate vs. day-length balance is a
 * GATE 1 playtest question (PHASE_1_PLAN §8), not something to nail down now. Slices
 * 1.3+ are the first to actually read baseGrowRate / baseStress.
 */
import type { GridOffset } from '../lib/iso';

export type ProductId = 'green' | 'blue';

export interface ProductDef {
  id: ProductId;
  name: string;
  /** Maturity gained per sim-minute under neutral conditions (0..1 scale). Green is faster. */
  baseGrowRate: number;
  /** Stress accrued per sim-minute under neutral conditions. Blue is needier. */
  baseStress: number;
  /** Tiles the plant occupies, anchor-relative. Both products are single-tile in Phase 1. */
  footprint: GridOffset[];
  /** Cap on what one harvest of this product can fetch (read by harvest/buyers later). */
  priceCeiling: number;
  /** Heat added per completed sale of this product (Phase 1 may tick heat; no event fires). */
  heatPerSale: number;
  /** Refinable in the back room — Phase 2 seam only, unused in Phase 1. */
  processable: boolean;
  /** View tint so the two products read differently on the grid (the dumb view reads this). */
  color: number;
}

const SINGLE_TILE: GridOffset[] = [{ dcol: 0, drow: 0 }];

export const GREEN: ProductDef = {
  id: 'green',
  name: 'Green',
  // Maturity/min — the grow-speed dial (BACKLOG "growth needs to be faster"). A light's
  // maturityMult multiplies this; ticksPerMinute in data/time.ts sets minutes→real-seconds.
  baseGrowRate: 0.020,
  baseStress: 0.004,
  footprint: SINGLE_TILE,
  priceCeiling: 30,
  heatPerSale: 1,
  processable: false,
  color: 0x6ab04c,
};

export const BLUE: ProductDef = {
  id: 'blue',
  name: 'Blue',
  baseGrowRate: 0.012,
  baseStress: 0.009,
  footprint: SINGLE_TILE,
  priceCeiling: 75,
  heatPerSale: 3,
  processable: true,
  color: 0x4b7bec,
};

export const PRODUCTS: Record<ProductId, ProductDef> = {
  green: GREEN,
  blue: BLUE,
};
