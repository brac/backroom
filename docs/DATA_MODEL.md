# DATA_MODEL — Backroom

The `GameState` shape and the `data/` tunable schemas. Sketch-level — Claude Code
firms up exact TS types in Phase 0/1. The point is to fix the *shape* and the
invariants, and to leave room for deferred layers (genetics) without building them now.

Conventions (from CLAUDE.md): single mutable `GameState`; all tunables in `data/`;
all randomness from the seeded PRNG; time is sim-time derived from ticks.

---

## GameState (authoritative, single object)

```ts
interface GameState {
  seed: number;
  rng: Mulberry32;          // single seeded instance; all randomness draws here
  tick: number;             // fixed-step counter; source of truth for time

  time: {
    day: number;
    minuteOfDay: number;    // derived from tick in ONE place
    phase: 'day' | 'evening' | 'late';
    collapsed: boolean;     // hit 3am
  };

  space: {
    id: SpaceId;            // 'motel' | 'apartment' | 'house' | 'warehouse'
    cols: number;
    rows: number;
    slots: Slot[];          // grid; each slot may hold a placement
  };

  placements: Placement[];  // plant stations, equipment, cosmetics on the grid

  plants: Plant[];          // active grows (each tied to a placement slot)

  storage: StorageStack[];  // harvested/processed product waiting to sell

  coins: number;
  heat: number;

  selling: {
    texts: BuyerText[];     // inbound requests
    schedule: ScheduledVisit[];
    activeBuyer: BuyerId | null;
  };

  jobs: ProcessJob[];       // back-room process/pack jobs in progress
}
```

### Slot / Placement
```ts
interface Slot { col: number; row: number; placementId: PlacementId | null; }

type PlacementKind = 'plantStation' | 'equipment' | 'cosmetic';

interface Placement {
  id: PlacementId;
  kind: PlacementKind;
  defId: string;            // -> data/equipment.ts or data/stations.ts
  col: number; row: number; // anchor
  footprint: GridOffset[];  // tiles occupied (floor-space tension)
  // equipment only: area-of-effect is read from its data def
}
```

### Plant
```ts
interface Plant {
  id: string;
  productId: string;        // -> data/products.ts
  slotRef: { col: number; row: number };
  maturity: number;         // 0..1, advances per tick * effective grow-rate
  health: number;           // 0..1
  stress: number;           // 0..1
  quality: number;          // 0..1 accumulating meter -> harvest FLOOR
  tendingStreak: number;    // -> harvest CEILING
  // genetics (PHASE 5+): optional traitProfile?: TraitProfile  (leave the seam, build later)
}
```

### Harvest roll (the dopamine moment)
- `floor = f(plant.quality)`, `ceiling = g(plant.tendingStreak)` (both from data curves).
- `result = lerp(floor, ceiling, rng())` then mapped to yield + quality tier.
- Loud reveal. All constants in `data/harvest.ts`.

### Selling types
```ts
interface BuyerText { id; buyerId; productId; quantity; arrivedMinute; }
interface ScheduledVisit { buyerId; slotMinute; }
interface Buyer { id; archetype: 'flush'|'cheap'|'regular'; tell: number; }
```

---

## `data/` modules (tunables — NO magic numbers in logic)

- **`data/time.ts`** — minutes per day, phase boundaries, 3am collapse minute,
  ticks-per-minute, action costs (water=N min, fetch=N min, etc.).
- **`data/products.ts`** — per product: `growTime`, `footprint`, `tendingBurden`,
  `baseDemand`, `priceCeiling`, `heatPerSale`, `processable?`. (The product axes.)
- **`data/stations.ts`** — plant station defs.
- **`data/equipment.ts`** — lights/fans/water/humidity: footprint + `aoe` shape +
  `effect` (maturityMult, stressReduction, autoWaterRadius, etc.).
- **`data/cosmetics.ts`** — decorative pops (footprint, flavor; no mechanical effect or minor mood).
- **`data/harvest.ts`** — floor/ceiling curves, rarity flash thresholds, roll weights.
- **`data/buyers.ts`** — archetype distributions, price modifiers, tell reliability,
  impatience timing, overbook penalties.
- **`data/heat.ts`** — heat per sale, cool-overnight rate, event thresholds.
- **`data/spaces.ts`** — per space: grid size, slot map, upgrade cost, buyer count,
  heat ceiling, automation availability. (Phase 3.)
- **`data/minigames.ts`** — watering gauge speed/green-zone, trim targets, pest spread rate.

---

## Effective grow-rate (how placement drives speed + quality)

Pseudologic, lives in `sim/grow.ts`, all coefficients from data:

```
for each plant:
  env = aggregate AoE of equipment covering this slot   // light cone, fan radius, water line
  growRate   = product.baseGrowRate * env.maturityMult
  stressGain = product.baseStress  * (1 - env.stressReduction)
  if env.autoWater: stress doesn't accumulate from dryness
  maturity += growRate * dt
  stress   += stressGain * dt
  quality  += qualityCurve(health, stress) * dt
  if stress past threshold and not autoWatered -> raise a watering minigame trigger
```

Well-built slot → high maturityMult, autoWater, low stress → grows itself, no minigame.
Bad slot → slow, stressed, constant minigame triggers eating clock-minutes. The fusion.

---

## Serialization (Phase 4)
- GameState is plain-data except `rng` (serialize its `state` int) and any class instances.
- Deterministic replay: `seed + input log` reproduces a run. Keep sim free of wall-clock reads.

---

## Deferred seams (leave room, don't build)
- `Plant.traitProfile` + a `data/genetics.ts` and breeding sim → **Phase 5+**.
- Multiple spaces beyond motel → data only until **Phase 3**.
- Audio hooks → **Phase 4**.
