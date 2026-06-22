/**
 * The selling system (PHASE_1_PLAN §1.7, MINIGAMES.md "selling cycle"). It is a LEAN
 * interstitial: texts arrive seeded through the day; the player schedules each into an
 * evening slot; in the evening the scheduled buyer arrives at the counter; the player
 * fetches from storage and resolves a brisk price beat → coins (+ heat).
 *
 * All randomness draws from state.rng (CLAUDE.md §5). Pure but for those draws.
 * Movement is abstracted (PHASE_1_PLAN §1): "fetch" is a click against the storage panel.
 */
import type { GameState, BuyerText } from '../state/gameState';
import { PRODUCTS } from '../data/products';
import {
  ARCHETYPES,
  BUYER_GEN,
  EVENING_SLOTS,
  PRICE,
  SELLABLE_PRODUCTS,
  unitPrice,
  pickArchetype,
} from '../data/buyers';
import { TIME } from '../data/time';

export type PriceMove = 'hold' | 'push' | 'sweeten';

function textOf(state: GameState, textId: string): BuyerText | undefined {
  return state.selling.texts.find((t) => t.id === textId);
}

/** One fixed tick of the selling system: spawn daytime texts, arrive evening buyers. */
export function stepBuyers(state: GameState): void {
  if (state.time.collapsed) return;
  generateTexts(state);
  arriveBuyer(state);
}

/** Seeded text generation, spaced through the daytime, capped per day. */
function generateTexts(state: GameState): void {
  const sel = state.selling;
  const minute = state.time.minuteOfDay;
  if (sel.generatedToday >= BUYER_GEN.maxTextsPerDay) return;
  if (minute < sel.nextTextMinute) return;
  if (minute >= TIME.eveningStart) return; // texts only arrive during the day

  const archetype = pickArchetype(state.rng.next());
  const productId = SELLABLE_PRODUCTS[state.rng.int(SELLABLE_PRODUCTS.length)];
  const span = BUYER_GEN.maxQuantity - BUYER_GEN.minQuantity + 1;
  const quantity = BUYER_GEN.minQuantity + state.rng.int(span);

  sel.texts.push({
    id: `text-${state.nextEntityId++}`,
    archetype,
    tell: ARCHETYPES[archetype].tell,
    productId,
    quantity,
    arrivedMinute: minute,
    slotIndex: null,
    resolved: false,
  });
  sel.generatedToday += 1;
  sel.nextTextMinute = minute + BUYER_GEN.textIntervalMinutes;
}

/** Bring the earliest due, scheduled, unresolved buyer to the counter (one at a time). */
function arriveBuyer(state: GameState): void {
  const sel = state.selling;
  if (sel.activeBuyer) return;
  if (state.time.minuteOfDay < TIME.eveningStart) return;

  // Among due, scheduled, unresolved buyers, serve the earliest scheduled slot first.
  let chosen: BuyerText | null = null;
  for (const text of sel.texts) {
    if (text.resolved || text.slotIndex === null) continue;
    if (state.time.minuteOfDay < EVENING_SLOTS[text.slotIndex]) continue;
    if (!chosen || EVENING_SLOTS[text.slotIndex] < EVENING_SLOTS[chosen.slotIndex!]) chosen = text;
  }
  if (!chosen) return;
  sel.activeBuyer = { textId: chosen.id, phase: 'counter', fetchedQuality: null, unitPrice: null };
}

/** Assign a text to an evening slot — the one real selling decision (daytime, calm). */
export function scheduleText(state: GameState, textId: string, slotIndex: number): boolean {
  if (slotIndex < 0 || slotIndex >= EVENING_SLOTS.length) return false;
  const text = textOf(state, textId);
  if (!text || text.resolved) return false;
  text.slotIndex = slotIndex;
  return true;
}

/** Total units of a product in storage. */
function availableQuantity(state: GameState, productId: string): number {
  return state.storage.reduce((n, s) => (s.productId === productId ? n + s.quantity : n), 0);
}

/** Avg 0..1 quality over the first `quantity` units of a product (peek; no mutation). */
function peekAverageQuality(state: GameState, productId: string, quantity: number): number {
  let need = quantity;
  let qualityUnits = 0;
  for (const stack of state.storage) {
    if (stack.productId !== productId || need <= 0) continue;
    const take = Math.min(need, stack.quantity);
    qualityUnits += take * stack.quality;
    need -= take;
  }
  return qualityUnits / quantity;
}

/** Remove `quantity` units of a product from storage (only on a closed sale). */
function removeFromStorage(state: GameState, productId: string, quantity: number): void {
  let need = quantity;
  for (const stack of state.storage) {
    if (stack.productId !== productId || need <= 0) continue;
    const take = Math.min(need, stack.quantity);
    stack.quantity -= take;
    need -= take;
  }
  state.storage = state.storage.filter((s) => s.quantity > 0);
}

/**
 * Fetch the active buyer's order from the back room. If short on stock → noStock (lost
 * sale, the grow-mix-mismatch feedback). Product is only removed on a closed sale
 * (resolvePrice), so a walk leaves storage untouched — no quality smearing. The fetch
 * trip is the Phase-2 seam for chipping a grow side-task mid-sale (CLAUDE.md §3) — stubbed.
 */
export function fetchForActiveBuyer(state: GameState): void {
  const ab = state.selling.activeBuyer;
  if (!ab || ab.phase !== 'counter') return;
  const text = textOf(state, ab.textId);
  if (!text) return;

  if (availableQuantity(state, text.productId) < text.quantity) {
    ab.phase = 'noStock';
    return;
  }
  ab.fetchedQuality = peekAverageQuality(state, text.productId, text.quantity);
  ab.unitPrice = unitPrice(PRODUCTS[text.productId].priceCeiling, ab.fetchedQuality);
  ab.phase = 'fetched';
}

/** Resolve the quick price beat (~2s): one move closes the sale (or the buyer walks). */
export function resolvePrice(state: GameState, move: PriceMove): void {
  const ab = state.selling.activeBuyer;
  if (!ab || ab.phase !== 'fetched') return;
  const text = textOf(state, ab.textId);
  if (!text) return;

  const arch = ARCHETYPES[text.archetype];
  const base = (ab.unitPrice ?? 0) * text.quantity * arch.priceMult;
  let final = base;
  let walked = false;

  if (move === 'push') {
    if (arch.acceptsPush) final = base * PRICE.pushBonus;
    else if (arch.walksOnPush) walked = true;
    // a 'regular' shrugs off the push: no bonus, no walk.
  } else if (move === 'sweeten') {
    final = base * PRICE.sweetenDiscount;
  }

  if (walked) {
    // Buyer walks: product stays in the back room (never removed), small heat.
    state.heat += PRICE.walkHeat;
  } else {
    removeFromStorage(state, text.productId, text.quantity);
    state.coins += Math.round(final);
    state.heat += PRODUCTS[text.productId].heatPerSale;
  }
  text.resolved = true;
  state.selling.activeBuyer = null;
}

/** Dismiss the buyer at the counter (used for a noStock lost sale). */
export function dismissActiveBuyer(state: GameState): void {
  const ab = state.selling.activeBuyer;
  if (!ab) return;
  const text = textOf(state, ab.textId);
  if (text) text.resolved = true;
  state.selling.activeBuyer = null;
}
