import { describe, it, expect } from 'vitest';
import { createGameState } from '../state/gameState';
import { armProduct, canPlant, plantAt } from './build';
import { DEFAULT_SEED } from '../data/run';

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
