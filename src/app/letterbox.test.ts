import { describe, it, expect } from 'vitest';
import { computeViewport, screenToLogical } from './letterbox';

describe('letterbox viewport', () => {
  it('fits exactly with no bars at native aspect', () => {
    const vp = computeViewport(1920, 1080);
    expect(vp.scale).toBe(1);
    expect(vp.offsetX).toBe(0);
    expect(vp.offsetY).toBe(0);
  });

  it('pillarboxes a too-wide screen (height-limited)', () => {
    const vp = computeViewport(3840, 1080);
    expect(vp.scale).toBe(1);
    expect(vp.offsetX).toBe((3840 - 1920) / 2);
    expect(vp.offsetY).toBe(0);
  });

  it('letterboxes a too-tall screen (width-limited)', () => {
    const vp = computeViewport(1920, 2160);
    expect(vp.scale).toBe(1);
    expect(vp.offsetX).toBe(0);
    expect(vp.offsetY).toBe((2160 - 1080) / 2);
  });

  it('round-trips a scaled screen point back to logical space', () => {
    const vp = computeViewport(960, 540); // half scale, no bars
    expect(vp.scale).toBe(0.5);
    expect(screenToLogical(480, 270, vp)).toEqual({ x: 960, y: 540 });
  });
});
