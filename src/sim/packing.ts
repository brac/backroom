/**
 * The packing system (PHASE_2_PLAN slice 2.3). A pack table turns RAW harvest into PACKED,
 * sellable product, one unit at a time, via the drag minigame. Pure and rng-free: a pack
 * is fully determined by what's in storage — packed units inherit the raw stack's
 * product/tier/quality (the harvest roll already set the tier; packing adds no chance).
 *
 * The day clock keeps running while a session is open (the throughput pressure) — that is
 * the app loop's job, not this module's; here we only mutate storage and the session.
 */
import type { GameState } from '../state/gameState';
import { PACKING } from '../data/packing';

/** Total raw (unpacked) units across storage — the pile the player draws from. */
export function rawCount(state: GameState): number {
  return state.storage.reduce((n, s) => (s.packed ? n : n + s.quantity), 0);
}

/** Total packed (sellable) units across storage. */
export function packedCount(state: GameState): number {
  return state.storage.reduce((n, s) => (s.packed ? n + s.quantity : n), 0);
}

/** Open a packing session on a real pack table (one at a time). No-op otherwise. */
export function openPacking(state: GameState, stationId: string): void {
  const station = state.placements.find((p) => p.id === stationId && p.kind === 'packStation');
  if (!station) return;
  state.packing = { stationId, holding: false, packedThisSession: 0 };
}

/** Close the active packing session. */
export function closePacking(state: GameState): void {
  state.packing = null;
}

/**
 * Pack exactly one raw unit into packed product, preserving its product/tier/quality and
 * merging into a matching packed stack (so identical units coalesce). Returns true if a
 * unit was packed, false if the raw pile is empty. Draws no randomness.
 */
export function packOneUnit(state: GameState): boolean {
  const raw = state.storage.find((s) => !s.packed && s.quantity > 0);
  if (!raw) return false;

  raw.quantity -= 1;

  // Merge into a packed stack of the same product/tier/quality, or start one.
  const match = state.storage.find(
    (s) =>
      s.packed &&
      s.productId === raw.productId &&
      s.tier === raw.tier &&
      s.quality === raw.quality,
  );
  if (match) {
    match.quantity += 1;
  } else {
    state.storage.push({
      id: `stack-${state.nextEntityId++}`,
      productId: raw.productId,
      quantity: 1,
      tier: raw.tier,
      quality: raw.quality,
      packed: true,
    });
  }

  // Drop any now-empty raw stack.
  state.storage = state.storage.filter((s) => s.quantity > 0);
  if (state.packing) state.packing.packedThisSession += 1;
  return true;
}

/**
 * Pack one clean drop — up to `PACKING.unitsPerDrop` units (the throughput dial), or
 * fewer if the raw pile runs out mid-drop. Returns how many units were packed.
 */
export function packDrop(state: GameState): number {
  let packed = 0;
  for (let i = 0; i < PACKING.unitsPerDrop; i++) {
    if (!packOneUnit(state)) break;
    packed += 1;
  }
  return packed;
}
