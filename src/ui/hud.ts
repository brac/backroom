/**
 * Minimal heads-up readout (CLAUDE.md §5: ui is dumb, a pure projection of GameState).
 * Phase-1 slice 1.1 just needs the player to see which product is armed and how many
 * plants exist. Lives in logical space so the letterbox scales it with the world.
 */
import { Container, Text } from 'pixi.js';
import type { GameState } from '../state/gameState';
import { PRODUCTS } from '../data/products';

export class Hud {
  readonly root: Container;
  private readonly line: Text;

  constructor() {
    this.root = new Container();
    this.line = new Text({
      text: '',
      style: { fill: 0xe6e6e6, fontSize: 24, fontFamily: 'monospace' },
    });
    this.line.x = 24;
    this.line.y = 24;
    this.root.addChild(this.line);
  }

  sync(state: GameState): void {
    const armed = PRODUCTS[state.build.selectedProductId];
    this.line.text = `Armed: ${armed.name}   Plants: ${state.plants.length}   [1] Green  [2] Blue  ·  click an empty tile to plant`;
  }
}
