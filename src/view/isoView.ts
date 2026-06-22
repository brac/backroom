/**
 * Dumb iso view (CLAUDE.md §5): a clear-and-redraw projection of GameState. No game
 * logic — destroy it and rebuild from state with zero behavioral change.
 *
 * Two layers: the static floor (built once from the grid) and a thin overlay that is
 * re-synced each frame for hover/selection highlights.
 */
import { Container, Graphics, Text } from 'pixi.js';
import type { GameState } from '../state/gameState';
import { gridToScreen, depthKey, type IsoLayout, type GridCell } from '../lib/iso';
import { PRODUCTS } from '../data/products';
import { GROW } from '../data/grow';
import { EQUIPMENT } from '../data/equipment';
import { PACK_STATION } from '../data/packing';
import { STASHES } from '../data/stash';
import { WATERING } from '../data/minigames';

/**
 * Screen offsets for each booster's chip, so a tile stacking several boosters (per-square
 * model) reads as a cluster around the plant blob rather than overlapping it.
 */
const CHIP_OFFSET: Record<string, { dx: number; dy: number }> = {
  light: { dx: 0, dy: -19 },
  fan: { dx: 18, dy: -3 },
  water: { dx: -18, dy: -3 },
  nutrients: { dx: 0, dy: 15 },
};

const COLOR_TILE = 0x2c2f3a;
const COLOR_TILE_ALT = 0x33363f;
const COLOR_EDGE = 0x4a4e5c;
const COLOR_SELECT = 0xffd166;
const COLOR_HOVER = 0x6ee7ff;
const COLOR_POT = 0x3a3d48;
const COLOR_PLANT_EDGE = 0x1b1d24;
/** Stress tint target: a dry, sickly brown the plant color drifts toward as stress rises. */
const COLOR_STRESS = 0x7a5230;
const COLOR_BAR_BG = 0x1b1d24;
const COLOR_MATURITY = 0x9be870;
const COLOR_READY = 0xffd166;
const COLOR_WATER = 0x4aa3ff;
const COLOR_GREENZONE = 0x6ab04c;
const COLOR_COORDS = 0x8a8f9c;

/** Blend two RGB hex colors; t=0 → a, t=1 → b. Pure view helper, no state touched. */
function lerpColor(a: number, b: number, t: number): number {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  const ar = (a >> 16) & 0xff,
    ag = (a >> 8) & 0xff,
    ab = a & 0xff;
  const br = (b >> 16) & 0xff,
    bg = (b >> 8) & 0xff,
    bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * k);
  const g = Math.round(ag + (bg - ag) * k);
  const bl = Math.round(ab + (bb - ab) * k);
  return (r << 16) | (g << 8) | bl;
}

export class IsoView {
  readonly root: Container;
  private readonly floorLayer: Container;
  private readonly content: Graphics;
  private readonly overlay: Graphics;
  private readonly debugLayer: Container;
  private readonly layout: IsoLayout;

  constructor(layout: IsoLayout) {
    this.layout = layout;
    this.root = new Container();
    this.floorLayer = new Container();
    this.content = new Graphics();
    this.overlay = new Graphics();
    this.debugLayer = new Container();
    this.debugLayer.visible = false;
    // Floor (static) → content (plants/placements) → overlay (highlights) → debug coords.
    this.root.addChild(this.floorLayer);
    this.root.addChild(this.content);
    this.root.addChild(this.overlay);
    this.root.addChild(this.debugLayer);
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
    this.buildDebugCoords(state);
  }

  /**
   * One static (col,row) label per tile, centered, hidden until [G] toggles it on. The
   * GATE 0 check: turn it on, click a tile, and verify the highlighted coords match the
   * label under the cursor — i.e. screenToGrid round-trips the projection (CLAUDE.md §5).
   */
  private buildDebugCoords(state: GameState): void {
    this.debugLayer.removeChildren();
    for (const slot of state.space.slots) {
      const c = gridToScreen(slot.col, slot.row, 0, this.layout);
      const label = new Text({
        text: `${slot.col},${slot.row}`,
        style: { fill: COLOR_COORDS, fontSize: 13, fontFamily: 'monospace' },
      });
      label.anchor.set(0.5);
      label.position.set(c.x, c.y);
      this.debugLayer.addChild(label);
    }
  }

  /** Re-project mutable state (placements + plants + interaction). Safe every frame. */
  sync(state: GameState): void {
    this.drawContent(state);

    this.overlay.clear();
    this.debugLayer.visible = state.interaction.debugGrid;
    if (state.interaction.debugAoe) this.drawAoe(state);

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

    this.drawMinigame(state);
  }

  /**
   * Debug overlay (toggle): outline every booster's covered tiles in its tint. The tile
   * directly under the booster reads bright (full benefit); AoE tiles read faint (40%).
   */
  private drawAoe(state: GameState): void {
    for (const p of state.placements) {
      if (p.kind !== 'equipment') continue;
      const def = EQUIPMENT[p.defId as keyof typeof EQUIPMENT];
      for (const off of def.aoe) {
        const cell = { col: p.col + off.dcol, row: p.row + off.drow };
        if (!this.onGrid(state, cell)) continue;
        const under = off.dcol === 0 && off.drow === 0;
        this.overlay
          .poly(this.diamond(cell.col, cell.row, under ? 0.86 : 0.74))
          .stroke({ color: def.color, width: under ? 3 : 2, alpha: under ? 0.85 : 0.35 });
      }
    }
  }

  /**
   * The active watering gauge, anchored beside its plant (MINIGAMES.md §1). A vertical
   * bar: the green zone band marks where to release; the water fill rises while held.
   */
  private drawMinigame(state: GameState): void {
    const mg = state.minigame;
    if (!mg) return;
    const plant = state.plants.find((p) => p.id === mg.plantId);
    if (!plant) return;

    const c = gridToScreen(plant.slot.col, plant.slot.row, 0, this.layout);
    const cy = c.y - this.layout.tile.heightStep * 0.5;
    const h = 64;
    const w = 12;
    const x = c.x + 22;
    const bottom = cy + 20;

    this.overlay
      .rect(x, bottom - h, w, h)
      .fill(COLOR_BAR_BG)
      .stroke({ color: COLOR_EDGE, width: 1 });

    const { lo, hi } = WATERING.greenZone;
    this.overlay.rect(x, bottom - hi * h, w, (hi - lo) * h).fill({ color: COLOR_GREENZONE, alpha: 0.55 });

    const fill = mg.gauge * h;
    this.overlay.rect(x, bottom - fill, w, fill).fill({ color: COLOR_WATER, alpha: 0.95 });
  }

  /**
   * Redraw plants back-to-front. A pot diamond marks the station; a colored blob raised
   * above it reads the product (Green vs Blue distinct per data/products.ts), tinted
   * toward brown by stress. A bar above it fills with maturity, and a ring marks
   * harvest-ready. Pure projection — no state is mutated here.
   */
  private drawContent(state: GameState): void {
    this.content.clear();
    this.drawStations(state);
    this.drawStashes(state);
    this.drawEquipment(state);

    const ordered = [...state.plants].sort(
      (a, b) => depthKey(a.slot.col, a.slot.row, 0) - depthKey(b.slot.col, b.slot.row, 0),
    );
    for (const plant of ordered) {
      const product = PRODUCTS[plant.productId];
      const c = gridToScreen(plant.slot.col, plant.slot.row, 0, this.layout);
      const cy = c.y - this.layout.tile.heightStep * 0.5;

      this.content
        .poly(this.diamond(plant.slot.col, plant.slot.row, 0.5))
        .fill(COLOR_POT)
        .stroke({ color: COLOR_EDGE, width: 1 });

      // Harvest-ready ring (drawn under the blob so it reads as a glow).
      if (plant.maturity >= GROW.harvestReady) {
        this.content.circle(c.x, cy, 19).stroke({ color: COLOR_READY, width: 3 });
      }

      const tint = lerpColor(product.color, COLOR_STRESS, plant.stress);
      this.content.circle(c.x, cy, 14).fill(tint).stroke({ color: COLOR_PLANT_EDGE, width: 2 });

      // Maturity bar floating above the blob.
      const barW = 30;
      const barH = 5;
      const bx = c.x - barW / 2;
      const by = cy - 26;
      this.content
        .rect(bx, by, barW, barH)
        .fill(COLOR_BAR_BG)
        .stroke({ color: COLOR_PLANT_EDGE, width: 1 });
      if (plant.maturity > 0) {
        this.content.rect(bx, by, barW * plant.maturity, barH).fill(COLOR_MATURITY);
      }

      // Water ping: a droplet when the plant is dry and asking to be watered.
      if (plant.needsWater) {
        this.content
          .circle(bx + barW + 9, by + barH / 2, 5)
          .fill(COLOR_WATER)
          .stroke({ color: COLOR_PLANT_EDGE, width: 1 });
      }
    }
  }

  /**
   * Draw pack tables as low iso slabs over their 2-tile footprint. Depth tie-break: tables
   * are drawn under plants/boosters (furniture sits behind the crop read), and within a
   * table its footprint tiles paint back-to-front by depthKey. (Cross-object occlusion vs a
   * plant *behind* a table is a known prototype artifact — revisited in 2.5 polish.)
   */
  private drawStations(state: GameState): void {
    const H = 18; // table height in logical px
    const topColor = PACK_STATION.color;
    const leftColor = lerpColor(topColor, 0x000000, 0.35);
    const rightColor = lerpColor(topColor, 0x000000, 0.5);
    for (const st of state.placements) {
      if (st.kind !== 'packStation') continue;
      const cells = [...st.footprint].sort(
        (a, b) => depthKey(a.col, a.row, 0) - depthKey(b.col, b.row, 0),
      );
      for (const cell of cells) {
        const d = this.diamond(cell.col, cell.row, 0.96); // [top, right, bottom, left] x/y pairs
        const top = d.map((v, i) => (i % 2 === 1 ? v - H : v));
        // Two front faces give the slab its thickness, then the raised top surface.
        this.content.poly([d[6], d[7], d[4], d[5], top[4], top[5], top[6], top[7]]).fill(leftColor);
        this.content.poly([d[4], d[5], d[2], d[3], top[2], top[3], top[4], top[5]]).fill(rightColor);
        this.content.poly(top).fill(topColor).stroke({ color: COLOR_EDGE, width: 1 });
      }
    }
  }

  /** Draw stashes as small raised crates on their tile, tinted per def (drawer vs floorboard). */
  private drawStashes(state: GameState): void {
    const H = 12;
    for (const st of state.placements) {
      if (st.kind !== 'stash') continue;
      const def = STASHES[st.defId as keyof typeof STASHES];
      const cell = st.footprint[0];
      const d = this.diamond(cell.col, cell.row, 0.62);
      const top = d.map((v, i) => (i % 2 === 1 ? v - H : v));
      this.content.poly([d[6], d[7], d[4], d[5], top[4], top[5], top[6], top[7]]).fill(lerpColor(def.color, 0x000000, 0.35));
      this.content.poly([d[4], d[5], d[2], d[3], top[2], top[3], top[4], top[5]]).fill(lerpColor(def.color, 0x000000, 0.5));
      this.content.poly(top).fill(def.color).stroke({ color: COLOR_EDGE, width: 1 });
    }
  }

  /**
   * Draw boosters (depth-sorted) under the plants. Per-square model: several boosters can
   * share a tile with a plant, so each is a small tinted chip offset to its own spot around
   * the tile center (see CHIP_OFFSET) — they cluster rather than overlap.
   */
  private drawEquipment(state: GameState): void {
    const ordered = state.placements
      .filter((p) => p.kind === 'equipment')
      .sort((a, b) => depthKey(a.col, a.row, 0) - depthKey(b.col, b.row, 0));
    for (const p of ordered) {
      const def = EQUIPMENT[p.defId as keyof typeof EQUIPMENT];
      const c = gridToScreen(p.col, p.row, 0, this.layout);
      const cy = c.y - this.layout.tile.heightStep * 0.5;
      const off = CHIP_OFFSET[p.defId] ?? { dx: 0, dy: 0 };
      const s = 6; // chip half-size
      this.content
        .rect(c.x + off.dx - s, cy + off.dy - s, s * 2, s * 2)
        .fill(def.color)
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
