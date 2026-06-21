/**
 * Seeded PRNG (mulberry32). Per CLAUDE.md §5: a single seeded instance lives in
 * GameState and ALL randomness draws from it. No bare Math.random() in sim code.
 *
 * Serialization: the whole generator is captured by its `state` int. Save `state`,
 * restore it later, and the stream continues bit-for-bit (Phase 4 save/load relies
 * on this).
 */
export class Mulberry32 {
  private _state: number;

  constructor(seed: number) {
    this._state = seed >>> 0;
  }

  /** Current generator state (unsigned 32-bit). The full save/restore payload. */
  get state(): number {
    return this._state;
  }

  set state(value: number) {
    this._state = value >>> 0;
  }

  /** Next float in [0, 1). */
  next(): number {
    let a = (this._state + 0x6d2b79f5) | 0;
    this._state = a >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Integer in [0, maxExclusive). */
  int(maxExclusive: number): number {
    return Math.floor(this.next() * maxExclusive);
  }

  /** Float in [min, max). */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
}
