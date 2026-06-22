/**
 * Plant-station defs (CLAUDE.md §5: tunables in data/). A station is the placement a
 * plant grows in; the product chosen decides what grows there. Phase 1 needs exactly
 * one: a single-tile pot. Its footprint is the unit of floor-space tension (CLAUDE.md §4).
 */
import type { GridOffset } from '../lib/iso';

export type StationId = 'pot';

export interface StationDef {
  id: StationId;
  name: string;
  /** Tiles occupied by the station, anchor-relative. */
  footprint: GridOffset[];
  /** Coin cost to plant in one (slice 1.8 reinvest). */
  cost: number;
}

export const POT: StationDef = {
  id: 'pot',
  name: 'Pot',
  footprint: [{ dcol: 0, drow: 0 }],
  cost: 10,
};

/** The station every Phase-1 plant uses; later slices add larger-footprint stations. */
export const PLANT_STATION: StationDef = POT;

export const STATIONS: Record<StationId, StationDef> = {
  pot: POT,
};
