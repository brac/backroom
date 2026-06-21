/**
 * The ONE canonical isometric projection (CLAUDE.md §5: "Everything isometric goes
 * through it"). Pure functions over an IsoLayout so they are trivially unit-testable
 * and free of any Pixi/render dependency.
 *
 * Screen mapping (diamond tiles, tile center as the anchor):
 *   x = originX + (col - row) * tileWidth/2
 *   y = originY + (col + row) * tileHeight/2 - h * heightStep
 */
import type { IsoTile } from '../data/iso';

export interface IsoLayout {
  tile: IsoTile;
  /** Logical-space pixel where grid cell (0,0) center lands. */
  originX: number;
  originY: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface GridCell {
  col: number;
  row: number;
}

/** A relative grid displacement (e.g. a footprint or AoE tile, anchor-relative). */
export interface GridOffset {
  dcol: number;
  drow: number;
}

/** Translate a cell by an offset. Footprints/AoE shapes are offsets applied to an anchor. */
export function applyOffset(cell: GridCell, off: GridOffset): GridCell {
  return { col: cell.col + off.dcol, row: cell.row + off.drow };
}

/** Grid cell (+ elevation) → screen point at the tile's center. */
export function gridToScreen(col: number, row: number, h: number, layout: IsoLayout): ScreenPoint {
  const { tile, originX, originY } = layout;
  return {
    x: originX + (col - row) * (tile.width / 2),
    y: originY + (col + row) * (tile.height / 2) - h * tile.heightStep,
  };
}

/**
 * Screen point → the grid cell whose (floor-level) diamond contains it. Inverse of
 * gridToScreen at h=0. The diamond around a cell center maps to a unit square in
 * (col,row) space, so rounding the continuous solution picks the containing tile.
 */
export function screenToGrid(x: number, y: number, layout: IsoLayout): GridCell {
  const { tile, originX, originY } = layout;
  const a = (x - originX) / (tile.width / 2); // = col - row
  const b = (y - originY) / (tile.height / 2); // = col + row
  return {
    col: Math.round((a + b) / 2),
    row: Math.round((b - a) / 2),
  };
}

/**
 * Painter's-algorithm depth key (back-to-front draw order). Smaller = drawn first
 * (farther from the viewer / higher on screen).
 *
 * Primary: (row + col) — larger sums sit lower on screen, nearer the viewer.
 * Then:    elevation h  — taller stacks at the same footprint draw later.
 * Tie-break (documented per CLAUDE.md): larger col draws later, so at equal depth
 * the rightward tile paints over the leftward one.
 *
 * The weights assume the small single-room grids this game uses; they are not a
 * general-purpose spatial sort.
 */
export function depthKey(col: number, row: number, h: number): number {
  return (row + col) * 1000 + h * 100 + col;
}
