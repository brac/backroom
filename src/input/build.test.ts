import { describe, it, expect } from 'vitest';
import { createGameState } from '../state/gameState';
import {
  armProduct,
  armEquipment,
  armPackStation,
  armStash,
  buildAt,
  canPlant,
  canPlaceEquipment,
  canPlacePackStation,
  canPlaceStash,
  placeEquipment,
  placePackStation,
  placeStash,
  plantAt,
} from './build';
import { DEFAULT_SEED, STARTING_COINS } from '../data/run';
import { PLANT_STATION } from '../data/stations';
import { EQUIPMENT } from '../data/equipment';
import { PACK_STATION } from '../data/packing';
import { STASHES } from '../data/stash';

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
    expect(slot.placementIds).toContain(placement!.id);
  });

  it('refuses a second plant on a tile that already has one', () => {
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
  it('places equipment, stacks it on the tile, and adds no plant', () => {
    const state = createGameState(DEFAULT_SEED);
    const placement = placeEquipment(state, 'light', 1, 1);

    expect(placement).not.toBeNull();
    expect(placement!.kind).toBe('equipment');
    expect(placement!.defId).toBe('light');
    expect(state.plants).toHaveLength(0);

    const slot = state.space.slots.find((s) => s.col === 1 && s.row === 1)!;
    expect(slot.placementIds).toContain(placement!.id);
  });

  it('boosters stack per-square: a plant + one of each booster share a tile', () => {
    const state = createGameState(DEFAULT_SEED);
    state.coins = 1000; // fund the full stack

    // Plant, then layer every booster onto the same tile — all succeed.
    expect(plantAt(state, 2, 2)).not.toBeNull();
    expect(placeEquipment(state, 'light', 2, 2)).not.toBeNull();
    expect(placeEquipment(state, 'fan', 2, 2)).not.toBeNull();
    expect(placeEquipment(state, 'water', 2, 2)).not.toBeNull();
    expect(placeEquipment(state, 'nutrients', 2, 2)).not.toBeNull();

    const slot = state.space.slots.find((s) => s.col === 2 && s.row === 2)!;
    expect(slot.placementIds).toHaveLength(5);

    // But the SAME booster cannot be doubled up on one tile.
    expect(canPlaceEquipment(state, 'light', 2, 2)).toBe(false);
    expect(placeEquipment(state, 'light', 2, 2)).toBeNull();
    // …and a second plant still can't share the tile.
    expect(canPlant(state, 2, 2)).toBe(false);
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

describe('build / pack station (slice 2.1)', () => {
  it('places a 2-tile table, occupying both tiles, and spends coins', () => {
    const state = createGameState(DEFAULT_SEED);
    const coins0 = state.coins;
    const placement = placePackStation(state, 1, 1);

    expect(placement).not.toBeNull();
    expect(placement!.kind).toBe('packStation');
    expect(placement!.footprint).toEqual([
      { col: 1, row: 1 },
      { col: 2, row: 1 },
    ]);
    expect(state.plants).toHaveLength(0);
    expect(state.coins).toBe(coins0 - PACK_STATION.cost);

    for (const cell of placement!.footprint) {
      const slot = state.space.slots.find((s) => s.col === cell.col && s.row === cell.row)!;
      expect(slot.placementIds).toContain(placement!.id);
    }
  });

  it('is solid: it cannot overlap a plant/booster, and they cannot overlap it', () => {
    const state = createGameState(DEFAULT_SEED);
    state.coins = 1000;

    // A plant on (2,1) blocks the table that would span (1,1)+(2,1).
    plantAt(state, 2, 1);
    expect(canPlacePackStation(state, 1, 1)).toBe(false);
    expect(placePackStation(state, 1, 1)).toBeNull();

    // A table on (0,3)+(1,3) blocks a plant and a booster on either of its tiles.
    expect(placePackStation(state, 0, 3)).not.toBeNull();
    expect(canPlant(state, 1, 3)).toBe(false);
    expect(plantAt(state, 1, 3)).toBeNull();
    expect(canPlaceEquipment(state, 'light', 0, 3)).toBe(false);
    expect(placeEquipment(state, 'light', 0, 3)).toBeNull();
  });

  it('refuses a table whose second tile is off-grid', () => {
    const state = createGameState(DEFAULT_SEED);
    // Anchor on the last column → the +col tile falls off the 5-wide grid.
    expect(canPlacePackStation(state, state.space.cols - 1, 0)).toBe(false);
    expect(placePackStation(state, state.space.cols - 1, 0)).toBeNull();
    expect(state.placements).toHaveLength(0);
  });

  it('buildAt dispatches the armed pack-table tool', () => {
    const state = createGameState(DEFAULT_SEED);
    armPackStation(state);
    const table = buildAt(state, 0, 0);
    expect(table!.kind).toBe('packStation');
    expect(state.plants).toHaveLength(0);
  });
});

describe('build / stash spots (slice H.2)', () => {
  it('places a stash, occupies its tile, spends coins, and is solid', () => {
    const state = createGameState(DEFAULT_SEED);
    const coins0 = state.coins;
    const stash = placeStash(state, 'drawer', 1, 1);

    expect(stash).not.toBeNull();
    expect(stash!.kind).toBe('stash');
    expect(stash!.defId).toBe('drawer');
    expect(state.coins).toBe(coins0 - STASHES.drawer.cost);

    const slot = state.space.slots.find((s) => s.col === 1 && s.row === 1)!;
    expect(slot.placementIds).toContain(stash!.id);

    // Solid: nothing else can share the tile, and it can't go on an occupied tile.
    expect(canPlant(state, 1, 1)).toBe(false);
    expect(canPlaceStash(state, 'floorboard', 1, 1)).toBe(false);
    plantAt(state, 3, 1);
    expect(canPlaceStash(state, 'drawer', 3, 1)).toBe(false);
  });

  it('buildAt dispatches the armed stash tool', () => {
    const state = createGameState(DEFAULT_SEED);
    armStash(state, 'floorboard');
    const stash = buildAt(state, 0, 0);
    expect(stash!.kind).toBe('stash');
    expect(stash!.defId).toBe('floorboard');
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
