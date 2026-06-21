# PHASE_1_PLAN — The Grow Spiral

The make-or-break vertical slice. Expands `BUILD_PLAN.md` → Phase 1 into ordered,
individually-gated micro-slices. Read alongside `DATA_MODEL.md` (state/data shapes)
and `MINIGAMES.md` (the watering spec).

**The only question Phase 1 answers (GATE 1):**
> A playtester does 3–4 full grow cycles in the motel room and *wants to plant again*.
> The selling cycle feels like a brisk chore, not a wall.

If GATE 1 fails, we iterate HERE — we do not proceed to depth/progression.

---

## 1. Locked for Phase 1

| Decision | Value |
|---|---|
| Clock | **Real-time only.** The clock never pauses for a click and never skips. No "press button → wait / time jumps." |
| The time sink | **Minigames.** Tending consumes real seconds *while the clock keeps running* — that is how a lazy layout costs you the day. |
| Selling | Thin stub + **minimal scheduling**: 1–2 buyers, assign an evening slot, abstracted fetch, 2-second price beat, coins. |
| Products | **Two.** Green (fast / cheap / low-burden / low-heat — the tutorial crop) and Blue (slower / premium / higher-burden). |
| Movement | **None.** The "back room" is an abstracted storage panel; fetching is a click. No avatar/pathfinding yet. |
| Out of scope | Heat events, processing/pack, trim/pest minigames, genetics, progression UI, audio. (Heat *value* may tick; no event fires.) |

---

## 2. The time model (real-time) — how building still buys time

The clock runs continuously through the active day and **does not stop for actions**,
including minigames. There are **no discrete per-action minute costs** and **no waiting
after a click**. The "good building buys you time" fusion (PROJECT_OVERVIEW: *the whole
trick*) is preserved purely through real-time:

- A watering gauge takes ~N real seconds to play, and the clock advances the whole time.
  A sprawling room triggers more waterings → more real seconds burned → less day left.
- **Day length is the pressure dial.** `data/time.ts` is tuned so you genuinely cannot
  tend everything *and* sell everything before the 3am collapse. That scarcity is the
  "just one more thing" gamble.
- **Sleep** is the one intentional time jump the player chooses: it ends the day and
  advances to next morning; growth continues across the skipped hours (you wake to
  riper plants). Hitting 3am instead = collapse (forfeit unfinished work, ghost penalty).
- Pause (tab-out / pause menu) stops the accumulator entirely — that is the *only* way
  the clock halts (CLAUDE.md §5: "Pause = stop accumulating").

> If a playtest shows the day has no pressure, the lever is **shorten the day**, not add
> per-click costs. We are deliberately not building the hybrid model.

---

## 3. Build order — eight micro-slices

Each slice is built `state → data → sim → view` and ends at a **playable mini-gate**.
Ship and feel each one before starting the next.

### 1.1 — Plant a tile
- **data:** `products.ts` (Green, Blue: `baseGrowRate`, `baseStress`, quality params,
  `footprint`, `priceCeiling`, `heatPerSale`, `processable?`), `stations.ts` (plant station footprint).
- **state:** fill `Placement[]` and `Plant[]` (maturity/health/stress/quality/tendingStreak).
- **input:** minimal build palette — select product, click an empty slot → create placement + plant.
- **view:** render a placeholder plant marker on the slot; the two products read differently.
- **Gate:** place a station on a slot and see it; Green vs Blue are visually distinct.

### 1.2 — Day clock (real-time)
- **data:** `time.ts` — ticks-per-minute, minutes-per-day, phase boundaries
  (`day` / `evening` / `late`), 3am collapse minute, morning start.
- **sim:** `time.ts` — the ONE place ticks → `time.minuteOfDay` / `day` / `phase`; advances
  every tick; collapse at 3am; `sleep` → next morning. Clock runs continuously.
- **ui:** dumb HUD clock (time, day, phase).
- **Gate:** clock runs in real-time; phases change; sleeping advances the day; 3am collapses.

### 1.3 — Growth over time
- **sim:** `grow.ts` — per tick (and across the overnight skip) advance maturity by grow-rate;
  accumulate stress and the quality meter.
- **view:** maturity pip fills; stress tints the plant.
- **Gate:** a planted tile matures to harvest-ready over real time; sleeping fast-forwards it.

### 1.4 — Placement matters (light + fan AoE)
- **data:** `equipment.ts` — one **light** (cone AoE → `maturityMult`), one **fan**
  (radius AoE → `stressReduction`): footprint + AoE shape + effect.
- **lib:** `aoe.ts` — pure cone/radius coverage tests (unit-tested).
- **sim:** `grow.ts` aggregates AoE covering each slot → effective grow-rate / stress.
- **view:** render equipment; debug AoE overlay (toggle).
- **Gate:** a plant under the light grows faster; inside the fan radius it stays calm.
  Floor space is already tight in the motel — equipment vs plants is a real trade.

### 1.5 — Watering minigame (skippable by building)
- **data:** `minigames.ts` (gauge speed, green-zone); a water-source `autoWater` radius on `equipment.ts`.
- **sim:** stress crossing threshold *and not auto-watered* raises a watering trigger.
- **ui:** fill-to-the-line gauge (`MINIGAMES.md` §1). Good fill → stress relieved + small
  quality nudge; overflow → stress up. **The clock runs the whole time it is open.**
- **Gate:** a badly-placed plant pings for watering (and playing it eats your day); a plant
  near a water source never triggers it. The skip-by-building proof.

### 1.6 — HARVEST reveal (the dopamine)
- **data:** `harvest.ts` — `floor = f(quality)`, `ceiling = g(tendingStreak)`, roll weights,
  rarity-flash thresholds.
- **sim:** `harvest.ts` — on harvest of a mature plant: seeded roll between floor/ceiling
  (`state.rng`) → yield + quality tier → push `StorageStack`; clear the plant.
- **view/ui:** loud **visual** reveal — number pop + rarity flash + screen feel. No audio (Phase 4).
- **Gate:** harvesting pops a satisfying variable reveal; yield lands in back-room storage.

### 1.7 — Minimal sell cycle (thin stub)
- **data:** `buyers.ts` — archetypes (`flush` / `cheap` / `regular`), price modifiers, tell reliability.
- **state:** `selling.texts` / `selling.schedule` / `selling.activeBuyer`.
- **sim:** `buyers.ts` — generate texts (seeded) through the day; scheduled buyer arrives in the evening.
- **ui:** phone (triage texts → assign an evening slot — *the one real selling decision*);
  counter (buyer arrives → fetch from storage as an abstracted click → 2-second price beat
  → coins). Heat ticks; no event yet. Fetch *may* surface a stubbed "chip a grow task" hook.
- **Gate:** schedule a buyer → they arrive → fetch → price → coins, and it feels brisk —
  it does not hijack the grow loop.

### 1.8 — Reinvest stub (close the loop)
- **input/state:** spend coins on a 2nd plant station / 2nd light (minimal build-buy).
- **Gate:** earn coins → buy more gear → plant again. The spiral is closed end-to-end.

---

## 4. New `data/` modules this phase

`products.ts`, `stations.ts`, `equipment.ts`, `time.ts`, `minigames.ts`, `harvest.ts`,
`buyers.ts`. All tunables — **no magic numbers in logic** (CLAUDE.md §5).

## 5. New `sim/` systems

`time.ts`, `grow.ts`, `harvest.ts`, `buyers.ts`. Each is a pure-ish function advancing
`GameState` by one fixed tick; `sim` never imports `view`. All randomness via `state.rng`.

## 6. Tests (Vitest, pure pieces)

- `lib/aoe.ts` — cone/radius coverage for known layouts.
- `sim/harvest.ts` — same seed → same roll; floor ≤ result ≤ ceiling.
- `sim/time.ts` — tick → minute/phase conversion; 3am collapse boundary; overnight skip math.
- `sim/grow.ts` — effective grow-rate under/over AoE; stress with/without auto-water.

## 7. Deferred to Phase 2 (do not pull forward)

Trim & pest minigames, processing/pack, heat events, 3–4 products with full axis spread,
buyer archetype depth, scheduling-pressure tuning (overbook penalties).

## 8. Open tuning questions (resolve at the GATE 1 playtest, not before)

- Exact day length vs. grow times (the pressure dial).
- How loud the harvest reveal needs to be to trigger "plant again."
- Whether 1–2 buyers is enough friction, or one more is needed for texture.
