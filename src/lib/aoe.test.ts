import { describe, it, expect } from 'vitest';
import { radiusCells, coneCells, aoeCovers, type AoeShape } from './aoe';
import type { GridCell } from './iso';

const has = (cells: GridCell[], col: number, row: number): boolean =>
  cells.some((c) => c.col === col && c.row === row);

describe('lib/aoe — radius coverage', () => {
  it('radius 0 covers only the anchor', () => {
    const cells = radiusCells({ col: 2, row: 2 }, 0);
    expect(cells).toHaveLength(1);
    expect(has(cells, 2, 2)).toBe(true);
  });

  it('radius 1 is the 5-cell plus shape (diagonals excluded)', () => {
    const cells = radiusCells({ col: 2, row: 2 }, 1);
    expect(cells).toHaveLength(5);
    for (const [c, r] of [
      [2, 2],
      [1, 2],
      [3, 2],
      [2, 1],
      [2, 3],
    ]) {
      expect(has(cells, c, r)).toBe(true);
    }
    expect(has(cells, 1, 1)).toBe(false); // diagonal: dist² = 2 > 1
  });
});

describe('lib/aoe — cone coverage', () => {
  it('widens 1 → 3 tiles over a length-2 beam facing +row', () => {
    const cells = coneCells({ col: 2, row: 0 }, { dcol: 0, drow: 1 }, 2);
    expect(cells).toHaveLength(4);
    expect(has(cells, 2, 1)).toBe(true); // depth 1, straight ahead
    expect(has(cells, 1, 2)).toBe(true); // depth 2, lateral
    expect(has(cells, 2, 2)).toBe(true);
    expect(has(cells, 3, 2)).toBe(true);
    expect(has(cells, 2, 0)).toBe(false); // anchor itself is not in the beam
  });

  it('faces +col when pointed that way', () => {
    const cells = coneCells({ col: 0, row: 2 }, { dcol: 1, drow: 0 }, 2);
    expect(has(cells, 1, 2)).toBe(true);
    expect(has(cells, 2, 1)).toBe(true);
    expect(has(cells, 2, 3)).toBe(true);
  });
});

describe('lib/aoe — membership', () => {
  it('aoeCovers agrees with coveredCells', () => {
    const shape: AoeShape = { kind: 'radius', radius: 1 };
    expect(aoeCovers({ col: 2, row: 2 }, shape, { col: 2, row: 3 })).toBe(true);
    expect(aoeCovers({ col: 2, row: 2 }, shape, { col: 0, row: 0 })).toBe(false);
  });
});
