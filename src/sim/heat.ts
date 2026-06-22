/**
 * The heat-event system (PHASE_2B_PLAN H.1). Heat is the soft cap on selling intensity;
 * here it finally has teeth: a hot day risks an overnight RAID that seizes stored product.
 *
 * Resolved once, on sleep (sim/time.ts), BEFORE heat cools — so the raid is settled against
 * the day's accumulated heat. The roll draws from `state.rng` (CLAUDE.md §5) and only when
 * heat is at/above the threshold, so calm days don't perturb the deterministic sequence.
 */
import type { GameState } from '../state/gameState';
import { HEAT } from '../data/heat';
import { STASHES } from '../data/stash';

/** Raid probability for a given heat (0 below the threshold), climbing with heat over it. */
export function raidChance(heat: number): number {
  if (heat < HEAT.raidThreshold) return 0;
  const over = heat - HEAT.raidThreshold;
  return Math.min(HEAT.raidChanceMax, HEAT.raidChanceAtThreshold + over * HEAT.raidChancePerOver);
}

/** Total units in storage (raw + packed) — what a raid can grab. */
function storedUnits(state: GameState): number {
  return state.storage.reduce((n, s) => n + s.quantity, 0);
}

/**
 * Total capacity of stashes that stay HIDDEN this raid. Each stash rolls found/hidden from
 * `state.rng` (hidden with probability `concealment`); hidden stashes shelter their capacity.
 * Drawn in placement order, after the fire roll, so the sequence stays deterministic.
 */
function hiddenStashCapacity(state: GameState): number {
  let cap = 0;
  for (const p of state.placements) {
    if (p.kind !== 'stash') continue;
    const def = STASHES[p.defId as keyof typeof STASHES];
    const hidden = state.rng.next() < def.concealment;
    if (hidden) cap += def.capacity;
  }
  return cap;
}

/** Remove `count` units from storage, drawing across stacks. Returns how many were seized. */
function seizeUnits(state: GameState, count: number): number {
  let need = count;
  for (const stack of state.storage) {
    if (need <= 0) break;
    const take = Math.min(need, stack.quantity);
    stack.quantity -= take;
    need -= take;
  }
  state.storage = state.storage.filter((s) => s.quantity > 0);
  return count - need;
}

/**
 * Resolve a possible overnight raid against the current heat, recording the outcome on
 * `state.lastRaid` (set to null when no raid fires, so the morning report is fresh). Called
 * from sleep before the heat cools. Below the threshold it neither rolls nor draws rng.
 */
export function resolveRaid(state: GameState): void {
  const chance = raidChance(state.heat);
  if (chance === 0) {
    state.lastRaid = null;
    return;
  }
  if (state.rng.next() >= chance) {
    state.lastRaid = null; // got away with it this night
    return;
  }
  // The raid fired. Hidden stashes shelter up to their capacity; only the exposed remainder
  // is at risk, and the raid takes `seizeFraction` of that.
  const stored = storedUnits(state);
  const protectedUnits = Math.min(hiddenStashCapacity(state), stored);
  const exposed = stored - protectedUnits;
  const seize = Math.floor(exposed * HEAT.seizeFraction);
  const seizedUnits = seizeUnits(state, seize);
  state.lastRaid = { day: state.time.day, seizedUnits, protectedUnits };
}
