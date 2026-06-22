/**
 * Minimal heads-up readout (CLAUDE.md §5: ui is dumb, a pure projection of GameState).
 * Phase-1 slice 1.1 just needs the player to see which product is armed and how many
 * plants exist. Lives in logical space so the letterbox scales it with the world.
 */
import { Container, Text } from 'pixi.js';
import type { GameState } from '../state/gameState';
import { PRODUCTS } from '../data/products';
import { EQUIPMENT } from '../data/equipment';
import { PLANT_STATION } from '../data/stations';
import { GROW } from '../data/grow';
import { formatClock } from './format';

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
    this.clock.text =
      `Day ${day}   ${formatClock(minuteOfDay)}   ${status}   ` +
      `Coins: ${state.coins}   Heat: ${state.heat}   Storage: ${stored}${cue}`;

    const tool = state.build.tool;
    const armed =
      tool.kind === 'plant'
        ? `${PRODUCTS[state.build.selectedProductId].name} ($${PLANT_STATION.cost})`
        : `${EQUIPMENT[tool.equipmentId].name} ($${EQUIPMENT[tool.equipmentId].cost})`;
    const aoe = state.interaction.debugAoe ? 'on' : 'off';
    const watering = state.minigame ? '   WATERING — release in the green zone' : '';
    const pot = PLANT_STATION.cost;
    this.line.text =
      `Armed: ${armed}   Plants: ${state.plants.length}   ` +
      `[1]Green $${pot} [2]Blue $${pot} [3]Light $${EQUIPMENT.light.cost} [4]Fan $${EQUIPMENT.fan.cost} [5]Water $${EQUIPMENT.water.cost}  [S]Sleep  [D]AoE:${aoe}${watering}`;
  }
}
