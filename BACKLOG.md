# BACKLOG

---

## Recently addressed (2026-06-22)

- **Buyers come earlier / run out of money** — visit slots now run through the day from
  10am (`VISIT_SLOTS` in `src/data/buyers.ts`); buyers arrive at their slot time (no more
  evening-only gate). Text cadence tightened (interval 120, cap 4).
- **Hybrid boosters** — boosters (light/fan/water + new **nutrients**) stack on a plant's
  own tile AND project to the 4 orthogonal neighbors (NSEW, no diagonals); **nutrients are
  self-only** and multiply harvest yield. `[A]` toggles an AoE overlay. Core tension is now
  coin cost + where shared boosters land. *(Overrode a locked decision — see CLAUDE.md
  §2/§4, marked "Changed 2026-06-22".)*
- **Faster plant growth** — the dial is `baseGrowRate` in `src/data/products.ts` (maturity
  gained per in-world minute); bumped ~2× for both products. Tune higher there if needed.


# BACKLOG — Period Duties (2000s plug sim)

Three mechanics that earn a place in the *core* because each is a wrinkle on a system
we already have, not a new system. Setting flavor (pagers, dial-up, Nokia skins) is
art-pass only — not tracked here.

---

## BL-01 · Burner phone hygiene
**Hooks:** selling/text system + heat. **Phase:** 2.

You manage a drawer of prepaid phones, not one phone. Each burner accumulates heat as
you use it; the discipline is rotating them and ditching a cooked one before it burns you.

- Each burner has its own heat value; using a hot phone for a new buyer is the mistake.
- Don't cross contacts between burners (a regular tied to a ditched phone is lost).
- Ditching a burner clears its heat but costs coins/time → a real swap decision.

**Done when:** burner choice meaningfully gates risk on the evening sell loop, and
rotating phones is a deliberate call rather than an automatic one. All values in `data/heat.ts`.

---

## BL-02 · Stash spots — ✅ DONE 2026-06-22
**Built:** heat→raid foundation (H.1) + stash spots (H.2) + risk telegraph & raid banner
(H.3). See `docs/PHASE_2B_PLAN.md`. Remaining is numeric tuning of the raid odds/seize
fraction against a playtest. Drawer (obvious) vs Floorboard (clever) in `data/stash.ts`;
raid math in `sim/heat.ts`, params in `data/heat.ts`.

**Hooks:** grid placement toy + raid event. **Phase:** 2 (alongside heat/raid).

Where you hide product and cash in the room becomes a placement sub-decision. Makes the
build layer carry *selling-side* tension, not just grow tension.

- Stash placements occupy/compete for floor space or cost access-time to reach.
- Obvious spots are found fast by a raid; clever spots (cost space or fiddly access) survive.
- A raid event checks stash placement to decide what's seized.

**Done when:** a raid resolves differently based on where the player stashed, and stash
placement is a genuine floor-space tradeoff. Spot defs + raid-check params in `data/heat.ts`/`data/spaces.ts`.

---

## BL-03 · Cut for volume
**Hooks:** quality meter + buyer events. **Phase:** 2.

A greed lever in the same emotional family as pushing to 3am: dilute a batch to multiply
units, at the cost of quality the buyers can detect.

- Cutting raises yield (more sellable units) and lowers the batch quality tier.
- Low quality lowers price ceiling AND raises odds of an angry-buyer event (heat).
- Resolved as a back-room action on a harvested stack (chip-able during a fetch trip).

**Done when:** cutting is a tempting, sometimes-correct gamble — volume now vs. rep/heat
later — and never strictly better or worse. Curves in `data/harvest.ts`, event odds in `data/heat.ts`.