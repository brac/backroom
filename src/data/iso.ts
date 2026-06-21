/**
 * Isometric tile dimensions (logical px). Tunable, per CLAUDE.md: "Tile dimensions
 * are data." The canonical projection in lib/iso.ts reads these — no magic numbers
 * in the projection math.
 */
export interface IsoTile {
  /** Full diamond width (the horizontal diagonal). */
  width: number;
  /** Full diamond height (the vertical diagonal). 2:1 ratio is the iso convention. */
  height: number;
  /** Vertical screen offset per unit of tile elevation. */
  heightStep: number;
}

export const ISO_TILE: IsoTile = {
  width: 160,
  height: 80,
  heightStep: 40,
};
