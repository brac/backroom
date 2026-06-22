# PHASE_2_PLAN — The Packing Station (the harvest→sell bridge)

The first build-set of Phase 2. Adds the **packing station**: a placed table where the
player turns **raw harvest into packed, sellable product** via a quick, repeatable,
skill-based minigame. Read alongside `PHASE_1_PLAN.md` (the slice discipline), `CLAUDE.md`
(invariants), and `DATA_MODEL.md` (state shapes).

> Assumes GATE 1 has passed (the grow spiral is fun). If it hasn't, fix that first.

---

## 1. Locked for this build-set (decided 2026-06-22)

| Decision | Value |
|---|---|
| Role in the loop | **Packing is REQUIRED to sell.** Raw harvest cannot be sold; it must be packed at a station first. New loop: `harvest → RAW storage → pack (minigame) → PACKED storage → sell`. |
| Skill reward | **Throughput.** The skill is *speed under the running clock* — pack faster ⇒ more of the harvest becomes sellable before the day ends. No quality/tier roll in packing (the harvest roll already set tier). |
| Station | A **2-tile table** placed on the room grid. Unlike boosters it does **not** stack — it occupies its 2 tiles (real floor-space cost returns for the table). |
| Interaction | **Click the station → packing session opens.** Grab a raw item, drag it into the box; each clean drop packs 1 unit. Easy to repeat fast. **The clock keeps running** the whole time (CLAUDE.md §2 invariant). |
| Determinism | Packing draws **no RNG**. A "pack 1 unit" is a discrete action; packed units inherit the raw stack's product/tier/quality. The drag is presentation; the commit is the action (same pattern as watering). |
| Out of scope here | Automation/auto-pack (Phase 3 warehouse gear), batch/drag-multiple, packed-tier upgrades, trim/pest minigames, heat events. |

### Design reconciliation (this supersedes earlier sketches — update those docs)
The original docs framed packing as a *passive, interruptible job chipped during fetch
trips* (`MINIGAMES.md` "processing/pack", `DATA_MODEL.md` `jobs: ProcessJob[]`, CLAUDE.md
§3 step 3). **This plan changes that**: packing is now an **active, placed-station,
daytime skill minigame that gates selling** — not a fetch-trip timer. As part of slice 2.0
below, update:
- `MINIGAMES.md` "Back-room processing / pack" → the station-based active model.
- `CLAUDE.md` §3 step 3 → the fetch-trip side-task is watering top-off / future jobs, **not** packing.
- `DATA_MODEL.md` → drop `ProcessJob[]`; add `packing: PackSession | null` + `StorageStack.packed`.
- `CLAUDE.md` §8 file index → add this file. (Done.)

Note a deliberate deviation: packing is **not** "skippable by good building" the way tending
minigames are — it's a value-add/gate, not a lazy-layout tax. Its lever is throughput skill
now and **automation** later (Phase 3). Record this so it isn't read as a violation of §4.

---

## 2. State & data shape (extend first, per CLAUDE.md §6)

**`state/` (GameState):**
- `StorageStack.packed: boolean` — harvest banks `false`; packing flips units to `true`.
- `Placement.kind` gains `'packStation'`.
- `packing: PackSession | null` — transient session (dumb-view projection), e.g.
  `{ stationId: string; sourceStackId: string | null; heldUnit: boolean; packedThisSession: number }`.
- `build` tool gains an arm for the pack station.

**`data/` (new `packing.ts`; extend `stations.ts`):**
- `PACK_STATION: StationDef` — `footprint` = 2 tiles (e.g. `[{0,0},{1,0}]`), `cost`, name.
- `PACKING` tunables — `unitsPerDrop` (1 to start), box/grab geometry for the UI, any
  view timing. **No magic numbers in logic** (§5). No per-click *time* cost — time is the
  real seconds the player spends (§2 time model).

---

## 3. Build order — five gated micro-slices

Each slice is `state → data → sim → view` and ends at a **playable mini-gate**. Crucially,
selling stays working until 2.4, so every intermediate build is shippable.

### 2.0 — Doc reconciliation (no code)
Update the four docs in §1. This is the "explicit gate" for deviating from the locked
packing sketch (CLAUDE.md §5). **Gate:** docs describe the station-based, required, active model.

### 2.1 — Place the table (multi-tile station)
- **data:** `PACK_STATION` (2-tile footprint, cost) in `data/stations.ts` / `data/packing.ts`.
- **state:** `Placement.kind += 'packStation'`; build tool to arm it.
- **input:** arm + place; the 2-tile footprint must be on-grid and free (it does **not**
  stack — blocks its tiles like a plant station).
- **view:** render a 2-tile table, depth-sorted (document the multi-tile tie-break).
- **Gate:** buy/place a table; it fills 2 tiles; can't overlap plants/stations/another table.

### 2.2 — Raw vs packed storage
- **state:** `StorageStack.packed`; `harvestPlant` banks `packed: false`.
- **ui:** HUD shows **Raw N / Packed M** (split the current "Storage" readout).
- **Gate:** harvest a plant → it shows up as **RAW**; packed stays 0. (Selling still pulls
  any stock for now — the gate flips in 2.4.)

### 2.3 — The packing minigame (manual raw → packed)
- **state:** `packing: PackSession | null`.
- **sim:** `openPacking(stationId)`, `packOneUnit(state)` (move 1 unit raw→packed, same
  product/tier/quality; merge into a packed stack), `closePacking(state)`. Pure, rng-free.
- **input:** click a pack station → `openPacking`; drag a raw item and **drop in the box** →
  `packOneUnit`; drop outside = nothing (wasted motion = wasted real time). Click-away/close
  ends the session.
- **view/ui:** a focused **packing overlay** (dumb projection of `PackSession`): the raw
  pile (count), the target box, the held item mid-drag. Anchored to the station or a small
  panel. **Clock runs the whole time** (don't pause the sim).
- **Gate:** click the table, pack a harvest **unit-by-unit**, watch Raw fall / Packed rise,
  and see the **day clock advance** while you pack. Fast, repeatable, satisfying.

### 2.4 — Packing gates selling (the loop closes)
- **sim/buyers:** `availableQuantity` / `peekAverageQuality` / `removeFromStorage` count
  **only `packed === true`** stock. A fetch with insufficient *packed* product → `noStock`.
- **Gate:** a buyer arrives; fetch **fails** if you only have raw; **pack first**, then the
  sale closes. The loop is now `harvest → pack → sell` end-to-end.

### 2.5 — Throughput pressure + juice (tuning)
- **tune:** day-length vs pack-speed so a **big harvest genuinely costs day-time** — the
  "pack it all, or sell what I packed and bank the rest?" gamble. The dial is day length
  (`data/time.ts`) and `unitsPerDrop`, never per-click time costs.
- **juice:** snap-to-box, count-up pop, a full-box flourish. No audio (Phase 4 gate).
- **Gate:** a large harvest takes meaningful real-time to clear; the player feels the
  speed/skill matter and *wants* a faster way (the Phase-3 automation hook).

### 2.6 — Deepen the packing minigame (AFTER the loop-close playtest)
Decided 2026-06-22: deepen packing, but **only once 2.4 closes the loop and a playtest of
the full `grow → pack → sell` cycle shows what depth it actually needs** — don't add depth
to an unvalidated beat (CLAUDE.md §6). Spec this slice *from the playtest*, not now.
- **Constraint:** stay on the **throughput axis** (the locked "pack fast" decision). Depth
  should make *fast packing* more skillful/interesting (e.g. flow/combo, conveyor cadence,
  bin layout, occasional reject to sort) — **not** drift into precision/quality scoring,
  which would change the skill from *pack fast* to *pack carefully* (a different decision —
  gate it explicitly if you ever want that).
- **Gate:** the deepened minigame is more engaging to repeat, still brisk, and still a
  daytime throughput beat — measured against the same GATE 2a question (adds to the loop,
  doesn't become a chore).

---

## 4. New modules
- `data/packing.ts` — station + packing tunables.
- `sim/packing.ts` — `openPacking` / `packOneUnit` / `closePacking` (pure, rng-free).
- `input/packing.ts` — pointer → open/drag/drop intents.
- `ui/packing.ts` (or a view overlay) — the dumb packing-session projection.

## 5. Tests (Vitest, pure pieces)
- `sim/packing.ts` — `packOneUnit` moves exactly 1 unit raw→packed, preserves
  product/tier/quality, merges packed stacks, no-ops when the raw stack is empty, draws no rng.
- `input/build` — pack station occupies 2 tiles; can't overlap; costs coins.
- `sim/buyers` — fetch counts only packed stock; raw-only inventory → `noStock`.

## 6. GATE 2a (this build-set)
A full cycle reads: **grow → harvest (raw) → walk to the table → pack quickly → sell the
packed product → reinvest.** Packing feels like a brisk, skillful beat that *adds* to the
loop, and a big harvest creates a real time-budget decision — without turning the day into
a chore. If packing feels like a wall, the levers are `unitsPerDrop`, day length, and (later)
automation — not removing the gate.

## 7. Open tuning questions (resolve at the GATE 2a playtest)
- `unitsPerDrop` and box size — how fast should one clean drop feel?
- Day-length headroom — can you pack *and* tend *and* sell a big day, or must you choose?
- Does packing want a tiny **combo/flow** reward for clean rapid drops, or is raw throughput enough?
