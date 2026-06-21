import { describe, it, expect } from 'vitest';
import { Mulberry32 } from './mulberry32';

describe('Mulberry32', () => {
  it('produces identical sequences for the same seed', () => {
    const a = new Mulberry32(12345);
    const b = new Mulberry32(12345);
    const seqA = Array.from({ length: 8 }, () => a.next());
    const seqB = Array.from({ length: 8 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('diverges for different seeds', () => {
    const a = new Mulberry32(1);
    const b = new Mulberry32(2);
    expect(a.next()).not.toEqual(b.next());
  });

  it('returns floats in [0, 1)', () => {
    const r = new Mulberry32(99);
    for (let i = 0; i < 2000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('serializes and restores mid-stream via `state`', () => {
    const r = new Mulberry32(777);
    r.next();
    r.next();
    const saved = r.state;
    const expected = [r.next(), r.next(), r.next()];

    const restored = new Mulberry32(0);
    restored.state = saved;
    expect([restored.next(), restored.next(), restored.next()]).toEqual(expected);
  });

  it('int() stays within [0, max)', () => {
    const r = new Mulberry32(42);
    for (let i = 0; i < 2000; i++) {
      const v = r.int(6);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(6);
    }
  });
});
