/**
 * Run-level tunables. The seed feeds the single GameState PRNG; a fixed seed makes
 * the whole sim reproducible (the Phase 0 determinism gate).
 */
export const DEFAULT_SEED = 0x1a2b3c4d;

/**
 * Seed capital (slice 1.8). Enough to plant the first crop and afford a little gear; the
 * rest of the build-out must be funded by selling harvests — that loop is the reinvest
 * spiral (PHASE_1_PLAN §1.8). Pre-tuning placeholder.
 */
export const STARTING_COINS = 100;
