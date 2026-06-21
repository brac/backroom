/**
 * Letterbox the 1920×1080 logical stage into the actual window: scale-to-fit, center,
 * and leave black bars (CLAUDE.md §5 "Design space"). All gameplay layout stays in
 * logical units; this is the one place that bridges logical ↔ screen pixels.
 */
import type { Container } from 'pixi.js';
import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from '../data/design';

export interface Viewport {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export function computeViewport(screenW: number, screenH: number): Viewport {
  const scale = Math.min(screenW / LOGICAL_WIDTH, screenH / LOGICAL_HEIGHT);
  return {
    scale,
    offsetX: (screenW - LOGICAL_WIDTH * scale) / 2,
    offsetY: (screenH - LOGICAL_HEIGHT * scale) / 2,
  };
}

export function applyViewport(world: Container, vp: Viewport): void {
  world.scale.set(vp.scale);
  world.position.set(vp.offsetX, vp.offsetY);
}

/** Map a screen/canvas point into logical (1920×1080) space. Inverse of the viewport. */
export function screenToLogical(x: number, y: number, vp: Viewport): { x: number; y: number } {
  return {
    x: (x - vp.offsetX) / vp.scale,
    y: (y - vp.offsetY) / vp.scale,
  };
}
