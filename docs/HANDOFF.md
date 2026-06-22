# HANDOFF — Backroom (as of 2026-06-22)

A snapshot for the next session: what's built, what works, the controls, the invariants,
and what's open. Pairs with the gated plan docs (see bottom).

---

## Where the build is
- **Phase 0 + Phase 1 (the grow spiral):** complete.
- **Phase 2 — packing build-set** (`PHASE_2_PLAN.md`): slices **2.1–2.5 complete**. Slice
  **2.6 (deepen the packing minigame) is deferred** until a full-loop playtest tells us what
  depth it needs — and must stay on the *throughput* axis (pack fast), not precision/quality.
- **Phase 2B — heat, raids & stashes** (`PHASE_2B_PLAN.md`, BACKLOG **BL-02**): slices
  **H.1–H.3 complete**. Remaining is *numeric tuning* of the raid odds (a playtest job).

## The loop that works end-to-end
`grow → harvest (RAW) → pack at the table (drag minigame, clock running) → PACKED →
schedule buyers on the phone → sell (packed only) → coins → reinvest`. Heat accrues on
sales; a **hot night risks an overnight raid** that seizes *exposed* product; **stashes**
(drawer = obvious/roomy, floorboard = clever/safe) shelter product by concealment. The HUD
telegraphs live **raid risk %** so "keep selling or sleep?" is an informed gamble.

## Controls (dev build)
- Build palette: `1/2` plant Green/Blue · `3/4/5/6` boosters (light/fan/water/nutrients) ·
  `7` pack table · `8/9` stashes (drawer/floorboard).
- Click a **ready plant** → harvest · click a **pinging plant** → water · click the **table**
  → packing modal (drag RAW→box, `Esc` to close).
- `S` sleep · `P` phone · `G` grid-coord overlay · `A` AoE overlay.
- Dev panel (bottom-left): **Complete growth** + **1× / 2× / 4×** time scale.

## Invariants — do not break (CLAUDE.md §5)
- **Seeded PRNG only** (`state.rng`); no `Math.random()` in sim. Harvest roll and raid roll
  draw from it. Tests find seeds for specific roll outcomes (see `sim/heat.test.ts`).
- **Fixed-timestep sim; the clock never pauses for a minigame** — packing and watering run
  while in-world time keeps advancing (that's the time pressure).
- **Dumb views** (clear-and-redraw projections), **tunables in `data/`**, build in **gated
  vertical slices** `state → data → sim → view`, each ending at a playable mini-gate.
- **Design-in-conversation:** when a request overrode a locked decision, it was confirmed
  and recorded in `CLAUDE.md` §2/§4 with a dated note (e.g. AoE → per-square → hybrid;
  packing-gates-selling). Keep the bible honest when you pivot.

## What's open / next
- **H.3 numeric tuning** — `raidThreshold` / chance curve / `seizeFraction` (`data/heat.ts`)
  vs. how fast heat builds. Risk is now legible; the values are placeholders awaiting a playtest.
- **2.6** — deepen the packing minigame (after the loop playtest).
- **BL-01 burner phones** and **BL-03 cut-for-volume** — both reuse the heat→event machinery
  in `sim/heat.ts`. See `BACKLOG.md`.

## Verify before/after handoff
`npx tsc --noEmit` · `npx vitest run` (**103 passing**) · `npx vite build`.

## Plan / reference docs
`BUILD_PLAN.md` · `PHASE_1_PLAN.md` · `PHASE_2_PLAN.md` · `PHASE_2B_PLAN.md` ·
`MINIGAMES.md` · `DATA_MODEL.md` · `PROJECT_OVERVIEW.md` · `../BACKLOG.md`.
