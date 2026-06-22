import { describe, it, expect } from 'vitest';
import { createGameState, type GameState, type StorageStack } from '../state/gameState';
import { placePackStation } from '../input/build';
import { openPacking, closePacking, packOneUnit, packDrop, rawCount, packedCount } from './packing';
import { PACKING } from '../data/packing';

/** Drop a raw storage stack of a product. */
function rawStock(s: GameState, productId: StorageStack['productId'], quantity: number, quality = 0.5) {
  s.storage.push({ id: `raw-${productId}-${quality}`, productId, quantity, tier: 'fine', quality, packed: false });
}

describe('sim/packing — open/close a session', () => {
  it('opens on a real pack table and closes', () => {
    const s = createGameState(1);
    s.coins = 1000;
    const table = placePackStation(s, 1, 1)!;

    openPacking(s, table.id);
    expect(s.packing?.stationId).toBe(table.id);
    expect(s.packing?.packedThisSession).toBe(0);

    closePacking(s);
    expect(s.packing).toBeNull();
  });

  it('does not open on a non-existent placement', () => {
    const s = createGameState(1);
    openPacking(s, 'nope');
    expect(s.packing).toBeNull();
  });
});

describe('sim/packing — packOneUnit (slice 2.3)', () => {
  it('moves exactly one unit raw → packed, preserving product/tier/quality', () => {
    const s = createGameState(1);
    rawStock(s, 'green', 3, 0.5);
    expect(rawCount(s)).toBe(3);
    expect(packedCount(s)).toBe(0);

    expect(packOneUnit(s)).toBe(true);
    expect(rawCount(s)).toBe(2);
    expect(packedCount(s)).toBe(1);

    const packed = s.storage.find((st) => st.packed)!;
    expect(packed.productId).toBe('green');
    expect(packed.tier).toBe('fine');
    expect(packed.quality).toBe(0.5);
  });

  it('coalesces identical packed units into one stack', () => {
    const s = createGameState(1);
    rawStock(s, 'green', 4, 0.5);
    packOneUnit(s);
    packOneUnit(s);
    packOneUnit(s);

    const packedStacks = s.storage.filter((st) => st.packed);
    expect(packedStacks).toHaveLength(1);
    expect(packedStacks[0].quantity).toBe(3);
    expect(rawCount(s)).toBe(1);
  });

  it('keeps different qualities in separate packed stacks', () => {
    const s = createGameState(1);
    rawStock(s, 'green', 1, 0.4);
    rawStock(s, 'green', 1, 0.9);
    packOneUnit(s);
    packOneUnit(s);

    const packedStacks = s.storage.filter((st) => st.packed);
    expect(packedStacks).toHaveLength(2);
    expect(packedCount(s)).toBe(2);
    expect(rawCount(s)).toBe(0);
  });

  it('is a no-op when the raw pile is empty, and draws no randomness', () => {
    const s = createGameState(1);
    const rngBefore = s.rng.state;
    expect(packOneUnit(s)).toBe(false);
    expect(packedCount(s)).toBe(0);

    rawStock(s, 'green', 1, 0.5);
    packOneUnit(s);
    expect(rawCount(s)).toBe(0);
    expect(packOneUnit(s)).toBe(false); // pile now empty again
    expect(s.rng.state).toBe(rngBefore); // packing never touches the rng
  });

  it('packDrop packs up to unitsPerDrop, capped by the remaining raw pile', () => {
    const s = createGameState(1);
    rawStock(s, 'green', PACKING.unitsPerDrop + 1, 0.5);

    // A full drop packs exactly unitsPerDrop.
    expect(packDrop(s)).toBe(PACKING.unitsPerDrop);
    expect(packedCount(s)).toBe(PACKING.unitsPerDrop);

    // Only 1 raw left → the next drop packs just that, and the following drop packs none.
    expect(packDrop(s)).toBe(1);
    expect(rawCount(s)).toBe(0);
    expect(packDrop(s)).toBe(0);
  });

  it('counts packedThisSession while a session is open', () => {
    const s = createGameState(1);
    s.coins = 1000;
    const table = placePackStation(s, 1, 1)!;
    rawStock(s, 'blue', 2, 0.6);
    openPacking(s, table.id);

    packOneUnit(s);
    packOneUnit(s);
    expect(s.packing?.packedThisSession).toBe(2);
  });
});
