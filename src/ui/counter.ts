/**
 * The counter (PHASE_1_PLAN §1.7, MINIGAMES.md "selling cycle" steps 3–4). Shown only
 * when a buyer is at the counter. Dumb projection of the active transaction:
 *   counter → [Fetch] (pull from the back room),
 *   fetched → [Hold] [Push] [Sweeten] (the ~2-second price beat),
 *   noStock → [Dismiss] (grow-mix mismatch, lost sale).
 * Clicks return intents; input/sim resolve them. No deep negotiation — one move closes it.
 */
import { Container, Graphics, Text } from 'pixi.js';
import type { GameState } from '../state/gameState';
import { PRODUCTS } from '../data/products';
import { ARCHETYPES } from '../data/buyers';
import type { SellingIntent } from '../input/selling';
import { hitRect, type Rect } from './format';

const PANEL: Rect = { x: 520, y: 690, w: 880, h: 320 };
const COLOR_PANEL = 0x1b1d24;
const COLOR_PANEL_EDGE = 0xffd166;
const COLOR_TEXT = 0xe6e6e6;
const COLOR_DIM = 0x9aa0a6;
const COLOR_BTN = 0x2f3440;
const COLOR_BTN_GO = 0x4b7bec;
const COLOR_BTN_PUSH = 0xb15cff;
const COLOR_BTN_SWEET = 0x6ab04c;

const BTN_W = 220;
const BTN_H = 64;
const BTN_Y = PANEL.y + PANEL.h - BTN_H - 28;

interface Button {
  rect: Rect;
  label: string;
  color: number;
  intent: SellingIntent;
}

export class Counter {
  readonly root: Container;
  private readonly g: Graphics;
  private readonly title: Text;
  private readonly sub: Text;
  private readonly btnLabels: Text[] = [];

  constructor() {
    this.root = new Container();
    this.g = new Graphics();
    this.root.addChild(this.g);
    this.title = new Text({
      text: '',
      style: { fill: COLOR_TEXT, fontSize: 34, fontFamily: 'monospace', fontWeight: 'bold' },
    });
    this.title.position.set(PANEL.x + 28, PANEL.y + 26);
    this.root.addChild(this.title);
    this.sub = new Text({ text: '', style: { fill: COLOR_DIM, fontSize: 24, fontFamily: 'monospace' } });
    this.sub.position.set(PANEL.x + 28, PANEL.y + 78);
    this.root.addChild(this.sub);
  }

  /** Buttons for the current phase, laid out left-to-right (fixed geometry → hit-testable). */
  private buttons(state: GameState): Button[] {
    const ab = state.selling.activeBuyer;
    if (!ab) return [];
    const at = (i: number): Rect => ({ x: PANEL.x + 28 + i * (BTN_W + 20), y: BTN_Y, w: BTN_W, h: BTN_H });
    if (ab.phase === 'counter') {
      return [{ rect: at(0), label: 'Fetch', color: COLOR_BTN_GO, intent: { kind: 'fetch' } }];
    }
    if (ab.phase === 'fetched') {
      return [
        { rect: at(0), label: 'Hold firm', color: COLOR_BTN, intent: { kind: 'price', move: 'hold' } },
        { rect: at(1), label: 'Push +', color: COLOR_BTN_PUSH, intent: { kind: 'price', move: 'push' } },
        { rect: at(2), label: 'Sweeten −', color: COLOR_BTN_SWEET, intent: { kind: 'price', move: 'sweeten' } },
      ];
    }
    return [{ rect: at(0), label: 'Dismiss', color: COLOR_BTN, intent: { kind: 'dismiss' } }];
  }

  sync(state: GameState): void {
    const ab = state.selling.activeBuyer;
    this.g.clear();
    for (const t of this.btnLabels) t.visible = false;

    if (!ab) {
      this.root.visible = false;
      return;
    }
    this.root.visible = true;

    const text = state.selling.texts.find((t) => t.id === ab.textId);
    if (!text) {
      this.root.visible = false; // defensive: dangling buyer ref draws nothing
      return;
    }
    const arch = ARCHETYPES[text.archetype];
    const product = PRODUCTS[text.productId];

    this.g.roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12).fill(COLOR_PANEL).stroke({ color: COLOR_PANEL_EDGE, width: 3 });

    this.title.text = `${arch.name}? at the counter`;
    if (ab.phase === 'counter') {
      this.sub.text = `wants ${text.quantity}× ${product.name} — fetch it from the back room`;
    } else if (ab.phase === 'fetched') {
      // Show the per-unit list price only; the archetype multiplier stays a partial tell.
      this.sub.text = `${text.quantity}× ${product.name} @ ${Math.round(ab.unitPrice ?? 0)}/u — read the buyer, make a move.`;
    } else {
      this.sub.text = `No ${product.name} in storage — the bet didn't pay. Lost sale.`;
    }

    const btns = this.buttons(state);
    btns.forEach((b, i) => {
      this.g.roundRect(b.rect.x, b.rect.y, b.rect.w, b.rect.h, 8).fill(b.color).stroke({ color: COLOR_PANEL_EDGE, width: 1 });
      const lbl = this.labelAt(i);
      lbl.visible = true;
      lbl.text = b.label;
      lbl.position.set(b.rect.x + 18, b.rect.y + 18);
    });
  }

  /** True if a logical point is on the counter panel while a buyer is present. */
  containsPoint(state: GameState, lx: number, ly: number): boolean {
    return state.selling.activeBuyer !== null && hitRect(PANEL, lx, ly);
  }

  /** Map a logical-space click to a counter intent, or null. */
  hitTest(state: GameState, lx: number, ly: number): SellingIntent | null {
    for (const b of this.buttons(state)) {
      if (hitRect(b.rect, lx, ly)) return b.intent;
    }
    return null;
  }

  private labelAt(i: number): Text {
    while (this.btnLabels.length <= i) {
      const t = new Text({ text: '', style: { fill: COLOR_TEXT, fontSize: 26, fontFamily: 'monospace', fontWeight: 'bold' } });
      this.btnLabels.push(t);
      this.root.addChild(t);
    }
    return this.btnLabels[i];
  }
}
