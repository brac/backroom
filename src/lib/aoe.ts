/**
 * Pure area-of-effect coverage over the grid (PHASE_1_PLAN §1.4). Equipment projects an
 * AoE shape from its anchor; these functions answer "which cells does it cover?" with no
 * Pixi/state dependency, so they unit-test trivially. The grow system reads them to fuse
 * placement into outcomes (DATA_MODEL "Effective grow-rate").
 *
 * Two shapes in Phase 1:
 *   - radius: a Euclidean disc (the fan's calming reach), center included.
 *   - cone:   a triangle widening from the anchor in a facing direction (the light beam).
 */
import type { GridCell, GridOffset } from './iso';

export type AoeShape =
  | { kind: 'radius'; radius: number }
  | { kind: 'cone'; facing: GridOffset; length: number };

/** Cells within Euclidean `radius` of the anchor (anchor included). */
export function radiusCells(anchor: GridCell, radius: number): GridCell[] {
  const cells: GridCell[] = [];
  const r2 = radius * radius;
  for (let dcol = -radius; dcol <= radius; dcol++) {
    for (let drow = -radius; drow <= radius; drow++) {
      if (dcol * dcol + drow * drow <= r2) {
        cells.push({ col: anchor.col + dcol, row: anchor.row + drow });
      }
    }
  }
  return cells;
}

/**
 * A cone of `length` tiles widening from the anchor along `facing`. At depth k (1..length)
 * it spans 2k-1 tiles laterally: depth 1 → 1 tile straight ahead, depth 2 → 3 tiles, etc.
 * `facing` is a unit grid step; lateral spread is along its 90° rotation.
 */
export function coneCells(anchor: GridCell, facing: GridOffset, length: number): GridCell[] {
  const right: GridOffset = { dcol: -facing.drow, drow: facing.dcol };
  const cells: GridCell[] = [];
  for (let k = 1; k <= length; k++) {
    for (let w = -(k - 1); w <= k - 1; w++) {
      cells.push({
        col: anchor.col + facing.dcol * k + right.dcol * w,
        row: anchor.row + facing.drow * k + right.drow * w,
      });
    }
  }
  return cells;
}

/** All cells covered by a shape anchored at `anchor`. */
export function coveredCells(anchor: GridCell, shape: AoeShape): GridCell[] {
  return shape.kind === 'radius'
    ? radiusCells(anchor, shape.radius)
    : coneCells(anchor, shape.facing, shape.length);
}

/** True iff the shape anchored at `anchor` covers `cell`. */
export function aoeCovers(anchor: GridCell, shape: AoeShape, cell: GridCell): boolean {
  return coveredCells(anchor, shape).some((c) => c.col === cell.col && c.row === cell.row);
}
