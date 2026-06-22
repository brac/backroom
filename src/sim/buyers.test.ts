import { describe, it, expect } from 'vitest';
import { createGameState, type GameState, type StorageStack } from '../state/gameState';
import { stepSim } from './step';
import {
  scheduleText,
  stageSlot,
  sendReply,
  fetchForActiveBuyer,
  resolvePrice,
  dismissActiveBuyer,
} from './buyers';
import { sleep } from './time';
import { BUYER_GEN, VISIT_SLOTS, ARCHETYPES, PRICE, unitPrice } from '../data/buyers';
import { TIME } from '../data/time';
import { PRODUCTS } from '../data/products';

/** Run whole sim ticks until the in-world clock reaches `targetMinute` (same day). */
function runToMinute(s: GameState, targetMinute: number): void {
  let guard = 0;
  while (s.time.minuteOfDay < targetMinute && !s.time.collapsed && guard < 5_000_000) {
    stepSim(s);
    guard++;
  }
}

/** Drop a packed (sellable) storage stack of a product so fetches can succeed. */
function stock(s: GameState, productId: StorageStack['productId'], quantity: number, quality = 0.8) {
  s.storage.push({ id: `seed-${quantity}`, productId, quantity, tier: 'fine', quality, packed: true });
}

describe('sim/buyers — text generation (slice 1.7)', () => {
  it('generates seeded texts through the day, up to the daily cap', () => {
    const s = createGameState(7);
    runToMinute(s, TIME.eveningStart);
    expect(s.selling.texts.length).toBe(BUYER_GEN.maxTextsPerDay);
    expect(s.selling.texts.every((t) => t.arrivedMinute < TIME.eveningStart)).toBe(true);
  });

  it('is deterministic for a given seed', () => {
    const a = createGameState(99);
    const b = createGameState(99);
    runToMinute(a, TIME.eveningStart);
    runToMinute(b, TIME.eveningStart);
    expect(a.selling.texts.map((t) => `${t.archetype}/${t.productId}/${t.quantity}`)).toEqual(
      b.selling.texts.map((t) => `${t.archetype}/${t.productId}/${t.quantity}`),
    );
  });
});

describe('sim/buyers — schedule & arrival', () => {
  it('a scheduled buyer arrives at the counter once its slot time passes', () => {
    const s = createGameState(7);
    runToMinute(s, BUYER_GEN.firstTextMinute + 1); // first text has arrived
    const text = s.selling.texts[0];
    expect(scheduleText(s, text.id, 0)).toBe(true);

    runToMinute(s, VISIT_SLOTS[0]);
    expect(s.selling.activeBuyer?.textId).toBe(text.id);
    expect(s.selling.activeBuyer?.phase).toBe('counter');
  });

  it('staging a slot does not schedule until the reply is sent', () => {
    const s = createGameState(7);
    runToMinute(s, BUYER_GEN.firstTextMinute + 1);
    const text = s.selling.texts[0];

    // Stage stays a draft — nothing is committed and no buyer arrives.
    expect(stageSlot(s, text.id, 0)).toBe(true);
    expect(text.draftSlotIndex).toBe(0);
    expect(text.slotIndex).toBeNull();

    // Re-stage before sending is allowed.
    expect(stageSlot(s, text.id, 1)).toBe(true);
    expect(text.draftSlotIndex).toBe(1);

    // Send locks the draft in; the slot is now immutable.
    expect(sendReply(s, text.id)).toBe(true);
    expect(text.slotIndex).toBe(1);
    expect(stageSlot(s, text.id, 2)).toBe(false);

    runToMinute(s, VISIT_SLOTS[1]);
    expect(s.selling.activeBuyer?.textId).toBe(text.id);
  });

  it('sending with nothing staged is a no-op', () => {
    const s = createGameState(7);
    runToMinute(s, TIME.eveningStart);
    const text = s.selling.texts[0];
    expect(sendReply(s, text.id)).toBe(false);
    expect(text.slotIndex).toBeNull();
  });

  it('does not arrive before the assigned slot', () => {
    const s = createGameState(7);
    runToMinute(s, BUYER_GEN.firstTextMinute + 1);
    scheduleText(s, s.selling.texts[0].id, 2); // the latest slot
    runToMinute(s, VISIT_SLOTS[1]);
    expect(s.selling.activeBuyer).toBeNull();
  });
});

describe('sim/buyers — fetch & price beat', () => {
  function buyerAtCounter(seed = 7) {
    const s = createGameState(seed);
    runToMinute(s, BUYER_GEN.firstTextMinute + 1);
    const text = s.selling.texts[0];
    scheduleText(s, text.id, 0);
    runToMinute(s, VISIT_SLOTS[0]);
    return { s, text };
  }

  it('fetch with enough stock advances to the price beat; coins follow on a hold', () => {
    const { s, text } = buyerAtCounter();
    stock(s, text.productId, text.quantity, 0.8);

    fetchForActiveBuyer(s);
    expect(s.selling.activeBuyer?.phase).toBe('fetched');

    const arch = ARCHETYPES[text.archetype];
    const expected = Math.round(
      unitPrice(PRODUCTS[text.productId].priceCeiling, 0.8) * text.quantity * arch.priceMult,
    );
    const coins0 = s.coins;
    resolvePrice(s, 'hold');
    expect(s.coins).toBe(coins0 + expected);
    expect(s.heat).toBe(PRODUCTS[text.productId].heatPerSale);
    expect(s.selling.activeBuyer).toBeNull();
    expect(s.storage).toHaveLength(0); // product left the back room
  });

  it('ignores RAW stock — only packed product is sellable (slice 2.4)', () => {
    const { s, text } = buyerAtCounter();
    // The exact order is on hand, but RAW (unpacked) — invisible to the buyer.
    s.storage.push({
      id: 'raw',
      productId: text.productId,
      quantity: text.quantity,
      tier: 'fine',
      quality: 0.8,
      packed: false,
    });
    fetchForActiveBuyer(s);
    expect(s.selling.activeBuyer?.phase).toBe('noStock');

    // Pack it (flip to packed) and the same fetch now finds stock.
    s.storage[0].packed = true;
    s.selling.activeBuyer!.phase = 'counter'; // retry the fetch
    fetchForActiveBuyer(s);
    expect(s.selling.activeBuyer?.phase).toBe('fetched');
  });

  it('fetch without stock is a lost sale (noStock → dismiss)', () => {
    const { s } = buyerAtCounter();
    const coins0 = s.coins;
    fetchForActiveBuyer(s); // nothing in storage
    expect(s.selling.activeBuyer?.phase).toBe('noStock');
    expect(s.coins).toBe(coins0); // lost sale earns nothing

    dismissActiveBuyer(s);
    expect(s.selling.activeBuyer).toBeNull();
  });

  it('a cheap buyer walks on a push: product restored, no coins, heat bumps', () => {
    // Find a seed whose first scheduled buyer is cheap, to exercise the walk path.
    let setup = null as ReturnType<typeof buyerAtCounter> | null;
    for (let seed = 1; seed < 200 && !setup; seed++) {
      const cand = buyerAtCounter(seed);
      if (cand.text.archetype === 'cheap') setup = cand;
    }
    expect(setup).not.toBeNull();
    const { s, text } = setup!;
    stock(s, text.productId, text.quantity, 0.7);
    const coins0 = s.coins;

    fetchForActiveBuyer(s);
    resolvePrice(s, 'push');
    expect(s.coins).toBe(coins0); // walked — no coins
    expect(s.heat).toBe(PRICE.walkHeat);
    const restored = s.storage.reduce((n, st) => n + st.quantity, 0);
    expect(restored).toBe(text.quantity); // product back in storage
  });
});

describe('sim/buyers — overnight reset', () => {
  it('sleep clears texts and cools heat for a fresh day', () => {
    const s = createGameState(7);
    runToMinute(s, TIME.eveningStart);
    s.heat = 9;
    sleep(s);
    expect(s.selling.texts).toHaveLength(0);
    expect(s.selling.generatedToday).toBe(0);
    expect(s.selling.activeBuyer).toBeNull();
    expect(s.heat).toBeLessThan(9);
  });
});
