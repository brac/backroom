/**
 * Minimal heads-up readout (CLAUDE.md §5: ui is dumb, a pure projection of GameState).
 * Phase-1 slice 1.1 just needs the player to see which product is armed and how many
 * plants exist. Lives in logical space so the letterbox scales it with the world.
 */
import { Container, Text } from 'pixi.js';
import type { GameState } from '../state/gameState';
import { PRODUCTS } from '../data/products';
import { EQUIPMENT } from '../data/equipment';
import { GROW } from '../data/grow';

/** Minute-of-day → wall-clock HH:MM (24h wrap, so 27:00 reads as 03:00). */
function formatClock(minuteOfDay: number): string {
  const h = Math.floor(minuteOfDay / 60) % 24;
  const m = minuteOfDay % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export class Hud {
  readonly root: Container;
  private readonly clock: Text;
  private readonly line: Text;

  constructor() {
    this.root = new Container();
    this.clock = new Text({
      text: '',
      style: { fill: 0xffe08a, fontSize: 28, fontFamily: 'monospace' },
    });
    this.clock.x = 24;
    this.clock.y = 24;
    this.root.addChild(this.clock);

    this.line = new Text({
      text: '',
      style: { fill: 0xe6e6e6, fontSize: 24, fontFamily: 'monospace' },
    });
    this.line.x = 24;
    this.line.y = 60;
    this.root.addChild(this.line);
  }

  sync(state: GameState): void {
    const { day, minuteOfDay, phase, collapsed } = state.time;
    const status = collapsed ? '— COLLAPSED (press S to sleep)' : phase.toUpperCase();
    const stored = state.storage.reduce((sum, s) => sum + s.quantity, 0);
    const ready = state.plants.some((p) => p.maturity >= GROW.harvestReady);
    const cue = ready ? '   ★ HARVEST READY — click the plant' : '';
    this.clock.text = `Day ${day}   ${formatClock(minuteOfDay)}   ${status}   Storage: ${stored}${cue}`;

    const tool = state.build.tool;
    const armed =
      tool.kind === 'plant'
        ? PRODUCTS[state.build.selectedProductId].name
        : `${EQUIPMENT[tool.equipmentId].name} (equip)`;
    const aoe = state.interaction.debugAoe ? 'on' : 'off';
    const watering = state.minigame ? '   WATERING — release in the green zone' : '';
    this.line.text = `Armed: ${armed}   Plants: ${state.plants.length}   [1]Green [2]Blue [3]Light [4]Fan [5]Water  [S]Sleep  [D]AoE:${aoe}${watering}`;
  }
}
