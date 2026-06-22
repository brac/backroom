import { describe, it, expect } from 'vitest';
import { createGameState } from '../state/gameState';
import {
  armProduct,
  armEquipment,
  buildAt,
  canPlant,
  canPlaceEquipment,
  placeEquipment,
  plantAt,
} from './build';
import { DEFAULT_SEED, STARTING_COINS } from '../data/run';
import { PLANT_STATION } from '../data/stations';
import { EQUIPMENT } from '../data/equipment';

describe('build / planting', () => {
  it('plants the armed product, occupies the slot, and adds a fresh plant', () => {
    const state = createGameState(DEFAULT_SEED);
    armProduct(state, 'blue');

    const placement = plantAt(state, 2, 1);

    expect(placement).not.toBeNull();
    expect(state.placements).toHaveLength(1);
    expect(state.plants).toHaveLength(1);

    const plant = state.plants[0];
    expect(plant.productId).toBe('blue');
    expect(plant.slot).toEqual({ col: 2, row: 1 });
    expect(plant.maturity).toBe(0);
    expect(plant.health).toBe(1);

    const slot = state.space.slots.find((s) => s.col === 2 && s.row === 1)!;
    expect(slot.placementId).toBe(placement!.id);
  });

  it('refuses to plant on an occupied slot', () => {
    const state = createGameState(DEFAULT_SEED);
    plantAt(state, 0, 0);

    expect(canPlant(state, 0, 0)).toBe(false);
    expect(plantAt(state, 0, 0)).toBeNull();
    expect(state.plants).toHaveLength(1);
  });

  it('refuses to plant off-grid', () => {
    const state = createGameState(DEFAULT_SEED);

    expect(canPlant(state, -1, 0)).toBe(false);
    expect(plantAt(state, state.space.cols, 0)).toBeNull();
    expect(state.placements).toHaveLength(0);
  });

  it('defaults to Green and gives every entity a distinct id', () => {
    const state = createGameState(DEFAULT_SEED);
    expect(state.build.selectedProductId).toBe('green');

    const a = plantAt(state, 0, 0)!;
    const b = plantAt(state, 1, 0)!;
    expect(a.id).not.toBe(b.id);
    expect(state.plants[0].productId).toBe('green');
  });
});

describe('build / equipment placement', () => {
  it('places equipment, occupies the slot, and adds no plant', () => {
    const state = createGameState(DEFAULT_SEED);
    const placement = placeEquipment(state, 'light', 1, 1);

    expect(placement).not.toBeNull();
    expect(placement!.kind).toBe('equipment');
    expect(placement!.defId).toBe('light');
    expect(state.plants).toHaveLength(0);

    const slot = state.space.slots.find((s) => s.col === 1 && s.row === 1)!;
    expect(slot.placementId).toBe(placement!.id);
  });

  it('equipment and plants compete for the same floor (the tension)', () => {
    const state = createGameState(DEFAULT_SEED);
    placeEquipment(state, 'fan', 2, 2);

    // The slot is taken — a plant cannot go there, and vice versa.
    expect(canPlant(state, 2, 2)).toBe(false);
    expect(plantAt(state, 2, 2)).toBeNull();

    plantAt(state, 3, 2);
    expect(canPlaceEquipment(state, 'light', 3, 2)).toBe(false);
    expect(placeEquipment(state, 'light', 3, 2)).toBeNull();
  });

  it('buildAt dispatches on the armed tool', () => {
    const state = createGameState(DEFAULT_SEED);

    armEquipment(state, 'fan');
    const fan = buildAt(state, 0, 0);
    expect(fan!.kind).toBe('equipment');
    expect(state.plants).toHaveLength(0);

    armProduct(state, 'blue');
    const plant = buildAt(state, 1, 0);
    expect(plant!.kind).toBe('plantStation');
    expect(state.plants).toHaveLength(1);
    expect(state.plants[0].productId).toBe('blue');
  });
});

describe('build / reinvest economy (slice 1.8)', () => {
  it('planting and placing equipment spend coins', () => {
    const state = createGameState(DEFAULT_SEED);
    expect(state.coins).toBe(STARTING_COINS);

    plantAt(state, 0, 0);
    expect(state.coins).toBe(STARTING_COINS - PLANT_STATION.cost);

    placeEquipment(state, 'light', 2, 0);
    expect(state.coins).toBe(STARTING_COINS - PLANT_STATION.cost - EQUIPMENT.light.cost);
  });

  it('cannot build when broke — the click is refused and no coins go negative', () => {
    const state = createGameState(DEFAULT_SEED);
    state.coins = 5; // less than any cost

    expect(canPlant(state, 0, 0)).toBe(false);
    expect(plantAt(state, 0, 0)).toBeNull();
    expect(canPlaceEquipment(state, 'fan', 1, 1)).toBe(false);
    expect(placeEquipment(state, 'fan', 1, 1)).toBeNull();

    expect(state.coins).toBe(5);
    expect(state.placements).toHaveLength(0);
  });

  it('closes the spiral: earned coins buy more gear and another plant', () => {
    const state = createGameState(DEFAULT_SEED);
    state.coins = PLANT_STATION.cost; // exactly one plant's worth
    expect(plantAt(state, 0, 0)).not.toBeNull();
    expect(state.coins).toBe(0);

    // Broke now — can't plant again until a sale lands coins.
    expect(plantAt(state, 1, 0)).toBeNull();

    state.coins += 50; // a harvest sold (slice 1.7)
    armProduct(state, 'blue');
    expect(plantAt(state, 1, 0)).not.toBeNull(); // reinvest → plant again
    expect(state.plants).toHaveLength(2);
  });
});
