/**
 * The packing modal (PHASE_2_PLAN slice 2.3). A dumb projection of `state.packing` plus
 * the raw/packed storage counts: a raw bin to grab from, a box to drop into, and the
 * grabbed unit drawn at the pointer mid-drag. Fixed geometry so hitTest reproduces the
 * drawn rects; the app loop routes pointer events here and mutates state via sim/packing.
 */
import { Container, Graphics, Text } from 'pixi.js';
import type { GameState } from '../state/gameState';
import { PRODUCTS } from '../data/products';
import { hitRect, type Rect } from './format';

const PANEL: Rect = { x: 560, y: 300, w: 800, h: 480 };
const CLOSE: Rect = { x: PANEL.x + PANEL.w - 58, y: PANEL.y + 18, w: 40, h: 40 };
const GRAB: Rect = { x: PANEL.x + 50, y: PANEL.y + 120, w: 300, h: 300 };
const BOX: Rect = { x: PANEL.x + PANEL.w - 350, y: PANEL.y + 120, w: 300, h: 300 };

const COLOR_PANEL = 0x1b1d24;
const COLOR_EDGE = 0x4a4e5c;
const COLOR_TEXT = 0xe6e6e6;
const COLOR_DIM = 0x9aa0a6;
const COLOR_BIN = 0x23262f;
const COLOR_BOX = 0x202a22;
const COLOR_BOX_ON = 0x2f4a30; // box lights when holding
const COLOR_BOX_POP = 0x4caf50; // box flashes on a successful drop
const COLOR_FLOURISH = 0xffd166;
const COLOR_PLANT_EDGE = 0x1b1d24;
const CHIP = 22;

const POP_MS = 200; // box pulse on a pack
const FLOURISH_MS = 1100; // "all packed" celebration when the pile clears

export class PackingPanel {
  readonly root: Container;
  private readonly g: Graphics;
  private readonly title: Text;
  private readonly hint: Text;
  private readonly rawLabel: Text;
  private readonly boxLabel: Text;
  private readonly closeX: Text;
  private readonly flourish: Text;

  // Presentation-only juice state (view-local; not GameState).
  private popT = 0; // box-pulse timer after a pack
  private flourishT = 0; // "all packed" celebration timer
  private prevPacked = 0; // last seen session.packedThisSession (to detect a new pack)
  private prevRaw = -1; // last seen raw count (to detect the pile clearing)

  constructor() {
    this.root = new Container();
    this.root.visible = false;
    this.g = new Graphics();
    this.root.addChild(this.g);
    this.title = this.mk(30, true, COLOR_TEXT);
    this.hint = this.mk(20, false, COLOR_DIM);
    this.rawLabel = this.mk(24, true, COLOR_TEXT);
    this.boxLabel = this.mk(24, true, COLOR_TEXT);
    this.closeX = this.mk(26, true, COLOR_TEXT);
    this.flourish = this.mk(40, true, COLOR_FLOURISH);
    this.flourish.anchor.set(0.5);
  }

  /** Decay the juice timers on render time (presentation-only; no state touched). */
  update(dtMs: number): void {
    this.popT = Math.max(0, this.popT - dtMs);
    this.flourishT = Math.max(0, this.flourishT - dtMs);
  }

  /** Raw (unpacked) units in storage, and the product of the next one to be packed. */
  private rawState(state: GameState): { count: number; nextColor: number } {
    let count = 0;
    let nextColor = COLOR_DIM;
    let found = false;
    for (const s of state.storage) {
      if (s.packed) continue;
      count += s.quantity;
      if (!found && s.quantity > 0) {
        nextColor = PRODUCTS[s.productId].color;
        found = true;
      }
    }
    return { count, nextColor };
  }

  sync(state: GameState): void {
    const session = state.packing;
    this.root.visible = session !== null;
    if (!session) {
      this.prevPacked = 0;
      this.prevRaw = -1;
      this.flourish.visible = false;
      return;
    }

    const { count: raw, nextColor } = this.rawState(state);
    const holding = session.holding;

    // Juice triggers: a fresh pack pulses the box; clearing the pile fires the flourish.
    if (session.packedThisSession > this.prevPacked) this.popT = POP_MS;
    this.prevPacked = session.packedThisSession;
    if (raw === 0 && this.prevRaw > 0) this.flourishT = FLOURISH_MS;
    this.prevRaw = raw;
    const pop = this.popT / POP_MS;

    this.g.clear();
    this.g.roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12).fill(COLOR_PANEL).stroke({ color: COLOR_EDGE, width: 2 });

    this.title.text = 'PACKING';
    this.title.position.set(PANEL.x + 30, PANEL.y + 22);
    this.hint.text = 'Drag a Raw unit into the Box   ·   [Esc] close';
    this.hint.position.set(PANEL.x + 30, PANEL.y + PANEL.h - 40);

    // Close button.
    this.g.roundRect(CLOSE.x, CLOSE.y, CLOSE.w, CLOSE.h, 6).fill(COLOR_BIN).stroke({ color: COLOR_EDGE, width: 2 });
    this.closeX.text = '✕';
    this.closeX.position.set(CLOSE.x + 11, CLOSE.y + 6);

    // Raw bin (grab source).
    this.g.roundRect(GRAB.x, GRAB.y, GRAB.w, GRAB.h, 10).fill(COLOR_BIN).stroke({ color: COLOR_EDGE, width: 2 });
    this.rawLabel.text = `RAW: ${raw}`;
    this.rawLabel.position.set(GRAB.x, GRAB.y - 34);
    this.drawPile(state, raw);

    // Box (drop target) — lights up while holding and pulses bigger/brighter on a pack.
    const grow = pop * 8;
    const boxColor = pop > 0 ? COLOR_BOX_POP : holding ? COLOR_BOX_ON : COLOR_BOX;
    this.g
      .roundRect(BOX.x - grow, BOX.y - grow, BOX.w + grow * 2, BOX.h + grow * 2, 10)
      .fill(boxColor)
      .stroke({ color: pop > 0 ? COLOR_FLOURISH : COLOR_EDGE, width: 2 + pop * 4 });
    this.boxLabel.text = `PACKED +${session.packedThisSession}`;
    this.boxLabel.position.set(BOX.x, BOX.y - 34);
    this.boxLabel.scale.set(1 + pop * 0.25);

    // Pile-cleared flourish, fading out over FLOURISH_MS.
    this.flourish.visible = this.flourishT > 0;
    if (this.flourishT > 0) {
      this.flourish.text = 'ALL PACKED ✓';
      this.flourish.alpha = this.flourishT / FLOURISH_MS;
      this.flourish.position.set(BOX.x + BOX.w / 2, BOX.y + BOX.h / 2);
    }

    // The grabbed unit follows the pointer.
    if (holding && state.interaction.pointer) {
      const { x, y } = state.interaction.pointer;
      this.g.roundRect(x - CHIP / 2, y - CHIP / 2, CHIP, CHIP, 5).fill(nextColor).stroke({ color: COLOR_PLANT_EDGE, width: 2 });
    }
  }

  /** A small grid of chips inside the raw bin, one per raw unit (capped), colored by product. */
  private drawPile(state: GameState, raw: number): void {
    if (raw === 0) return;
    const colors: number[] = [];
    for (const s of state.storage) {
      if (s.packed) continue;
      for (let i = 0; i < s.quantity; i++) colors.push(PRODUCTS[s.productId].color);
    }
    const cols = 5;
    const pad = 18;
    const cap = Math.min(colors.length, 20);
    for (let i = 0; i < cap; i++) {
      const cx = GRAB.x + pad + (i % cols) * (CHIP + 12);
      const cy = GRAB.y + pad + Math.floor(i / cols) * (CHIP + 12);
      this.g.roundRect(cx, cy, CHIP, CHIP, 5).fill(colors[i]).stroke({ color: COLOR_PLANT_EDGE, width: 2 });
    }
  }

  /** True if a logical point is anywhere on the modal (so clicks never leak to the grid). */
  containsPoint(lx: number, ly: number): boolean {
    return hitRect(PANEL, lx, ly);
  }

  hitClose(lx: number, ly: number): boolean {
    return hitRect(CLOSE, lx, ly);
  }
  hitGrab(lx: number, ly: number): boolean {
    return hitRect(GRAB, lx, ly);
  }
  hitBox(lx: number, ly: number): boolean {
    return hitRect(BOX, lx, ly);
  }

  private mk(fontSize: number, bold: boolean, fill: number): Text {
    const t = new Text({
      text: '',
      style: { fill, fontSize, fontFamily: 'monospace', fontWeight: bold ? 'bold' : 'normal' },
    });
    this.root.addChild(t);
    return t;
  }
}
