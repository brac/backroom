# PHASE_2B_PLAN — Heat, Raids & Stashes (BL-02)

Gives heat *teeth*. Today heat accrues on sales and cools overnight but does nothing.
This build-set adds the Phase-2 core BUILD_PLAN calls for — *"Heat system + one bad event
(robbery) at high heat"* — then layers **stash spots** (BACKLOG BL-02) on top so *where*
you hide product decides what a raid takes. Read alongside `PHASE_2_PLAN.md` and `CLAUDE.md`.

> Targets BL-02. BL-01 (burner phones) and BL-03 (cut for volume) are wrinkles on the same
> heat→event machinery and come later, reusing it.

---

## 1. Locked for this build-set

| Decision | Value |
|---|---|
| The event | A **raid** (robbery) — the one bad event at high heat. Seizes stored product. |
| Trigger | **Overnight, on sleep**, using the day's accumulated heat: at/above a threshold a **seeded** roll fires the raid; chance climbs with heat over the threshold. Heat cools *after* the raid resolves. |
| Why overnight | Matches BUILD_PLAN ("cools overnight") and the "just one more sale?" gamble — a hot selling day is a bet you settle at sleep. Live daytime raids are a later refinement, not now. |
| Stash | Placed objects that **protect** stored product from a raid. Un-stashed (or over-capacity) product is what gets seized → *where/whether you stash* is the new decision. |
| Determinism | The raid roll draws from `state.rng` (CLAUDE.md §5) and only when heat ≥ threshold, so low-heat days don't perturb the sequence. |
| Out of scope | Burner phones (BL-01), cutting (BL-03), live daytime raids, seizing coins (product only for now). |

---

## 2. Build order — three gated slices

### H.1 — Heat → raid event (the foundation) ← THIS SLICE
- **data:** `data/heat.ts` — `raidThreshold`, raid-chance curve (`raidChanceAtThreshold`,
  `raidChancePerOver`, `raidChanceMax`), `seizeFraction`.
- **state:** `lastRaid: RaidReport | null` (the morning-after report).
- **sim:** `sim/heat.ts` `resolveRaid(state)` — called in `sleep` *before* cooling: if heat
  ≥ threshold, seeded roll → on a hit, seize `seizeFraction` of all stored units; record the
  report (or clear it).
- **ui:** HUD telegraphs heat (a "HOT" warning at/over threshold) and shows the morning
  raid report (`RAIDED: -N units`).
- **Gate:** run heat high, sleep → a raid fires (seeded), seizes product, you see the report;
  a low-heat night never raids. Heat is now a real risk, not a number.

### H.2 — Stash spots (placement decides the loss)
- **data/state:** a stash placement (capacity + a concealment/access tradeoff); product
  routed into a stash is protected.
- **sim:** `resolveRaid` seizes only **un-stashed / over-capacity** product; obvious/cheap
  spots protect less than clever (space- or access-costly) ones.
- **view/input:** place stashes on the grid; stashed vs open product reads distinctly.
- **Gate:** the same raid resolves *differently* based on where you stashed; stash placement
  is a genuine floor-space tradeoff (BL-02 "done when").

### H.3 — Tuning + telegraph polish
- **tune:** `raidThreshold` / chance curve / `seizeFraction` vs. how fast heat builds, so a
  raid is a *tempting-to-risk* gamble, never a guaranteed tax or a non-event.
- **juice/telegraph:** clearer rising-heat warning; a morning raid banner. No audio (Phase 4).
- **Gate:** heat tension reads at the playtest — players sometimes push their luck and
  sometimes ditch a hot day early.

---

## 3. New modules / tests
- `sim/heat.ts` — `resolveRaid` (+ seize helper). Pure but for the `state.rng` roll.
- `sim/heat.test.ts` — same seed → same raid outcome; no raid below threshold (and no rng
  draw); a fired raid seizes `floor(seizeFraction × units)`; report recorded/cleared.

## 4. GATE 2b
A hot selling streak carries real overnight risk; managing heat (and later, stashing and
burner rotation) is a live decision on the sell loop — without turning selling into a boss.
