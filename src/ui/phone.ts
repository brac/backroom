/**
 * The phone (PHASE_1_PLAN §1.7, MINIGAMES.md "selling cycle" step 1). A dumb projection
 * of the inbound texts: it lists each request and offers three evening slot buttons. The
 * player assigns a buyer to a slot — the one real selling decision. Layout is fixed
 * geometry so hitTest() reproduces the drawn rects exactly; clicks return intents, the
 * input/sim layers mutate state.
 */
import { Container, Graphics, Text } from 'pixi.js';
import type { GameState, BuyerText } from '../state/gameState';
import { PRODUCTS } from '../data/products';
import { ARCHETYPES, EVENING_SLOTS } from '../data/buyers';
import type { SellingIntent } from '../input/selling';
import { formatClock, hitRect, type Rect } from './format';

const PANEL: Rect = { x: 1430, y: 70, w: 470, h: 600 };
const ROW_H = 124;
const ROW_GAP = 12;
const ROWS_TOP = PANEL.y + 88;
const SLOT_W = 116;
const SLOT_H = 40;
const SLOT_GAP = 12;

const COLOR_PANEL = 0x1b1d24;
const COLOR_PANEL_EDGE = 0x4a4e5c;
const COLOR_ROW = 0x23262f;
const COLOR_TEXT = 0xe6e6e6;
const COLOR_DIM = 0x9aa0a6;
const COLOR_SLOT = 0x2f3440;
const COLOR_SLOT_ON = 0x6ab04c;

function rowRect(i: number): Rect {
  return { x: PANEL.x + 16, y: ROWS_TOP + i * (ROW_H + ROW_GAP), w: PANEL.w - 32, h: ROW_H };
}

function slotRect(row: Rect, k: number): Rect {
  return { x: row.x + 14 + k * (SLOT_W + SLOT_GAP), y: row.y + ROW_H - SLOT_H - 14, w: SLOT_W, h: SLOT_H };
}

export class Phone {
  readonly root: Container;
  private readonly g: Graphics;
  private readonly title: Text;
  private readonly texts: Text[] = [];

  constructor() {
    this.root = new Container();
    this.g = new Graphics();
    this.root.addChild(this.g);
    this.title = new Text({
      text: 'PHONE',
      style: { fill: COLOR_TEXT, fontSize: 30, fontFamily: 'monospace', fontWeight: 'bold' },
    });
    this.title.x = PANEL.x + 18;
    this.title.y = PANEL.y + 16;
    this.root.addChild(this.title);
  }

  /** Unresolved texts in arrival order — the rows that get drawn and hit-tested. */
  private rows(state: GameState): BuyerText[] {
    return state.selling.texts.filter((t) => !t.resolved);
  }

  sync(state: GameState): void {
    const rows = this.rows(state);
    this.g.clear();
    this.g.roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 10).fill(COLOR_PANEL).stroke({ color: COLOR_PANEL_EDGE, width: 2 });

    // Grow the pool of reusable Text objects to match the rows (two lines per row).
    while (this.texts.length < rows.length * 2) {
      const t = new Text({ text: '', style: { fill: COLOR_TEXT, fontSize: 22, fontFamily: 'monospace' } });
      this.texts.push(t);
      this.root.addChild(t);
    }
    // Hide every reusable label up front; the draw below re-shows what it needs.
    for (const t of this.texts) t.visible = false;
    for (const t of this.extra.values()) t.visible = false;

    if (rows.length === 0) {
      const empty = this.lineFor('empty');
      empty.visible = true;
      empty.text = 'No texts yet…';
      empty.tint = COLOR_DIM;
      empty.position.set(PANEL.x + 20, ROWS_TOP);
      return;
    }

    rows.forEach((text, i) => {
      const row = rowRect(i);
      this.g.roundRect(row.x, row.y, row.w, row.h, 8).fill(COLOR_ROW);

      const arch = ARCHETYPES[text.archetype];
      const product = PRODUCTS[text.productId];
      const line1 = this.texts[i * 2];
      const line2 = this.texts[i * 2 + 1];

      line1.visible = true;
      line1.tint = COLOR_TEXT;
      line1.text = `${arch.name}?   wants ${text.quantity}× ${product.name}`;
      line1.position.set(row.x + 14, row.y + 12);

      line2.visible = true;
      line2.tint = COLOR_DIM;
      const slotLabel =
        text.slotIndex === null ? 'unscheduled' : `slot ${formatClock(EVENING_SLOTS[text.slotIndex])}`;
      line2.text = `texted ${formatClock(text.arrivedMinute)}   ·   ${slotLabel}`;
      line2.position.set(row.x + 14, row.y + 44);

      // Three evening-slot buttons; the assigned one lights up.
      for (let k = 0; k < EVENING_SLOTS.length; k++) {
        const sr = slotRect(row, k);
        const on = text.slotIndex === k;
        this.g.roundRect(sr.x, sr.y, sr.w, sr.h, 6).fill(on ? COLOR_SLOT_ON : COLOR_SLOT);
        const lbl = this.lineFor(`btn-${i}-${k}`);
        lbl.visible = true;
        lbl.tint = COLOR_TEXT;
        lbl.text = formatClock(EVENING_SLOTS[k]);
        lbl.position.set(sr.x + 8, sr.y + 9);
      }
    });
  }

  /** True if a logical point is anywhere on the (always-visible) phone panel. */
  containsPoint(lx: number, ly: number): boolean {
    return hitRect(PANEL, lx, ly);
  }

  /** Map a logical-space click to a scheduling intent, or null. */
  hitTest(state: GameState, lx: number, ly: number): SellingIntent | null {
    const rows = this.rows(state);
    for (let i = 0; i < rows.length; i++) {
      const row = rowRect(i);
      for (let k = 0; k < EVENING_SLOTS.length; k++) {
        if (hitRect(slotRect(row, k), lx, ly)) {
          return { kind: 'schedule', textId: rows[i].id, slotIndex: k };
        }
      }
    }
    return null;
  }

  // --- small helpers for the button/empty labels (kept in a keyed pool) ---
  private readonly extra = new Map<string, Text>();
  private lineFor(key: string): Text {
    let t = this.extra.get(key);
    if (!t) {
      t = this.makeLine();
      this.extra.set(key, t);
    }
    return t;
  }
  private makeLine(): Text {
    const t = new Text({ text: '', style: { fill: COLOR_TEXT, fontSize: 20, fontFamily: 'monospace' } });
    this.root.addChild(t);
    return t;
  }
}
