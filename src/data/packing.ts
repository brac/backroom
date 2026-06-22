/**
 * Packing tunables (CLAUDE.md §5: tunables in data/, no magic numbers in logic). The
 * pack station is the table where raw harvest is packed into sellable product
 * (PHASE_2_PLAN). Slice 2.1 ships the placeable table; 2.3 the minigame; 2.5 the
 * throughput dial below.
 *
 * Unlike boosters (which stack on a tile), the table is a SOLID 2-tile object: it needs
 * empty cells and blocks anything else on them — so it carries real floor-space cost.
 */
import type { GridOffset } from '../lib/iso';

export interface PackingDef {
  /**
   * Units packed by one clean drop — the THROUGHPUT DIAL (PHASE_2_PLAN 2.5). Higher = a
   * harvest clears in fewer drags (less day-time). Paired with day length (data/time.ts)
   * this tunes the "pack it all, or sell what I packed?" gamble. Tune at the playtest.
   */
  unitsPerDrop: number;
}

export const PACKING: PackingDef = {
  unitsPerDrop: 1,
};

export interface PackStationDef {
  id: string;
  name: string;
  /** Tiles occupied, anchor-relative. Two tiles → a basic table. */
  footprint: GridOffset[];
  /** Coin cost to place (reinvest economy). */
  cost: number;
  /** View tint so the table reads distinctly on the grid (the dumb view reads this). */
  color: number;
}

/** A 2-tile table (anchor + the tile to its +col side). Pre-tuning placeholder cost. */
export const PACK_STATION: PackStationDef = {
  id: 'packTable',
  name: 'Pack Table',
  footprint: [
    { dcol: 0, drow: 0 },
    { dcol: 1, drow: 0 },
  ],
  cost: 60,
  color: 0x9c6b3f,
};
