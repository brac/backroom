/**
 * The harvest reveal — the dopamine moment (CLAUDE.md §4, PHASE_1_PLAN §1.6). Pure juice:
 * a full-screen rarity flash plus a big number/tier pop that scales in and floats up while
 * fading. It holds no game state — it's fired by a HarvestOutcome event and animates on
 * render time (presentation only; it never touches the sim). No audio until Phase 4.
 */
import { Container, Graphics, Text } from 'pixi.js';
import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from '../data/design';
import { PRODUCTS } from '../data/products';
import type { HarvestOutcome } from '../sim/harvest';

/** Total reveal duration (ms). */
const DURATION = 1400;

export class HarvestReveal {
  readonly root: Container;
  private readonly flash: Graphics;
  private readonly amount: Text;
  private readonly tierLabel: Text;
  private elapsed = DURATION; // start finished (hidden)
  private flashColor = 0xffffff;

  constructor() {
    this.root = new Container();
    this.root.eventMode = 'none'; // never intercepts clicks

    this.flash = new Graphics();
    this.root.addChild(this.flash);

    this.amount = new Text({
      text: '',
      style: { fill: 0xffffff, fontSize: 140, fontFamily: 'monospace', fontWeight: 'bold' },
    });
    this.amount.anchor.set(0.5);
    this.root.addChild(this.amount);

    this.tierLabel = new Text({
      text: '',
      style: { fill: 0xffffff, fontSize: 56, fontFamily: 'monospace', fontWeight: 'bold' },
    });
    this.tierLabel.anchor.set(0.5);
    this.root.addChild(this.tierLabel);

    this.root.visible = false;
  }

  /** Fire the reveal for a harvest outcome. */
  trigger(outcome: HarvestOutcome): void {
    const product = PRODUCTS[outcome.productId];
    this.amount.text = `+${outcome.quantity} ${product.name}`;
    this.tierLabel.text = outcome.tier.name.toUpperCase();
    this.amount.tint = outcome.tier.color;
    this.tierLabel.tint = outcome.tier.color;
    this.flashColor = outcome.tier.color;
    this.elapsed = 0;
    this.root.visible = true;
  }

  /** Advance the animation by render dt (ms). Cheap no-op once finished. */
  update(dtMs: number): void {
    if (this.elapsed >= DURATION) {
      if (this.root.visible) this.root.visible = false;
      return;
    }
    this.elapsed += dtMs;
    const t = Math.min(this.elapsed / DURATION, 1); // 0..1 progress

    const cx = LOGICAL_WIDTH / 2;
    const cy = LOGICAL_HEIGHT / 2;

    // Full-screen flash: bright at the start, fades out fast.
    const flashAlpha = 0.5 * (1 - t) * (1 - t);
    this.flash.clear();
    this.flash.rect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT).fill({ color: this.flashColor, alpha: flashAlpha });

    // Number pops in (overshoot), then floats up while fading.
    const pop = t < 0.2 ? this.easeOutBack(t / 0.2) : 1;
    const rise = t * 90;
    const textAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;

    this.amount.scale.set(pop);
    this.amount.position.set(cx, cy - rise);
    this.amount.alpha = textAlpha;

    this.tierLabel.scale.set(pop);
    this.tierLabel.position.set(cx, cy + 90 - rise);
    this.tierLabel.alpha = textAlpha;
  }

  /** Overshoot ease for the pop. */
  private easeOutBack(x: number): number {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }
}
