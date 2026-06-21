# BUILD_PLAN — Backroom

Phased and **gated**. A gate is a *playable/verifiable* checkpoint, not "it compiles."
Do not start a phase before the prior gate passes. Each phase is a vertical slice.

The guiding question for the early phases (from CLAUDE.md §7):
> Is the grow spiral satisfying, and do the counter interludes stay out of its way?

---

## Phase 0 — Skeleton & the iso grid

**Goal:** prove the engine spine and the iso projection. Nothing fun yet, but correct.

- Vite + PixiJS v8 + TS bootstrap. Letterboxed 1920×1080 logical space.
- App loop: 240Hz fixed-timestep accumulator, render decoupled.
- `mulberry32` seeded PRNG instance in GameState.
- Canonical `gridToScreen` / `screenToGrid` + depth sort. Render a static iso floor
  (the motel room) with correct depth ordering.
- Click a tile → it highlights (screenToGrid round-trips correctly).
- Empty `data/`, `state/`, `sim/`, `view/`, `ui/`, `app/` layering in place.

**GATE 0:** I can click any tile in an iso motel room and it highlights the right one.
Resize keeps the letterbox. Sim ticks deterministically (log tick count for a fixed seed → identical run-to-run).

---

## Phase 1 — THE GROW SPIRAL (the prototype that answers the question)

**Goal:** one fixed motel room, **two products**, the full grow→harvest→money loop,
plus the **minimal** sell cycle. This is the make-or-break slice.

Build in this order (state → data → sim → view each step):

1. **Plant a tile.** Place a plant station on a slot, choose one of two products.
   Plant has maturity/health/stress/quality in GameState.
2. **Day clock.** Sim-time day with day/evening/late phases and a 3am collapse.
   Actions cost sim-minutes. Visible clock UI (dumb).
3. **Growth over time.** Maturity advances on the fixed tick per product grow-rate.
4. **Placement matters.** Add ONE light (AoE = faster maturity) and ONE fan
   (AoE = lower stress). Tiles in-cone/in-radius get the buff. Floor-space tension is
   already real because the room is tiny.
5. **One tending minigame** (watering — see MINIGAMES.md). Skippable by good placement
   (near a water source). Bad placement → stress builds → must water manually → costs minutes.
6. **HARVEST reveal.** When mature → variable roll (quality floor + tending ceiling),
   loud reveal. Yield lands in back-room storage.
7. **Minimal sell cycle.** Phone texts → schedule a buyer or two → buyer arrives →
   fetch from storage (with a stubbed chance to chip a grow task) → quick price beat → coins.
8. **Reinvest stub.** Coins buy a second plant station / second light. Loop closes.

**GATE 1 (the big one):** A playtester does 3–4 full grow cycles in the motel room and
*wants to plant again*. The selling cycle feels like a brisk chore, not a wall. If GATE 1
fails, we iterate HERE — do not proceed to content/progression.

---

## Phase 2 — Depth in the room

**Goal:** make the single-room loop *deep* before scaling the space.

- Full tending minigame set (trim, pest event) — all skippable-by-building.
- Back-room **processing/pack** side task (refine raw → higher tier) reachable during fetch trips.
- **Heat** system + one bad event (e.g. robbery) at high heat. Cools overnight.
- 3–4 products with real axis differentiation (grow time / footprint / burden / demand / heat).
- Buyer archetypes (flush/cheap/regular) feeding the quick price beat.
- Scheduling pressure tuned: overbooking genuinely punishes; spacing genuinely rewards.

**GATE 2:** The grow mix is a meaningful bet, heat is a real decision, and a full
in-game week is satisfying without any space upgrade.

---

## Phase 3 — The progression spiral

**Goal:** the motel → apartment → house → warehouse climb.

- Space data model: each space = grid size + slot map + constraints + upgrade cost.
- Upgrade flow: big coin lump → new bigger room → re-place everything (the reinvest toy).
- Per-space tuning (buyer counts, heat ceilings, automation availability).
- Warehouse-tier automation gear (auto-water, etc.) that shifts clock-time toward hustle/layout.

**GATE 3:** Climbing to a bigger space feels earned and immediately pulls the player
back into placement. The spiral is complete.

---

## Phase 4 — Polish & feel

- Audio gate opens (juice the harvest reveal, counter knocks, ambient room tone).
- Save/load (serialize GameState).
- Harvest reveal VFX pass, screen feel, transitions.
- Onboarding / first-session read.

**GATE 4:** A new player understands the loop without a wall of text and the harvest
reveal *feels* good.

---

## Phase 5+ — Deferred layers (do not pull forward)

- **Genetics/breeding**: products gain heritable trait profiles; breed variants suited to your layout.
- More spaces / prestige.
- A town to roam (explicitly out of scope until the room game is fully proven).

---

## Standing rules across all phases
- No audio before Phase 4. No genetics before Phase 5. No progression UI before Phase 3.
- Every randomness call draws from the seeded PRNG.
- Every tunable goes in `data/`. No magic numbers in logic.
- Views stay dumb. Sim never imports view.
- Prefer the thin vertical slice over the complete dead subsystem.
