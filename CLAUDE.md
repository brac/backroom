# CLAUDE.md — Backroom (working title)

> A cozy 2.5D grow-and-sell management game. You start in a tiny motel room and
> spiral your way up to a warehouse. The fun is the **grow loop**: place stations
> well, tend, harvest a variable payoff, cash out, reinvest in a bigger space,
> repeat. Selling is brief logistical friction — texts, scheduling, fetching from
> the back room, a quick price beat — never a boss fight.

This file is the project bible. It encodes architectural invariants for Claude Code.
Read it fully before writing any code. When in doubt, preserve the invariants in
**ARCHITECTURE — NON-NEGOTIABLES** over convenience.

---

## 1. THE PITCH (so every decision serves it)

**Core fantasy:** tending a *space*. The joy is watching a well-built corner pay off
in a fat, high-quality harvest, then affording a bigger space and doing it again.

**Emotional shape of a session:** a relaxed grow-tending day, punctuated by a brisk
evening cash-out whose intensity *the player controls* (via scheduling). Selling
must stay out of the grow loop's way.

**What is fun (protect this):** grow → tend/place → harvest reveal → money → grow more → bigger space.

**What is friction, kept short (do not let it bloat):** the counter / selling cycle.

This is a fictional management/tycoon sim. Products are abstract stat profiles with
placeholder names (Green, Blue, Glass, Tabs). They are mechanically just data.

---

## 2. LOCKED DESIGN DECISIONS

| Decision | Value |
|---|---|
| View | Iso 2.5D, single room at a time |
| Time model | Real-time, hard daily clock. The clock runs continuously and **never pauses for a click or skips** — it keeps running even during minigames. (Pause = tab-out / pause menu only.) |
| Daily limiter | Time-of-day + 3am collapse. **No stamina bar.** Time is the currency: the day is spent by *doing things in real-time* — **tending/minigames consume real-time minutes while the clock keeps running**. No discrete per-click time costs, no "click → wait". The lever for difficulty is **day length**. |
| Placement effect | Drives harvest **speed, quality AND yield** via **boosters (HYBRID)**. Boosters stack on a plant's own tile AND project to the **4 orthogonal neighbors (NSEW, no diagonals)** with **falloff: full benefit directly under, `AOE_FALLOFF` (40%) on AoE tiles** — except **Nutrients, which is self-only**. *(Changed 2026-06-22: per-square → hybrid NSEW AoE → + 40% falloff.)* |
| Core tension | **Coin cost** of boosters **+** the spatial choice of where a shared light/fan/water lands (one well-placed light can cover several plants). Not pure floor-space scarcity. *(Changed 2026-06-22.)* |
| Progression | Bigger **spaces**: Motel → Apartment → House → Warehouse |
| Product axis | Multiple **products** (not strains). Genetics/breeding is phase 2+. |
| Selling | Logistics interstitial: triage texts → schedule visits → fetch (multitask grow) → quick price beat |
| Selling difficulty location | **Scheduling** (a calm daytime decision), NOT a live queue scramble |
| Heat | Soft cap on selling intensity; cools overnight |
| Harvest | **Variable payoff roll** with a loud, juicy reveal. This is the dopamine moment. |
| Stack | PixiJS v8 + TypeScript + Vite |

---

## 3. THE CORE LOOPS

### Macro (a "cycle" = one grow → sale → reinvest)
```
build/place → plant → tend → (mature) → HARVEST (variable reveal) →
store → sell (counter interstitial) → coins → reinvest (bigger space / more gear) → repeat
```
The **reinvest** step loops straight back into placement — the primary toy.

### The day (the session container & the only limiter)
- **Day**: tend, build, plant, answer texts, schedule the evening.
- **Evening**: scheduled buyers arrive → short counter trips interleaved with back-room grow-chipping.
- **Late / 3am**: diminishing returns, rising risk; push to 3am → **collapse** (forfeit unfinished work, penalties for ghosted buyers). The "just one more thing" gamble replaces a stamina bar.

### The sell interstitial (KEEP LEAN — target ~a few seconds per buyer)
1. **Texts** arrive async on the phone. Player answers and **schedules visits**, spacing them out. Overbook → counter stacks & impatience. Underbook → money left on table. *This scheduling is the one real selling decision.*
2. Buyer **arrives** at their slot.
3. Player walks to **back room**, **pulls product** from storage. While back there, may **chip a side task** (start a process/pack job, top off a watering) — so the trip folds into the grow loop.
4. **Back to counter** → **quick price beat** (one read: flush/cheap? + confirm). Two seconds. Not poker.
5. Next scheduled buyer.

**Invariant:** back-room trips during selling must let the player touch the grow loop. Selling is never fully separated from the fun.

---

## 4. THE FOUR SYSTEMS & THEIR WEIGHT

1. **Space-building — PRIMARY TOY.** Iso grid of slots. Place plant stations and **boosters** (light/fan/water/nutrients) that **stack on a plant's own tile** AND project to the **4 orthogonal neighbors (NSEW)** — *Nutrients is self-only*. A plant's environment is every booster whose AoE covers its tile. A well-covered tile grows itself; an uncovered one stays slow/stressed. Scarcity is **coins** plus where you place a shared light/fan/water (one light can cover up to 5 tiles). *(Hybrid model, 2026-06-22.)*
2. **Grow — TENSION ENGINE.** Each plant tile has health, stress, quality, maturity. Driven by (a) environment of its slot (in the light cone? fan radius?) and (b) tending. A well-built corner grows itself; a bad slot needs babysitting (which costs daily clock-time).
3. **Tending — ACTIVE VERBS (minigames).** Short, diegetic, anchored to a tile. **Every minigame is skippable by good building** — minigames are the *cost of a lazy/cramped layout*. See MINIGAMES.md.
4. **Harvest — PAYOFF ROLL.** Quality meter sets the floor; tending streak sets the ceiling; weighted roll between. Loud rarity-flash reveal.

**Selling is a 5th, deliberately lightweight, system. Do not let it grow.**

---

## 5. ARCHITECTURE — NON-NEGOTIABLES

These mirror the established PixiJS house style. Do not deviate without an explicit gate.

- **Seeded PRNG.** `mulberry32`, single seeded instance in GameState. All randomness (harvest rolls, buyer generation, events) draws from it. No bare `Math.random()` anywhere in sim code.
- **Fixed-timestep sim loop.** 240Hz fixed update accumulator, decoupled from render. Sim is deterministic given seed + input log.
- **Design space.** Letterboxed 1920×1080 logical space; scale to fit. All layout in logical units.
- **Single mutable `GameState`.** One authoritative state object. Systems read/mutate it; views never own state.
- **Dumb views.** Views are clear-and-redraw (or diff-and-sync) projections of GameState. **No game logic in views.** A view can be destroyed and rebuilt from state with zero behavioral change.
- **Data in `data/`.** All tunables — product stats, equipment effects, buyer archetypes, prices, grow rates, heat values, day-length — live as plain data modules in `src/data/`. **No magic numbers in logic.**
- **Deferred audio.** Audio module stubbed; no audio work until a gate explicitly opens it.
- **Time is sim-time.** Game clock (the in-world day) is derived from accumulated sim ticks, not wall-clock `Date.now()`. One place converts ticks → in-world time. Pause = stop accumulating.

### Layering
```
data/        pure tunables, no logic
state/       GameState shape + factory + (de)serialize
sim/         systems that mutate state on fixed tick (grow, time, heat, buyers, harvest)
input/       intent → queued actions (actions cost sim-minutes)
view/        Pixi rendering, iso projection, dumb redraw
ui/          phone, counter, hud overlays (also dumb)
app/         bootstrap, loop wiring, scene mgmt
```
Dependencies point downward only: `view`/`ui` may read `state`, never the reverse. `sim` never imports `view`.

### Iso projection
- One canonical `gridToScreen(col,row,h)` / `screenToGrid(x,y)` pair. Everything isometric goes through it. Tile dimensions are data.
- Depth sort by `(row + col)` then height. Document the tie-break.

---

## 6. WORKING AGREEMENT WITH CLAUDE CODE

- **Phased, gated.** Follow BUILD_PLAN.md. Do not start a phase before its gate passes. A gate is a *playable/verifiable* checkpoint, not "code compiles."
- **Tight scope.** Build the smallest thing that proves the current question. Resist adding the next system early.
- **Vertical slices.** Prefer a thin end-to-end slice (place 1 tile → it grows → harvest reveal) over a complete-but-dead subsystem.
- **State first.** When adding a feature, extend `GameState` + `data/` first, then sim, then view.
- **No premature genetics, no premature progression UI, no audio** until their gates open.
- Keep functions pure where possible; isolate side effects in sim systems.
- When a design question is genuinely open, STOP and ask rather than guessing — this is a design-in-conversation project.

---

## 7. THE PROTOTYPE QUESTION (Phase 0/1 exists to answer this)

> Is the **grow spiral satisfying**, and do the **counter interludes stay out of its way**?

Everything in the first playable must serve answering that. If the grow loop isn't fun in one motel room with two products, no amount of later content fixes it. Build to feel that fast.

---

## 8. FILE INDEX

- `CLAUDE.md` — this file (the bible / invariants).
- `docs/HANDOFF.md` — current build state, controls, and what's open (read this first to resume).
- `docs/PROJECT_OVERVIEW.md` — the design in prose, the why behind each system.
- `docs/BUILD_PLAN.md` — phased, gated build plan.
- `docs/PHASE_1_PLAN.md` — the gated slice-by-slice plan for Phase 1 (the grow spiral).
- `docs/PHASE_2_PLAN.md` — the packing-station build-set (harvest→pack→sell), sliced and gated.
- `docs/PHASE_2B_PLAN.md` — heat→raid events + stash spots (BL-02), sliced and gated.
- `docs/MINIGAMES.md` — the tending + selling minigame specs.
- `docs/DATA_MODEL.md` — GameState shape and the `data/` tunable schemas.
