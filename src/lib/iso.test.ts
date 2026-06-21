import { describe, it, expect } from 'vitest';
import { gridToScreen, screenToGrid, depthKey, type IsoLayout } from './iso';

const layout: IsoLayout = {
  tile: { width: 160, height: 80, heightStep: 40 },
  originX: 960,
  originY: 200,
};

describe('iso projection', () => {
  it('round-trips every tile center back to its cell', () => {
    for (let col = 0; col < 5; col++) {
      for (let row = 0; row < 4; row++) {
        const s = gridToScreen(col, row, 0, layout);
        expect(screenToGrid(s.x, s.y, layout)).toEqual({ col, row });
      }
    }
  });

  it('maps points near a center to that tile (within the diamond)', () => {
    const s = gridToScreen(2, 1, 0, layout);
    expect(screenToGrid(s.x + 12, s.y + 6, layout)).toEqual({ col: 2, row: 1 });
    expect(screenToGrid(s.x - 12, s.y - 6, layout)).toEqual({ col: 2, row: 1 });
  });

  it('raises screen Y by heightStep per elevation unit', () => {
    const flat = gridToScreen(1, 1, 0, layout);
    const high = gridToScreen(1, 1, 2, layout);
    expect(flat.y - high.y).toBe(2 * layout.tile.heightStep);
  });
});

describe('depthKey ordering', () => {
  it('orders farther tiles before nearer ones', () => {
    expect(depthKey(0, 0, 0)).toBeLessThan(depthKey(1, 1, 0));
    expect(depthKey(0, 1, 0)).toBeLessThan(depthKey(2, 1, 0));
  });

  it('stacks higher elevation later at the same footprint', () => {
    expect(depthKey(2, 2, 0)).toBeLessThan(depthKey(2, 2, 1));
  });

  it('breaks (row+col) ties by column (rightward paints on top)', () => {
    // (col=0,row=2) and (col=2,row=0) share depth sum 2.
    expect(depthKey(0, 2, 0)).toBeLessThan(depthKey(2, 0, 0));
  });
});
