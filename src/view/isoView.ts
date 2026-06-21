/**
 * Dumb iso view (CLAUDE.md §5): a clear-and-redraw projection of GameState. No game
 * logic — destroy it and rebuild from state with zero behavioral change.
 *
 * Two layers: the static floor (built once from the grid) and a thin overlay that is
 * re-synced each frame for hover/selection highlights.
 */
import { Container, Graphics } from 'pixi.js';
import type { GameState } from '../state/gameState';
import { gridToScreen, depthKey, type IsoLayout, type GridCell } from '../lib/iso';
import { PRODUCTS } from '../data/products';

const COLOR_TILE = 0x2c2f3a;
const COLOR_TILE_ALT = 0x33363f;
const COLOR_EDGE = 0x4a4e5c;
const COLOR_SELECT = 0xffd166;
const COLOR_HOVER = 0x6ee7ff;
const COLOR_POT = 0x3a3d48;
const COLOR_PLANT_EDGE = 0x1b1d24;

export class IsoView {
  readonly root: Container;
  private readonly floorLayer: Container;
  private readonly content: Graphics;
  private readonly overlay: Graphics;
  private readonly layout: IsoLayout;

  constructor(layout: IsoLayout) {
    this.layout = layout;
    this.root = new Container();
    this.floorLayer = new Container();
    this.content = new Graphics();
    this.overlay = new Graphics();
    // Floor (static) → content (plants/placements) → overlay (hover/selection highlights).
    this.root.addChild(this.floorLayer);
    this.root.addChild(this.content);
    this.root.addChild(this.overlay);
  }

  /** Build the static motel floor once, painted back-to-front by depth key. */
  buildFloor(state: GameState): void {
    this.floorLayer.removeChildren();
    const ordered = [...state.space.slots].sort(
      (a, b) => depthKey(a.col, a.row, 0) - depthKey(b.col, b.row, 0),
    );
    for (const slot of ordered) {
      const checker = (slot.col + slot.row) % 2 === 0 ? COLOR_TILE : COLOR_TILE_ALT;
      const g = new Graphics();
      g.poly(this.diamond(slot.col, slot.row)).fill(checker).stroke({ color: COLOR_EDGE, width: 1 });
      this.floorLayer.addChild(g);
    }
  }

  /** Re-project mutable state (plants + interaction). Cheap; safe to call every frame. */
  sync(state: GameState): void {
    this.drawContent(state);

    this.overlay.clear();
    const { selectedTile, hoverTile } = state.interaction;

    if (selectedTile && this.onGrid(state, selectedTile)) {
      this.overlay.poly(this.diamond(selectedTile.col, selectedTile.row)).stroke({
        color: COLOR_SELECT,
        width: 4,
      });
    }

    if (hoverTile && this.onGrid(state, hoverTile) && !sameCell(hoverTile, selectedTile)) {
      this.overlay.poly(this.diamond(hoverTile.col, hoverTile.row)).stroke({
        color: COLOR_HOVER,
        width: 2,
      });
    }
  }

  /**
   * Redraw plants back-to-front. A pot diamond marks the station; a colored blob raised
   * above it reads the product (Green vs Blue distinct per data/products.ts). Pure
   * projection — no state is mutated here.
   */
  private drawContent(state: GameState): void {
    this.content.clear();
    const ordered = [...state.plants].sort(
      (a, b) => depthKey(a.slot.col, a.slot.row, 0) - depthKey(b.slot.col, b.slot.row, 0),
    );
    for (const plant of ordered) {
      const product = PRODUCTS[plant.productId];
      const c = gridToScreen(plant.slot.col, plant.slot.row, 0, this.layout);
      this.content
        .poly(this.diamond(plant.slot.col, plant.slot.row, 0.5))
        .fill(COLOR_POT)
        .stroke({ color: COLOR_EDGE, width: 1 });
      this.content
        .circle(c.x, c.y - this.layout.tile.heightStep * 0.5, 14)
        .fill(product.color)
        .stroke({ color: COLOR_PLANT_EDGE, width: 2 });
    }
  }

  private onGrid(state: GameState, cell: GridCell): boolean {
    return (
      cell.col >= 0 && cell.col < state.space.cols && cell.row >= 0 && cell.row < state.space.rows
    );
  }

  /** Diamond polygon points (clockwise from top) for a tile, in logical space. */
  private diamond(col: number, row: number, scale = 1): number[] {
    const { tile } = this.layout;
    const c = gridToScreen(col, row, 0, this.layout);
    const hw = (tile.width / 2) * scale;
    const hh = (tile.height / 2) * scale;
    return [c.x, c.y - hh, c.x + hw, c.y, c.x, c.y + hh, c.x - hw, c.y];
  }
}

function sameCell(a: GridCell | null, b: GridCell | null): boolean {
  return !!a && !!b && a.col === b.col && a.row === b.row;
}
