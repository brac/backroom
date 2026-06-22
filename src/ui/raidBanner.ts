/**
 * The raid banner (PHASE_2B_PLAN H.3) — the outcome juice for an overnight raid. A dumb
 * projection that watches `state.lastRaid`: when a new raid appears (a fresh morning), it
 * slides a red banner in, holds, and fades. Presentation only — it never touches the sim,
 * and the persistent HUD line remains the all-day reminder. No audio until Phase 4.
 */
import { Container, Graphics, Text } from 'pixi.js';
import type { GameState } from '../state/gameState';
import { LOGICAL_WIDTH } from '../data/design';

const DURATION = 2600;
const PANEL_W = 760;
const PANEL_H = 132;
const PANEL_X = (LOGICAL_WIDTH - PANEL_W) / 2;
const PANEL_Y = 150;

export class RaidBanner {
  readonly root: Container;
  private readonly title: Text;
  private readonly detail: Text;
  private elapsed = DURATION; // start finished (hidden)
  private shownDay = -1; // last raid day already announced

  constructor() {
    this.root = new Container();
    this.root.eventMode = 'none'; // never intercepts clicks

    const g = new Graphics();
    g.roundRect(PANEL_X, PANEL_Y, PANEL_W, PANEL_H, 14).fill(0x3a1414).stroke({ color: 0xff5252, width: 3 });
    this.root.addChild(g);

    this.title = new Text({
      text: '🚨 RAID',
      style: { fill: 0xff8a8a, fontSize: 52, fontFamily: 'monospace', fontWeight: 'bold' },
    });
    this.title.anchor.set(0.5);
    this.title.position.set(LOGICAL_WIDTH / 2, PANEL_Y + 44);
    this.root.addChild(this.title);

    this.detail = new Text({
      text: '',
      style: { fill: 0xffd9d9, fontSize: 28, fontFamily: 'monospace' },
    });
    this.detail.anchor.set(0.5);
    this.detail.position.set(LOGICAL_WIDTH / 2, PANEL_Y + 92);
    this.root.addChild(this.detail);

    this.root.visible = false;
  }

  /** Detect a fresh raid morning and fire the banner once. */
  sync(state: GameState): void {
    const raid = state.lastRaid;
    if (raid && raid.day !== this.shownDay) {
      this.shownDay = raid.day;
      const seized = raid.seizedUnits > 0 ? `-${raid.seizedUnits} units seized` : 'nothing taken';
      const safe = raid.protectedUnits > 0 ? `   ·   ${raid.protectedUnits} stashed safe` : '';
      this.detail.text = `${seized}${safe}`;
      this.elapsed = 0;
      this.root.visible = true;
    }
  }

  /** Animate on render time (slide in, hold, fade). Cheap no-op once finished. */
  update(dtMs: number): void {
    if (this.elapsed >= DURATION) {
      if (this.root.visible) this.root.visible = false;
      return;
    }
    this.elapsed += dtMs;
    const t = Math.min(this.elapsed / DURATION, 1);
    this.root.alpha = t < 0.1 ? t / 0.1 : t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
    this.root.y = t < 0.15 ? -30 * (1 - t / 0.15) : 0;
  }
}
