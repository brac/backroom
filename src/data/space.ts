/**
 * Space definitions. Phase 0 needs only the tiny motel grid. The full per-space
 * data model (slot maps, upgrade costs, buyer counts, heat ceilings) arrives in
 * Phase 3 — see docs/BUILD_PLAN.md. This is the seam, intentionally minimal.
 */
export type SpaceId = 'motel' | 'apartment' | 'house' | 'warehouse';

export interface SpaceDef {
  id: SpaceId;
  cols: number;
  rows: number;
}

/** A grim little motel room: barely enough floor for two plants and a hot plate. */
export const MOTEL: SpaceDef = {
  id: 'motel',
  cols: 5,
  rows: 4,
};
