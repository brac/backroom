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
import { PACK_STATION } from '../data/packing';
import { STASHES } from '../data/stash';
import { GROW } from '../data/grow';
import { raidChance } from '../sim/heat';
import { formatClock } from './format';

/** Raid-risk readout color: green when safe, ramping yellow → orange → red with the odds. */
function riskColor(chance: number): number {
  if (chance <= 0) return 0x6ab04c;
  if (chance < 0.3) return 0xffe08a;
  if (chance < 0.6) return 0xff9f43;
  return 0xff5252;
}

export class Hud {
  readonly root: Container;
  private readonly clock: Text;
  private readonly line: Text;
  private readonly risk: Text;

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

    // Raid-risk telegraph (own row so it can be colored by severity).
    this.risk = new Text({
      text: '',
      style: { fill: 0xffffff, fontSize: 24, fontFamily: 'monospace', fontWeight: 'bold' },
    });
    this.risk.x = 24;
    this.risk.y = 92;
    this.root.addChild(this.risk);
  }

  sync(state: GameState): void {
    const { day, minuteOfDay, phase, collapsed } = state.time;
    const status = collapsed ? '— COLLAPSED (press S to sleep)' : phase.toUpperCase();
    const raw = state.storage.reduce((sum, s) => (s.packed ? sum : sum + s.quantity), 0);
    const packed = state.storage.reduce((sum, s) => (s.packed ? sum + s.quantity : sum), 0);
    const ready = state.plants.some((p) => p.maturity >= GROW.harvestReady);
    const cue = ready ? '   ★ HARVEST READY — click the plant' : '';
    // Morning-after raid report (this day only).
    const raid =
      state.lastRaid && state.lastRaid.day === day
        ? state.lastRaid.seizedUnits > 0
          ? `   🚨 RAIDED: -${state.lastRaid.seizedUnits} units (${state.lastRaid.protectedUnits} stashed safe)`
          : `   🚨 RAIDED (nothing taken, ${state.lastRaid.protectedUnits} stashed safe)`
        : '';
    this.clock.text =
      `Day ${day}   ${formatClock(minuteOfDay)}   ${status}   ` +
      `Coins: ${state.coins}   Heat: ${state.heat}   Raw: ${raw}   Packed: ${packed}${cue}${raid}`;

    // Raid-risk telegraph — turns heat into a legible "push or ditch" gamble.
    const chance = raidChance(state.heat);
    const pct = Math.round(chance * 100);
    this.risk.text = chance <= 0 ? `Raid risk: 0% (safe)` : `Raid risk: ${pct}%  — sleep to settle the night`;
    this.risk.tint = riskColor(chance);

    const tool = state.build.tool;
    const armed =
      tool.kind === 'plant'
        ? `${PRODUCTS[state.build.selectedProductId].name} ($${PLANT_STATION.cost})`
        : tool.kind === 'packStation'
          ? `${PACK_STATION.name} ($${PACK_STATION.cost})`
          : tool.kind === 'stash'
            ? `${STASHES[tool.stashId].name} ($${STASHES[tool.stashId].cost})`
            : `${EQUIPMENT[tool.equipmentId].name} ($${EQUIPMENT[tool.equipmentId].cost})`;
    const watering = state.minigame ? '   WATERING — release in the green zone' : '';
    const grid = state.interaction.debugGrid ? 'on' : 'off';
    const aoe = state.interaction.debugAoe ? 'on' : 'off';
    const pot = PLANT_STATION.cost;
    this.line.text =
      `Armed: ${armed}   Plants: ${state.plants.length}   ` +
      `[1]Green $${pot} [2]Blue $${pot} [3]Light $${EQUIPMENT.light.cost} [4]Fan $${EQUIPMENT.fan.cost} [5]Water $${EQUIPMENT.water.cost} [6]Nutrients $${EQUIPMENT.nutrients.cost} [7]Table $${PACK_STATION.cost} [8]Drawer $${STASHES.drawer.cost} [9]Floorboard $${STASHES.floorboard.cost}  [S]Sleep  [P]Phone  [G]Grid:${grid}  [A]AoE:${aoe}${watering}`;
  }
}
