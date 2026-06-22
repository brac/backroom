/**
 * Selling input: maps a UI intent (from a phone/counter hit-test) onto the selling sim.
 * Like the rest of input/, it owns no state and holds no logic beyond dispatch — the
 * decision rules live in sim/buyers.ts.
 */
import type { GameState } from '../state/gameState';
import {
  stageSlot,
  sendReply,
  fetchForActiveBuyer,
  resolvePrice,
  dismissActiveBuyer,
  type PriceMove,
} from '../sim/buyers';

export type SellingIntent =
  | { kind: 'stage'; textId: string; slotIndex: number }
  | { kind: 'send'; textId: string }
  | { kind: 'fetch' }
  | { kind: 'price'; move: PriceMove }
  | { kind: 'dismiss' };

export function applySellingIntent(state: GameState, intent: SellingIntent): void {
  switch (intent.kind) {
    case 'stage':
      stageSlot(state, intent.textId, intent.slotIndex);
      break;
    case 'send':
      sendReply(state, intent.textId);
      break;
    case 'fetch':
      fetchForActiveBuyer(state);
      break;
    case 'price':
      resolvePrice(state, intent.move);
      break;
    case 'dismiss':
      dismissActiveBuyer(state);
      break;
  }
}
