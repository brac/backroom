/**
 * Minigame tunables (CLAUDE.md §5: tunables in data/, no magic numbers in logic).
 *
 * Phase 1 ships one tending minigame — Watering (MINIGAMES.md §1, PHASE_1_PLAN §1.5).
 * "Fill to the line, don't overflow": holding raises a gauge; release inside the green
 * zone for a good fill. The gauge rises in GAUGE units per in-world minute, so holding
 * burns real day-time while the clock keeps running — that is the cost of a lazy layout.
 * A plant in a water source's auto-water radius never pings, so the whole minigame is
 * skippable by building (the master rule). Pre-tuning placeholders.
 */

export interface WateringDef {
  /** Gauge units (0..1 scale) gained per in-world minute while held. The time cost. */
  fillRatePerMinute: number;
  /** Release inside [lo,hi] for a good fill; above hi overflows; below lo under-waters. */
  greenZone: { lo: number; hi: number };
  /** Stress at/above which an un-auto-watered plant pings for watering. */
  stressTrigger: number;
  /** Stress removed on a good fill. */
  stressRelief: number;
  /** Small quality nudge on a good fill (good tending banks a little quality). */
  qualityBonus: number;
  /** Stress added on an overflow (over-watering hurts). */
  overflowStressPenalty: number;
}

export const WATERING: WateringDef = {
  fillRatePerMinute: 0.06,
  greenZone: { lo: 0.7, hi: 0.88 },
  stressTrigger: 0.6,
  stressRelief: 0.5,
  qualityBonus: 0.02,
  overflowStressPenalty: 0.25,
};
