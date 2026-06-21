# PROJECT_OVERVIEW — Backroom

The design in prose. CLAUDE.md is the law; this is the *why*.

---

## The fantasy

You are tending a *space*, not running an empire. You start in a grim little motel
room with barely enough floor for two plants and a hot plate. The pleasure is small
and tactile: you set up a corner well — a light cone here, a fan covering three
tiles there — and days later that corner rewards you with a fat, high-quality
harvest. You cash it out, and the money buys a slightly bigger, slightly nicer
space. Then you do it again, better. Motel → apartment → house → warehouse. The
game is that spiral.

Selling exists so the spiral has a payoff you have to *work* a little for — but it's
a chore with texture, not the main event. The main event is always the grow.

## Why the day-clock instead of a stamina bar

A stamina bar tells you when to stop. We don't want to tell the player when to stop —
we want them to *gamble*. The day has a hard 3am collapse. Every action eats minutes.
So the tension is self-authored: "I have time for one more watering, or I could
schedule one more buyer — but if I overreach I pass out at the counter and lose the
unfinished work." That "just one more thing" greed is the engine. No bar to watch,
just the clock and your own ambition.

This also means **time is the real currency of the day**, and a sprawling, badly-built
room punishes you twice: once in worse harvests, once in the clock-minutes you burn
babysitting it. Good building literally buys you time.

## How placement fuses the two loops

Each plant tile is sitting in an environment created by what you placed around it.
In a light cone it matures faster; in a fan's radius it stays low-stress; near the
water line it needs less manual watering. A plant in a great slot basically grows
itself and never triggers a tending minigame. A plant crammed into a dead corner is
high-stress, slow, low-quality, and constantly pinging you for attention you don't
have time for.

So **building well = fewer minigames = more time = better harvests = more money =
bigger space = more building.** The systems pull in the same direction. That's the
whole trick.

## The harvest is the dopamine hit — keep it loud

Harvest is not a fixed payout. Your accumulated quality meter sets the *floor*, your
tending streak sets the *ceiling*, and the actual yield/quality is a weighted roll
between them. The reveal should pop — buds appear, a rarity flash, a number that
sometimes spikes. This is the slot-machine moment that makes you want to plant again
immediately. Everything upstream (placement, tending) is you loading the dice.

## Products, not strains

There are multiple products, each a stat profile, differing along axes that all loop
back to space and time:

- **Grow time** — fast/cheap vs. slow/premium. A tempo bet.
- **Footprint & equipment need** — some demand more support tiles. Eats floor space.
- **Tending burden** — needy products cost daily clock-minutes.
- **Demand & price ceiling** — who wants it, how high it pays.
- **Heat per sale** — premium stuff sells high but heats fast.

Your **grow mix** (how many tiles you devote to each product) is a bet you place days
before it pays off at the counter. Early product is forgiving, low-margin, low-heat —
the tutorial crop. Later products are high-risk floor-space gambles.

Processing/refining a raw harvest into a higher tier is one of the back-room side
tasks — it gives the "cook" beat without us dwelling on it. (See MINIGAMES.md.)

Genetics/breeding is a deliberately deferred phase-2+ layer: eventually products gain
heritable trait profiles and you breed variants that *suit your layout* (a low-water
variant for the corner far from the water line). The data model leaves room for it;
we do not build it early.

## Selling, demoted and detailed

The world comes to you through the door, because you're confined to the room. The
selling cycle is four light verbs:

1. **Triage texts.** Buyers text requests through the day (async, on the phone).
   You answer and **schedule** their visits — spacing them out is the skill. This is
   a calm daytime decision, which is exactly why selling never hijacks the session.
2. **Buyer arrives** at their scheduled slot in the evening.
3. **Fetch from the back.** You walk to storage to pull their product — and while
   you're back there you can chip at a grow task. The trip is not dead time.
4. **Quick price beat.** A single read (flush or cheap?) and a confirm. Seconds.

The difficulty lives in **scheduling**, not in a live queue scramble. Schedule well
and the evening is calm — you spend most of it in the back tending plants between
knocks. Cram visits greedily and you get punished by counter-juggling. The player
dials their own intensity.

**Heat** keeps you from just selling forever: each sale ticks heat; too hot risks a
bad event (raid, robbery, a buyer who's trouble). Heat cools overnight. So every
evening is a choice — push the cash-out or bank it and sleep.

## The progression spiral

Each space is a bigger grid with new constraints; moving up costs a big coin lump
(the money sink, and the "reinvest" beat).

- **Motel room** — tiny grid, 1–2 plant tiles, one buyer at a time, low heat ceiling.
  Teaches the adjacency puzzle in miniature.
- **Apartment** — more slots, two products viable, 2–3 buyers an evening.
- **House** — real floor-space tension; a grow zone vs. a deal zone emerges; heat matters.
- **Warehouse** — the sandbox. Automate boring tending (gear that waters for you) so
  your clock-time shifts toward big layouts and the hustle.

## The one-line summary

A relaxed grow-tending day, punctuated by a brisk evening cash-out you mostly control
the intensity of — spiraling from a motel room to a warehouse, one good corner at a time.
