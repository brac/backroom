/**
 * Selling tunables (CLAUDE.md §5: tunables in data/, no magic numbers in logic). The
 * selling cycle is a LEAN interstitial, not a boss (CLAUDE.md §4, MINIGAMES.md): texts
 * arrive through the day, the player schedules each into an evening slot (the one real
 * selling decision), then a brisk counter beat closes it. Phase 1 keeps it to 1–3 buyers,
 * a 2-move price read, and no overbook/ghost penalties yet (deferred to Phase 2).
 *
 * Pre-tuning placeholders — buyer count and friction texture are GATE 1 questions.
 */
import type { ProductId } from './products';

export type Archetype = 'flush' | 'cheap' | 'regular';

export interface ArchetypeDef {
  id: Archetype;
  name: string;
  /** Baseline willingness vs the unit price. */
  priceMult: number;
  /** How reliably the archetype reads in the UI (0..1) — the partial tell. */
  tell: number;
  /** Generation weight. */
  weight: number;
  /** Does "push premium" land a bonus? */
  acceptsPush: boolean;
  /** Does a failed push lose the sale (buyer walks)? */
  walksOnPush: boolean;
}

export const ARCHETYPES: Record<Archetype, ArchetypeDef> = {
  flush: { id: 'flush', name: 'Flush', priceMult: 1.2, tell: 0.6, weight: 1, acceptsPush: true, walksOnPush: false },
  regular: { id: 'regular', name: 'Regular', priceMult: 1.0, tell: 0.5, weight: 2, acceptsPush: false, walksOnPush: false },
  cheap: { id: 'cheap', name: 'Cheap', priceMult: 0.8, tell: 0.7, weight: 1, acceptsPush: false, walksOnPush: true },
};

/** Stable iteration order for weighted selection (no Object.keys ordering reliance). */
export const ARCHETYPE_ORDER: Archetype[] = ['flush', 'regular', 'cheap'];

export interface BuyerGenDef {
  /** First text of the day (minutes since midnight). */
  firstTextMinute: number;
  /** Spacing between texts. */
  textIntervalMinutes: number;
  /** Daily cap on inbound texts. */
  maxTextsPerDay: number;
  /** Inclusive quantity range a buyer requests. */
  minQuantity: number;
  maxQuantity: number;
}

export const BUYER_GEN: BuyerGenDef = {
  firstTextMinute: 8 * 60,
  textIntervalMinutes: 120,
  maxTextsPerDay: 4,
  minQuantity: 2,
  maxQuantity: 6,
};

export interface PriceDef {
  /** A 0-quality unit still fetches this fraction of the product's price ceiling. */
  qualityFloorFrac: number;
  /** Multiplier on a successful "push premium". */
  pushBonus: number;
  /** Multiplier on "sweeten" (discount to guarantee the close). */
  sweetenDiscount: number;
  /** Heat from a botched push (buyer grumbles / walks). */
  walkHeat: number;
}

export const PRICE: PriceDef = {
  qualityFloorFrac: 0.4,
  pushBonus: 1.35,
  sweetenDiscount: 0.8,
  walkHeat: 1,
};

/**
 * Visit slots (minutes since midnight) the player assigns each buyer to. Spread across
 * the day starting mid-morning so cash starts flowing early — the player isn't idle
 * waiting on an evening-only rush (BACKLOG: "run out of things to do"). Keep them ordered
 * ascending; the schedule/arrival logic assumes it.
 */
export const VISIT_SLOTS: number[] = [10 * 60, 14 * 60, 18 * 60];

/** Per-unit price for a product at a given 0..1 quality. */
export function unitPrice(priceCeiling: number, quality: number): number {
  return priceCeiling * (PRICE.qualityFloorFrac + (1 - PRICE.qualityFloorFrac) * quality);
}

/** Weighted archetype pick from a 0..1 roll. */
export function pickArchetype(roll: number): Archetype {
  const total = ARCHETYPE_ORDER.reduce((s, a) => s + ARCHETYPES[a].weight, 0);
  let x = roll * total;
  for (const a of ARCHETYPE_ORDER) {
    x -= ARCHETYPES[a].weight;
    if (x < 0) return a;
  }
  return 'regular';
}

/** Generatable product ids (the selling pool). */
export const SELLABLE_PRODUCTS: ProductId[] = ['green', 'blue'];
