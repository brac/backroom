/**
 * Run-level tunables. The seed feeds the single GameState PRNG; a fixed seed makes
 * the whole sim reproducible (the Phase 0 determinism gate).
 */
import { PACK_STATION } from './packing';

export const DEFAULT_SEED = 0x1a2b3c4d;

/**
 * Seed capital (slice 1.8 / 2.1). Packing now gates selling, so the player must be able to
 * afford the pack table up front and still have working capital to plant and kit a crop:
 * the table's cost plus a 100-coin buffer. The rest of the build-out is funded by selling
 * harvests — the reinvest spiral. Pre-tuning placeholder.
 */
export const STARTING_COINS = PACK_STATION.cost + 100;
