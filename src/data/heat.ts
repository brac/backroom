/**
 * Heat tunables (CLAUDE.md §5). Heat is the soft cap on selling intensity: each sale
 * ticks it up (per-product `heatPerSale` in data/products.ts), and it cools overnight.
 * Phase 1 only ticks/cools the value — no event fires yet (PHASE_1_PLAN §1, deferred to
 * Phase 2). Pre-tuning placeholder.
 */
export interface HeatDef {
  /** Heat shed each night when the player sleeps. */
  coolOvernight: number;
}

export const HEAT: HeatDef = {
  coolOvernight: 5,
};
