import { describe, it, expect } from 'vitest';
import { createGameState, type GameState } from '../state/gameState';
import { resolveRaid, raidChance } from './heat';
import { sleep } from './time';
import { placeStash } from '../input/build';
import { HEAT } from '../data/heat';
import { FLOORBOARD } from '../data/stash';

/** Stock storage so a raid has something to seize. */
function stock(s: GameState, quantity: number, packed = true) {
  s.storage.push({ id: `s-${quantity}-${packed}`, productId: 'green', quantity, tier: 'fine', quality: 0.6, packed });
}

function storedTotal(s: GameState): number {
  return s.storage.reduce((n, st) => n + st.quantity, 0);
}

/** Seed whose 1st rng draw fires the raid and 2nd draw makes the first stash hidden (or not). */
function seedFireAndStash(heat: number, conceal: number, wantHidden: boolean): number {
  for (let seed = 1; seed < 5000; seed++) {
    const s = createGameState(seed);
    if (!(s.rng.next() < raidChance(heat))) continue; // must fire
    if ((s.rng.next() < conceal) === wantHidden) return seed; // stash hidden/found as wanted
  }
  throw new Error('no seed found');
}

/** Find a seed whose first raid roll lands a hit (or a miss) at a given heat. */
function seedWhere(heat: number, wantRaid: boolean): number {
  for (let seed = 1; seed < 2000; seed++) {
    const s = createGameState(seed);
    const fired = raidChance(heat) > 0 && s.rng.next() < raidChance(heat);
    if (fired === wantRaid) return seed;
  }
  throw new Error('no seed found');
}

describe('sim/heat — raidChance curve', () => {
  it('is 0 below the threshold and climbs (capped) above it', () => {
    expect(raidChance(HEAT.raidThreshold - 1)).toBe(0);
    expect(raidChance(HEAT.raidThreshold)).toBeCloseTo(HEAT.raidChanceAtThreshold, 10);
    expect(raidChance(HEAT.raidThreshold + 2)).toBeGreaterThan(raidChance(HEAT.raidThreshold));
    expect(raidChance(HEAT.raidThreshold + 1000)).toBeLessThanOrEqual(HEAT.raidChanceMax);
  });
});

describe('sim/heat — resolveRaid (slice H.1)', () => {
  it('never raids below the threshold, and draws no rng there', () => {
    const s = createGameState(7);
    s.heat = HEAT.raidThreshold - 1;
    stock(s, 10);
    const rngBefore = s.rng.state;

    resolveRaid(s);
    expect(s.lastRaid).toBeNull();
    expect(s.storage[0].quantity).toBe(10); // untouched
    expect(s.rng.state).toBe(rngBefore); // calm night never perturbs the sequence
  });

  it('a fired raid seizes floor(seizeFraction × stored units)', () => {
    const s = createGameState(seedWhere(HEAT.raidThreshold, true));
    s.heat = HEAT.raidThreshold;
    stock(s, 7); // floor(0.5 × 7) = 3 seized

    resolveRaid(s);
    const expectedSeized = Math.floor(7 * HEAT.seizeFraction);
    expect(s.lastRaid).not.toBeNull();
    expect(s.lastRaid!.seizedUnits).toBe(expectedSeized);
    expect(s.lastRaid!.day).toBe(s.time.day);
    const left = s.storage.reduce((n, st) => n + st.quantity, 0);
    expect(left).toBe(7 - expectedSeized);
  });

  it('a survived night clears the report', () => {
    const s = createGameState(seedWhere(HEAT.raidThreshold, false));
    s.heat = HEAT.raidThreshold;
    stock(s, 7);
    resolveRaid(s);
    expect(s.lastRaid).toBeNull();
    expect(s.storage[0].quantity).toBe(7); // nothing taken
  });

  it('is deterministic for a seed (same raid outcome)', () => {
    const seed = seedWhere(HEAT.raidThreshold + 3, true);
    const a = createGameState(seed);
    const b = createGameState(seed);
    for (const s of [a, b]) {
      s.heat = HEAT.raidThreshold + 3;
      stock(s, 8);
      resolveRaid(s);
    }
    expect(a.lastRaid).toEqual(b.lastRaid);
  });
});

describe('sim/heat — stash protection (slice H.2)', () => {
  it('a hidden stash shelters its capacity, sparing those units', () => {
    const s = createGameState(seedFireAndStash(HEAT.raidThreshold, FLOORBOARD.concealment, true));
    s.coins = 1000;
    s.heat = HEAT.raidThreshold;
    placeStash(s, 'floorboard', 0, 0); // capacity 4
    stock(s, 4); // all 4 fit under the hidden floorboard

    resolveRaid(s);
    expect(s.lastRaid!.protectedUnits).toBe(FLOORBOARD.capacity);
    expect(s.lastRaid!.seizedUnits).toBe(0);
    expect(storedTotal(s)).toBe(4); // nothing taken
  });

  it('a found stash shelters nothing — the exposed product is taken', () => {
    const s = createGameState(seedFireAndStash(HEAT.raidThreshold, FLOORBOARD.concealment, false));
    s.coins = 1000;
    s.heat = HEAT.raidThreshold;
    placeStash(s, 'floorboard', 0, 0);
    stock(s, 4);

    resolveRaid(s);
    expect(s.lastRaid!.protectedUnits).toBe(0);
    expect(s.lastRaid!.seizedUnits).toBe(Math.floor(4 * HEAT.seizeFraction));
    expect(storedTotal(s)).toBe(4 - Math.floor(4 * HEAT.seizeFraction));
  });
});

describe('sim/heat — raid resolves on sleep, before cooling', () => {
  it('sleep settles a hot night then cools heat', () => {
    const s = createGameState(seedWhere(HEAT.raidThreshold + 4, true));
    s.heat = HEAT.raidThreshold + 4;
    stock(s, 6);
    const day0 = s.time.day;

    sleep(s);
    expect(s.time.day).toBe(day0 + 1);
    expect(s.lastRaid?.day).toBe(s.time.day); // report belongs to the morning
    expect(s.lastRaid!.seizedUnits).toBe(Math.floor(6 * HEAT.seizeFraction));
    expect(s.heat).toBe(Math.max(0, HEAT.raidThreshold + 4 - HEAT.coolOvernight)); // cooled after
  });
});
