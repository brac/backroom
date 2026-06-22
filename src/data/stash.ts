/**
 * Stash-spot defs (PHASE_2B_PLAN H.2, BACKLOG BL-02). A stash is a SOLID 1-tile object
 * that conceals stored product from a raid: on a fired raid each stash rolls found/hidden
 * (hidden with probability `concealment`), and hidden stashes shelter up to `capacity`
 * units. Where (and whether) you spend floor space on stashes is the new sell-side decision.
 *
 * The contrast is the point: an OBVIOUS spot is cheap and roomy but often found; a CLEVER
 * spot costs more and holds less but almost always survives. Raid math is in data/heat.ts.
 */
import type { GridOffset } from '../lib/iso';

export type StashId = 'drawer' | 'floorboard';

export interface StashDef {
  id: StashId;
  name: string;
  /** Tiles occupied, anchor-relative. Solid 1-tile object → real floor-space cost. */
  footprint: GridOffset[];
  /** Units this spot shelters when it stays hidden. */
  capacity: number;
  /** Probability a raid FAILS to find it (0..1). Obvious = low, clever = high. */
  concealment: number;
  /** Coin cost to place. */
  cost: number;
  /** View tint (the dumb view reads this). */
  color: number;
}

const SINGLE_TILE: GridOffset[] = [{ dcol: 0, drow: 0 }];

/** Obvious: cheap, roomy, but a raid finds it ~2 nights in 3. */
export const DRAWER: StashDef = {
  id: 'drawer',
  name: 'Drawer',
  footprint: SINGLE_TILE,
  capacity: 8,
  concealment: 0.35,
  cost: 25,
  color: 0x6b5b3e,
};

/** Clever: pricier, cramped, but almost always survives a raid. */
export const FLOORBOARD: StashDef = {
  id: 'floorboard',
  name: 'Floorboard',
  footprint: SINGLE_TILE,
  capacity: 4,
  concealment: 0.85,
  cost: 55,
  color: 0x4a5b6b,
};

export const STASHES: Record<StashId, StashDef> = {
  drawer: DRAWER,
  floorboard: FLOORBOARD,
};
