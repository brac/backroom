/**
 * Dev panel: a small cluster of cheat buttons that short-circuit the clock so the
 * grow → harvest → sell spiral can be exercised on demand. NOT a player verb (it has
 * no place in the shipping loop) — it lives in ui/ as a dumb projection like the rest,
 * emitting an intent the app layer applies. Bottom-left, out of the iso grid's way.
 */
import { Container, Graphics, Text } from 'pixi.js';
import type { GameState } from '../state/gameState';
import { hitRect, type Rect } from './format';

export type DevIntent =
  | { kind: 'completeGrowth' }
  | { kind: 'setTimeScale'; scale: number };

/** Selectable wall-time multipliers for the fast-forward buttons. */
export const DEV_TIME_SCALES = [1, 2, 4] as const;

const COMPLETE: Rect = { x: 24, y: 962, w: 300, h: 48 };
const SPEED_TOP = 1018;
const SPEED_H = 44;
const SPEED_W = 84;
const SPEED_GAP = 12;
const SPEED_LABEL_W = 78; // room for the "Speed" caption left of the buttons

const COLOR_BG = 0x3a2a40;
const COLOR_EDGE = 0x8a5cff;
const COLOR_TEXT = 0xe9d8ff;
const COLOR_SPEED = 0x2f2a3a;
const COLOR_SPEED_ON = 0x8a5cff;
const COLOR_DIM = 0x9a8ab0;

function speedRect(i: number): Rect {
  return { x: COMPLETE.x + SPEED_LABEL_W + i * (SPEED_W + SPEED_GAP), y: SPEED_TOP, w: SPEED_W, h: SPEED_H };
}

export class DevPanel {
  readonly root: Container;
  private readonly g: Graphics;
  private readonly speedLabels: Text[] = [];

  constructor() {
    this.root = new Container();
    this.g = new Graphics();
    this.root.addChild(this.g);

    const complete = new Text({
      text: '⚙ DEV: Complete growth',
      style: { fill: COLOR_TEXT, fontSize: 22, fontFamily: 'monospace', fontWeight: 'bold' },
    });
    complete.position.set(COMPLETE.x + 16, COMPLETE.y + 12);
    this.root.addChild(complete);

    const speedCaption = new Text({
      text: 'Speed',
      style: { fill: COLOR_DIM, fontSize: 20, fontFamily: 'monospace' },
    });
    speedCaption.position.set(COMPLETE.x, SPEED_TOP + 11);
    this.root.addChild(speedCaption);

    DEV_TIME_SCALES.forEach((scale, i) => {
      const r = speedRect(i);
      const lbl = new Text({
        text: `${scale}×`,
        style: { fill: COLOR_TEXT, fontSize: 22, fontFamily: 'monospace', fontWeight: 'bold' },
      });
      lbl.position.set(r.x + r.w / 2 - 16, r.y + 10);
      this.speedLabels.push(lbl);
      this.root.addChild(lbl);
    });
  }

  /** Redraw button fills; the active speed button is lit. */
  sync(state: GameState): void {
    this.g.clear();
    this.g.roundRect(COMPLETE.x, COMPLETE.y, COMPLETE.w, COMPLETE.h, 8).fill(COLOR_BG).stroke({ color: COLOR_EDGE, width: 2 });

    DEV_TIME_SCALES.forEach((scale, i) => {
      const r = speedRect(i);
      const on = state.interaction.devTimeScale === scale;
      this.g.roundRect(r.x, r.y, r.w, r.h, 8).fill(on ? COLOR_SPEED_ON : COLOR_SPEED).stroke({ color: COLOR_EDGE, width: 2 });
      this.speedLabels[i].tint = on ? 0xffffff : COLOR_DIM;
    });
  }

  /** True if a logical point lands on the dev panel (so the click never leaks to the grid). */
  containsPoint(lx: number, ly: number): boolean {
    if (hitRect(COMPLETE, lx, ly)) return true;
    return DEV_TIME_SCALES.some((_, i) => hitRect(speedRect(i), lx, ly));
  }

  /** Map a logical-space click to a dev intent, or null. */
  hitTest(lx: number, ly: number): DevIntent | null {
    if (hitRect(COMPLETE, lx, ly)) return { kind: 'completeGrowth' };
    for (let i = 0; i < DEV_TIME_SCALES.length; i++) {
      if (hitRect(speedRect(i), lx, ly)) return { kind: 'setTimeScale', scale: DEV_TIME_SCALES[i] };
    }
    return null;
  }
}
