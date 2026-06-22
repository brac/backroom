/**
 * App bootstrap: build the Pixi renderer, the GameState, and wire the fixed-step sim
 * loop to a dumb view. Dependencies point downward only (CLAUDE.md §5) — app/ knows
 * state/sim/view/input; none of them know app/.
 */
import { Application, Container } from 'pixi.js';
import { createGameState } from '../state/gameState';
import { Mulberry32 } from '../lib/mulberry32';
import { createSimLoop } from './loop';
import { computeViewport, applyViewport, type Viewport } from './letterbox';
import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from '../data/design';
import { ISO_TILE } from '../data/iso';
import type { IsoLayout } from '../lib/iso';
import { IsoView } from '../view/isoView';
import { Hud } from '../ui/hud';
import { Phone } from '../ui/phone';
import { Counter } from '../ui/counter';
import { HarvestReveal } from '../ui/harvestReveal';
import { updateHover, selectAtPointer } from '../input/pointer';
import { armProduct, armEquipment, buildAtPointer } from '../input/build';
import { startWateringAtPointer, harvestAtPointer } from '../input/tend';
import { applySellingIntent } from '../input/selling';
import { screenToLogical } from './letterbox';
import { sleep } from '../sim/time';
import { releaseWatering } from '../sim/watering';

/** Center the grid in logical space: cell (0,0)'s origin so the grid midpoint sits at center. */
function centeredLayout(cols: number, rows: number): IsoLayout {
  const { width, height } = ISO_TILE;
  const midColMinusRow = (cols - 1 - (rows - 1)) / 2;
  const midColPlusRow = (cols - 1 + (rows - 1)) / 2;
  return {
    tile: ISO_TILE,
    originX: LOGICAL_WIDTH / 2 - midColMinusRow * (width / 2),
    originY: LOGICAL_HEIGHT / 2 - midColPlusRow * (height / 2),
  };
}

/** Determinism proof (CLAUDE.md GATE 0): a fixed seed yields the same draws every run. */
function logDeterminism(seed: number): void {
  const probe = new Mulberry32(seed);
  const draws = [probe.next(), probe.next(), probe.next()].map((n) => n.toFixed(6));
  console.info(`[backroom] seed=0x${seed.toString(16)} rng[0..2]=${draws.join(', ')}`);
}

export async function bootstrap(seed: number): Promise<void> {
  const app = new Application();
  await app.init({
    background: 0x14151a,
    antialias: true,
    resizeTo: window,
    autoDensity: true,
    resolution: window.devicePixelRatio || 1,
  });
  document.body.appendChild(app.canvas);

  const state = createGameState(seed);
  const layout = centeredLayout(state.space.cols, state.space.rows);

  // The "world" container holds everything in logical space; the letterbox scales it.
  const world = new Container();
  app.stage.addChild(world);

  const view = new IsoView(layout);
  world.addChild(view.root);
  view.buildFloor(state);

  const hud = new Hud();
  world.addChild(hud.root);

  // Selling panels: the phone (daytime scheduling) and counter (evening transaction).
  const phone = new Phone();
  world.addChild(phone.root);
  const counter = new Counter();
  world.addChild(counter.root);

  // The harvest reveal sits on top of everything (UI juice; never intercepts input).
  const reveal = new HarvestReveal();
  world.addChild(reveal.root);

  let viewport: Viewport = computeViewport(window.innerWidth, window.innerHeight);
  const resize = (): void => {
    viewport = computeViewport(window.innerWidth, window.innerHeight);
    applyViewport(world, viewport);
  };
  window.addEventListener('resize', resize);
  resize();

  // Input: pointer position is read from the canvas rect (CSS px) → logical → grid.
  const canvasPoint = (e: PointerEvent): { x: number; y: number } => {
    const rect = app.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  app.canvas.addEventListener('pointermove', (e) => {
    const p = canvasPoint(e);
    const lg = screenToLogical(p.x, p.y, viewport);
    // Don't hover a grid tile sitting under an opaque selling panel.
    if (counter.containsPoint(state, lg.x, lg.y) || phone.containsPoint(lg.x, lg.y)) {
      state.interaction.hoverTile = null;
      return;
    }
    updateHover(state, p.x, p.y, viewport, layout);
  });
  // Press priority: selling panels (phone/counter) first, so a click on a panel never
  // leaks to the grid; then harvest a ready plant (loud reveal) → water a pinging plant
  // (hold to fill) → apply the armed build tool → select the tile.
  app.canvas.addEventListener('pointerdown', (e) => {
    const p = canvasPoint(e);
    const lg = screenToLogical(p.x, p.y, viewport);
    // A click anywhere on a visible panel is consumed (apply its intent if it hit a
    // control), so it never leaks to the grid the panel overlaps.
    if (counter.containsPoint(state, lg.x, lg.y)) {
      const intent = counter.hitTest(state, lg.x, lg.y);
      if (intent) applySellingIntent(state, intent);
      return;
    }
    if (phone.containsPoint(lg.x, lg.y)) {
      const intent = phone.hitTest(state, lg.x, lg.y);
      if (intent) applySellingIntent(state, intent);
      return;
    }
    const harvested = harvestAtPointer(state, p.x, p.y, viewport, layout);
    if (harvested) {
      reveal.trigger(harvested);
      return;
    }
    if (startWateringAtPointer(state, p.x, p.y, viewport, layout)) return;
    if (!buildAtPointer(state, p.x, p.y, viewport, layout)) {
      selectAtPointer(state, p.x, p.y, viewport, layout);
    }
  });
  // Release anywhere commits an open watering gauge at its current fill (the green-zone read).
  window.addEventListener('pointerup', () => releaseWatering(state));

  // Build palette: 1/2 arm a product to plant; 3/4/5 arm equipment to place.
  // S = sleep (the one chosen time jump); D toggles the debug AoE overlay.
  window.addEventListener('keydown', (e) => {
    if (e.key === '1') armProduct(state, 'green');
    else if (e.key === '2') armProduct(state, 'blue');
    else if (e.key === '3') armEquipment(state, 'light');
    else if (e.key === '4') armEquipment(state, 'fan');
    else if (e.key === '5') armEquipment(state, 'water');
    else if (e.key === 's' || e.key === 'S') sleep(state);
    else if (e.key === 'd' || e.key === 'D') {
      state.interaction.debugAoe = !state.interaction.debugAoe;
    }
  });

  // Fixed-step sim, render decoupled: drain sim steps, then project state to the view.
  const sim = createSimLoop(state);
  app.ticker.add((ticker) => {
    sim.advance(ticker.deltaMS);
    view.sync(state);
    hud.sync(state);
    phone.sync(state);
    counter.sync(state);
    reveal.update(ticker.deltaMS); // presentation-only juice, on render time
  });

  logDeterminism(seed);
}
