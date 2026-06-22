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
import { DevPanel } from '../ui/devPanel';
import { PackingPanel } from '../ui/packing';
import { RaidBanner } from '../ui/raidBanner';
import { HarvestReveal } from '../ui/harvestReveal';
import { updateHover, selectAtPointer } from '../input/pointer';
import { armProduct, armEquipment, armPackStation, armStash, buildAtPointer } from '../input/build';
import { startWateringAtPointer, harvestAtPointer } from '../input/tend';
import { openPackingAtPointer } from '../input/packing';
import { applySellingIntent } from '../input/selling';
import { screenToLogical } from './letterbox';
import { sleep } from '../sim/time';
import { releaseWatering } from '../sim/watering';
import { completeAllGrowth } from '../sim/grow';
import { packDrop, closePacking, rawCount } from '../sim/packing';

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

  // Dev-only cheat cluster (bottom-left). Lives outside the shipping loop.
  const devPanel = new DevPanel();
  world.addChild(devPanel.root);

  // The packing modal (opened by clicking a pack table).
  const packingPanel = new PackingPanel();
  world.addChild(packingPanel.root);

  // Transient event overlays on top of everything (UI juice; never intercept input).
  const raidBanner = new RaidBanner();
  world.addChild(raidBanner.root);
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
    state.interaction.pointer = lg; // lets the packing modal draw the dragged unit
    // While the packing modal is open it owns the screen; no grid hover behind it.
    if (state.packing) {
      state.interaction.hoverTile = null;
      return;
    }
    // Don't hover a grid tile sitting under an opaque panel (selling panels or dev cluster).
    const onPhone = state.interaction.phoneOpen && phone.containsPoint(lg.x, lg.y);
    if (counter.containsPoint(state, lg.x, lg.y) || onPhone || devPanel.containsPoint(lg.x, lg.y)) {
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
    state.interaction.pointer = lg;
    // While packing is open it's a modal: it consumes every click. Close button or a click
    // outside the panel closes it; grabbing the raw bin starts a drag (drop lands on release).
    if (state.packing) {
      if (packingPanel.hitClose(lg.x, lg.y) || !packingPanel.containsPoint(lg.x, lg.y)) {
        closePacking(state);
      } else if (packingPanel.hitGrab(lg.x, lg.y) && rawCount(state) > 0) {
        state.packing.holding = true;
      }
      return;
    }
    // A click anywhere on a visible panel is consumed (apply its intent if it hit a
    // control), so it never leaks to the grid the panel overlaps.
    if (counter.containsPoint(state, lg.x, lg.y)) {
      const intent = counter.hitTest(state, lg.x, lg.y);
      if (intent) applySellingIntent(state, intent);
      return;
    }
    if (state.interaction.phoneOpen && phone.containsPoint(lg.x, lg.y)) {
      const intent = phone.hitTest(state, lg.x, lg.y);
      if (intent) applySellingIntent(state, intent);
      return;
    }
    const devIntent = devPanel.hitTest(lg.x, lg.y);
    if (devIntent) {
      if (devIntent.kind === 'completeGrowth') completeAllGrowth(state);
      else if (devIntent.kind === 'setTimeScale') state.interaction.devTimeScale = devIntent.scale;
      return;
    }
    const harvested = harvestAtPointer(state, p.x, p.y, viewport, layout);
    if (harvested) {
      reveal.trigger(harvested);
      return;
    }
    if (startWateringAtPointer(state, p.x, p.y, viewport, layout)) return;
    // Clicking a pack table opens its packing session (before build, so it never tries to
    // place onto the occupied table tile).
    if (openPackingAtPointer(state, p.x, p.y, viewport, layout)) return;
    if (!buildAtPointer(state, p.x, p.y, viewport, layout)) {
      selectAtPointer(state, p.x, p.y, viewport, layout);
    }
  });
  // Release anywhere commits an open watering gauge at its current fill (the green-zone read).
  // While packing, releasing a grabbed unit over the box packs one (raw → packed).
  window.addEventListener('pointerup', (e) => {
    releaseWatering(state);
    if (state.packing?.holding) {
      const p = canvasPoint(e);
      const lg = screenToLogical(p.x, p.y, viewport);
      if (packingPanel.hitBox(lg.x, lg.y)) packDrop(state);
      state.packing.holding = false;
    }
  });

  // Build palette: 1/2 arm a product to plant; 3/4/5/6 arm boosters; 7 arms the pack table;
  // 8/9 arm stashes. S = sleep (the one chosen time jump); P toggles the phone.
  window.addEventListener('keydown', (e) => {
    if (e.key === '1') armProduct(state, 'green');
    else if (e.key === '2') armProduct(state, 'blue');
    else if (e.key === '3') armEquipment(state, 'light');
    else if (e.key === '4') armEquipment(state, 'fan');
    else if (e.key === '5') armEquipment(state, 'water');
    else if (e.key === '6') armEquipment(state, 'nutrients');
    else if (e.key === '7') armPackStation(state);
    else if (e.key === '8') armStash(state, 'drawer');
    else if (e.key === '9') armStash(state, 'floorboard');
    else if (e.key === 's' || e.key === 'S') sleep(state);
    else if (e.key === 'p' || e.key === 'P') {
      state.interaction.phoneOpen = !state.interaction.phoneOpen;
    } else if (e.key === 'g' || e.key === 'G') {
      state.interaction.debugGrid = !state.interaction.debugGrid;
    } else if (e.key === 'a' || e.key === 'A') {
      state.interaction.debugAoe = !state.interaction.debugAoe;
    } else if (e.key === 'Escape') {
      closePacking(state);
    }
  });

  // Fixed-step sim, render decoupled: drain sim steps, then project state to the view.
  const sim = createSimLoop(state);
  app.ticker.add((ticker) => {
    // Dev fast-forward: feed scaled wall-time so the fixed step just runs more often.
    sim.advance(ticker.deltaMS * state.interaction.devTimeScale);
    view.sync(state);
    hud.sync(state);
    phone.sync(state);
    counter.sync(state);
    devPanel.sync(state);
    packingPanel.sync(state);
    packingPanel.update(ticker.deltaMS); // packing juice (box pulse / flourish), on render time
    raidBanner.sync(state);
    raidBanner.update(ticker.deltaMS); // morning raid banner, on render time
    reveal.update(ticker.deltaMS); // presentation-only juice, on render time
  });

  logDeterminism(seed);
}
