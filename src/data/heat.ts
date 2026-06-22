/**
 * Heat tunables (CLAUDE.md §5). Heat is the soft cap on selling intensity: each sale
 * ticks it up (per-product `heatPerSale` in data/products.ts), and it cools overnight.
 *
 * Phase 2B gives heat teeth (PHASE_2B_PLAN H.1): at/above `raidThreshold`, a seeded
 * overnight roll can fire a RAID that seizes stored product. Chance climbs with heat over
 * the threshold; the raid resolves on sleep, then heat cools. Pre-tuning placeholders.
 */
export interface HeatDef {
  /** Heat shed each night when the player sleeps. */
  coolOvernight: number;
  /** At/above this heat, an overnight raid can fire. Below it, no roll (and no rng draw). */
  raidThreshold: number;
  /** Raid probability exactly at the threshold. */
  raidChanceAtThreshold: number;
  /** Added raid probability per heat point above the threshold. */
  raidChancePerOver: number;
  /** Ceiling on raid probability. */
  raidChanceMax: number;
  /** Fraction of stored units a fired raid seizes. */
  seizeFraction: number;
}

export const HEAT: HeatDef = {
  coolOvernight: 5,
  raidThreshold: 8,
  raidChanceAtThreshold: 0.3,
  raidChancePerOver: 0.06,
  raidChanceMax: 0.9,
  seizeFraction: 0.5,
};
