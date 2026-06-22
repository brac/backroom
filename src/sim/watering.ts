/**
 * The watering minigame (MINIGAMES.md §1, PHASE_1_PLAN §1.5). "Fill to the line, don't
 * overflow": holding raises a gauge; releasing commits it. The minigame exists only while
 * the player holds — start on press, resolve on release — so the gauge is always rising
 * while open, and the timing skill is *when to let go*.
 *
 * Crucially, the gauge rises on the fixed sim tick at a per-in-world-minute rate, and the
 * day clock keeps advancing the whole time (the sim loop is never paused). So manual
 * watering genuinely eats the day — the cost of a layout that pings (skip it by building
 * a water source, which suppresses the trigger in sim/grow.ts). Pure, rng-free.
 */
import type { GameState } from '../state/gameState';
import { WATERING } from '../data/minigames';
import { MINUTES_PER_TICK } from './grow';

/** Open the watering gauge on a pinging plant. No-op if one is open or the plant isn't dry. */
export function startWatering(state: GameState, plantId: string): boolean {
  if (state.minigame) return false; // one minigame at a time
  const plant = state.plants.find((p) => p.id === plantId);
  if (!plant || !plant.needsWater) return false;
  state.minigame = { kind: 'watering', plantId, gauge: 0 };
  return true;
}

/** One fixed tick of the open gauge: rise, and auto-commit as overflow if it tops out. */
export function stepWatering(state: GameState): void {
  if (state.time.collapsed) return; // no in-world time passes at 3am
  const mg = state.minigame;
  if (!mg) return;
  mg.gauge += WATERING.fillRatePerMinute * MINUTES_PER_TICK;
  if (mg.gauge >= 1) {
    mg.gauge = 1;
    releaseWatering(state); // held too long → overflow
  }
}

/** Release the gauge and apply the result (good fill / overflow / under-water), then close. */
export function releaseWatering(state: GameState): void {
  const mg = state.minigame;
  if (!mg) return;
  const plant = state.plants.find((p) => p.id === mg.plantId);
  if (plant) {
    const { lo, hi } = WATERING.greenZone;
    if (mg.gauge >= lo && mg.gauge <= hi) {
      // Good fill: relieve stress, small quality nudge, clear the ping, extend the
      // tending streak (which raises the harvest ceiling — slice 1.6).
      plant.stress = Math.max(0, plant.stress - WATERING.stressRelief);
      plant.quality = Math.min(1, plant.quality + WATERING.qualityBonus);
      plant.needsWater = plant.stress >= WATERING.stressTrigger;
      plant.tendingStreak += 1;
    } else if (mg.gauge > hi) {
      // Overflow: over-watering adds stress and breaks the tending streak.
      plant.stress = Math.min(1, plant.stress + WATERING.overflowStressPenalty);
      plant.tendingStreak = 0;
    }
    // Under-water (< lo): no effect — but the real time spent is already gone.
  }
  state.minigame = null;
}
