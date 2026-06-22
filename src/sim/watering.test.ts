import { describe, it, expect } from 'vitest';
import { createGameState } from '../state/gameState';
import { plantAt, placeEquipment } from '../input/build';
import { stepSim } from './step';
import { growPlants } from './grow';
import { startWatering, stepWatering, releaseWatering } from './watering';
import { WATERING } from '../data/minigames';
import { TIME } from '../data/time';

/** A fresh state with one Green plant already stressed past the watering trigger. */
function withThirstyPlant() {
  const s = createGameState(1);
  plantAt(s, 2, 2);
  growPlants(s, 0); // initialize env-derived flags
  s.plants[0].stress = WATERING.stressTrigger + 0.1;
  s.plants[0].needsWater = true;
  return s;
}

/** Run the open gauge forward to (just past) a target fill via whole sim ticks. */
function fillTo(s: ReturnType<typeof createGameState>, target: number) {
  let guard = 0;
  while (s.minigame && s.minigame.gauge < target && guard < 100000) {
    stepWatering(s);
    guard++;
  }
}

describe('sim/watering — the watering minigame (slice 1.5)', () => {
  it('triggers a ping when stress crosses the threshold (and not auto-watered)', () => {
    const s = createGameState(1);
    plantAt(s, 2, 2);
    growPlants(s, WATERING.stressTrigger / 0.004 + 1); // grow past the trigger (Green baseStress)
    expect(s.plants[0].stress).toBeGreaterThanOrEqual(WATERING.stressTrigger);
    expect(s.plants[0].needsWater).toBe(true);
  });

  it('a water source suppresses the ping entirely (skip-by-building)', () => {
    const s = createGameState(1);
    plantAt(s, 2, 2);
    placeEquipment(s, 'water', 2, 2); // stacked on the plant's tile (per-square)
    growPlants(s, 100000); // would massively over-stress an exposed plant
    expect(s.plants[0].stress).toBe(0);
    expect(s.plants[0].needsWater).toBe(false);
  });

  it('only opens on a plant that is actually pinging', () => {
    const s = createGameState(1);
    plantAt(s, 2, 2); // fresh, not thirsty
    expect(startWatering(s, s.plants[0].id)).toBe(false);
    expect(s.minigame).toBeNull();
  });

  it('opens one gauge at a time and the gauge rises while held', () => {
    const s = withThirstyPlant();
    expect(startWatering(s, s.plants[0].id)).toBe(true);
    expect(s.minigame).not.toBeNull();
    expect(startWatering(s, s.plants[0].id)).toBe(false); // already open

    const before = s.minigame!.gauge;
    stepWatering(s);
    expect(s.minigame!.gauge).toBeGreaterThan(before);
  });

  it('a good fill (release in the green zone) relieves stress and nudges quality', () => {
    const s = withThirstyPlant();
    const stress0 = s.plants[0].stress;
    const quality0 = s.plants[0].quality;
    startWatering(s, s.plants[0].id);
    fillTo(s, WATERING.greenZone.lo + 0.01); // land inside the zone

    releaseWatering(s);
    expect(s.minigame).toBeNull();
    expect(s.plants[0].stress).toBeCloseTo(Math.max(0, stress0 - WATERING.stressRelief), 6);
    expect(s.plants[0].quality).toBeGreaterThan(quality0);
    expect(s.plants[0].needsWater).toBe(false);
  });

  it('overflow (held too long) tops out and adds stress', () => {
    const s = withThirstyPlant();
    const stress0 = s.plants[0].stress;
    startWatering(s, s.plants[0].id);
    fillTo(s, 1); // run it all the way — auto-commits as overflow

    expect(s.minigame).toBeNull(); // auto-released at the top
    expect(s.plants[0].stress).toBeGreaterThan(stress0);
  });

  it('under-water (release below the zone) has no effect but time still passed', () => {
    const s = withThirstyPlant();
    const stress0 = s.plants[0].stress;
    startWatering(s, s.plants[0].id);
    stepWatering(s); // barely any fill, well below lo
    expect(s.minigame!.gauge).toBeLessThan(WATERING.greenZone.lo);

    releaseWatering(s);
    expect(s.plants[0].stress).toBe(stress0);
  });

  it('the clock keeps running while the gauge is open (no pause)', () => {
    const s = withThirstyPlant();
    startWatering(s, s.plants[0].id);
    const minute0 = s.time.minuteOfDay;
    for (let i = 0; i < TIME.ticksPerMinute * 5; i++) stepSim(s);
    expect(s.time.minuteOfDay).toBe(minute0 + 5); // 5 in-world minutes burned mid-minigame
  });

  it('is deterministic and draws no randomness', () => {
    const a = withThirstyPlant();
    const b = withThirstyPlant();
    const rngBefore = a.rng.state;
    startWatering(a, a.plants[0].id);
    startWatering(b, b.plants[0].id);
    for (let i = 0; i < 50; i++) {
      stepWatering(a);
      stepWatering(b);
    }
    expect(a.minigame?.gauge).toBe(b.minigame?.gauge);
    expect(a.rng.state).toBe(rngBefore);
  });
});
